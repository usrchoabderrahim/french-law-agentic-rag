"""Endpoints /api/v1/ (§ 7)."""
from __future__ import annotations

import json
import time

from django.contrib.auth import authenticate
from django.db import transaction
from django.db.models import Count
from django.http import StreamingHttpResponse
from rest_framework.renderers import BaseRenderer, JSONRenderer
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from src.agent import config as rag_config

from . import executor, rag_service
from .authentication import Identity, client_ip, get_identity
from .errors import ApiError
from .models import ACTIVE_JOB_STATES, JOB_STATES, Conversation, Job, Message, Visitor
from .permissions import IsAdminRole, VisitorOrAdmin
from .ratelimit import check_rate_limit
from .serializers import (
    TITLE_MAX, auto_title, conversation_out, iso, job_out, message_out, user_out,
)

FORBIDDEN_FIELDS = ("user_role", "role", "is_admin")


# --------------------------------------------------------------------------- #
# Aides
# --------------------------------------------------------------------------- #
def body(request) -> dict:
    data = request.data
    if data is None or data == {}:
        return {}
    if not isinstance(data, dict):
        raise ApiError(400, "invalid_request", "Le corps de la requête doit être un objet JSON.")
    present = [f for f in FORBIDDEN_FIELDS if f in data]
    if present:
        raise ApiError(400, "forbidden_field",
                       "Le rôle est attribué par le serveur et ne peut pas être envoyé.",
                       {"fields": present})
    return data


def identity_of(request) -> Identity:
    identity = get_identity(request)
    if identity is None:  # garanti par VisitorOrAdmin ; garde-fou
        raise ApiError(401, "authentication_required", "Identification requise.")
    return identity


def own_conversation(identity: Identity, conversation_id) -> Conversation:
    conversation = Conversation.objects.filter(pk=conversation_id,
                                               **identity.owner_filter()).first()
    if conversation is None:
        raise ApiError(404, "conversation_not_found", "Conversation introuvable.")
    return conversation


def own_job(identity: Identity, job_id) -> Job:
    owner = {f"conversation__{k}": v for k, v in identity.owner_filter().items()}
    job = Job.objects.filter(pk=job_id, **owner).first()
    if job is None:
        raise ApiError(404, "job_not_found", "Traitement introuvable.")
    return job


class PublicView(APIView):
    """Endpoints publics : aucun en-tête d'identification n'est évalué."""

    authentication_classes: list = []
    permission_classes: list = []


class OwnedView(APIView):
    permission_classes = [VisitorOrAdmin]


# --------------------------------------------------------------------------- #
# 1-3. Santé, visiteur, corpus
# --------------------------------------------------------------------------- #
class HealthView(PublicView):
    def get(self, request):
        ready = rag_service.is_ready()
        if not ready:
            rag_service.ensure_loading()
        return Response({"status": "ok", "rag_ready": ready, **rag_service.backend_info()})


class VisitorView(PublicView):
    def post(self, request):
        visitor = Visitor.objects.create(last_seen_ip=client_ip(request))
        return Response({"visitor_id": str(visitor.id)}, status=201)


class CorporaView(PublicView):
    def get(self, request):
        try:
            corpora = rag_service.corpora_info()
        except (OSError, ValueError, KeyError) as exc:
            raise ApiError(503, "corpus_unavailable",
                           "Les corpus ne sont pas disponibles sur le serveur.") from exc
        return Response(list(corpora))


# --------------------------------------------------------------------------- #
# 4-6. Authentification
# --------------------------------------------------------------------------- #
class LoginView(PublicView):
    def post(self, request):
        data = body(request)
        username, password = data.get("username"), data.get("password")
        if not isinstance(username, str) or not isinstance(password, str) or not username:
            raise ApiError(400, "invalid_request",
                           "Nom d'utilisateur et mot de passe obligatoires.")
        user = authenticate(request, username=username, password=password)
        if user is None or not user.is_active:
            raise ApiError(401, "invalid_credentials",
                           "Nom d'utilisateur ou mot de passe incorrect.")
        refresh = RefreshToken.for_user(user)
        return Response({"access": str(refresh.access_token), "refresh": str(refresh),
                         "user": user_out(Identity(user=user, visitor=None))})


class RefreshView(PublicView):
    def post(self, request):
        data = body(request)
        if not isinstance(data.get("refresh"), str):
            raise ApiError(400, "invalid_request", "Jeton de rafraîchissement manquant.")
        serializer = TokenRefreshSerializer(data={"refresh": data["refresh"]})
        try:
            serializer.is_valid(raise_exception=True)
        except (TokenError, Exception) as exc:  # InvalidToken, ValidationError
            raise ApiError(401, "token_invalid",
                           "Votre session a expiré. Veuillez vous reconnecter.") from exc
        return Response({"access": serializer.validated_data["access"]})


class MeView(OwnedView):
    def get(self, request):
        return Response(user_out(identity_of(request)))


# --------------------------------------------------------------------------- #
# 7-10. Conversations
# --------------------------------------------------------------------------- #
class ConversationListView(OwnedView):
    def get(self, request):
        identity = identity_of(request)
        conversations = (Conversation.objects.filter(**identity.owner_filter())
                         .annotate(n=Count("messages")).order_by("-updated_at"))
        return Response([conversation_out(c, c.n) for c in conversations])

    def post(self, request):
        identity = identity_of(request)
        data = body(request)
        title = data.get("title", "")
        if title is None:
            title = ""
        if not isinstance(title, str):
            raise ApiError(400, "invalid_title", "Le titre doit être une chaîne de caractères.")
        title = " ".join(title.split())
        if len(title) > TITLE_MAX:
            raise ApiError(400, "title_too_long",
                           f"Le titre dépasse {TITLE_MAX} caractères.")
        conversation = Conversation.objects.create(title=title, **identity.owner_filter())
        return Response(conversation_out(conversation, 0), status=201)


class ConversationDetailView(OwnedView):
    def get(self, request, conversation_id):
        conversation = own_conversation(identity_of(request), conversation_id)
        messages = list(conversation.messages.order_by("position"))
        return Response({**conversation_out(conversation, len(messages)),
                         "messages": [message_out(m) for m in messages]})

    def delete(self, request, conversation_id):
        own_conversation(identity_of(request), conversation_id).delete()
        return Response(status=204)


# --------------------------------------------------------------------------- #
# 11. Poser une question
# --------------------------------------------------------------------------- #
def validate_question(data: dict) -> tuple[str, list[str]]:
    question = data.get("question")
    if not isinstance(question, str) or not question.strip():
        raise ApiError(400, "question_empty", "La question est vide.")
    if len(question) > rag_config.MAX_QUESTION_CHARS:
        raise ApiError(400, "question_too_long",
                       f"La question dépasse {rag_config.MAX_QUESTION_CHARS} caractères.",
                       {"max_length": rag_config.MAX_QUESTION_CHARS})
    allowed = rag_service.corpus_ids()
    corpora = data.get("corpora")
    if corpora is None:
        return question, list(allowed)
    if (not isinstance(corpora, list) or not corpora
            or not all(isinstance(c, str) and c in allowed for c in corpora)):
        raise ApiError(400, "invalid_corpora",
                       f"Corpus invalides : choisissez parmi {', '.join(allowed)}.",
                       {"allowed": list(allowed)})
    return question, list(dict.fromkeys(corpora))


class QuestionView(OwnedView):
    def post(self, request, conversation_id):
        identity = identity_of(request)
        conversation = own_conversation(identity, conversation_id)
        question, corpora = validate_question(body(request))

        if conversation.jobs.filter(state__in=ACTIVE_JOB_STATES).exists():
            raise ApiError(409, "job_in_progress",
                           "Une question est déjà en cours de traitement dans cette conversation.")
        ip = client_ip(request)
        check_rate_limit(identity, ip)
        if not rag_service.is_ready():
            rag_service.ensure_loading()
            raise ApiError(503, "rag_not_ready",
                           "L'assistant est en cours de démarrage. Réessayez dans un instant.")

        with transaction.atomic():
            message = Message.objects.create(conversation=conversation, author="user",
                                             content=question)
            job = Job.objects.create(
                conversation=conversation, user_message=message, question=question,
                corpora=corpora, user_role=identity.role,          # rôle calculé côté serveur
                owner=identity.user, visitor=identity.visitor, client_ip=ip,
            )
            message.job = job
            message.save(update_fields=["job"])
            if not conversation.title:
                conversation.title = auto_title(question)
            conversation.save(update_fields=["title", "updated_at"])
            executor.submit(job.id)
        return Response({"job_id": str(job.id), "message_id": str(message.id),
                         "state": "queued"}, status=202)


# --------------------------------------------------------------------------- #
# 12-13. Suivi d'un job
# --------------------------------------------------------------------------- #
class JobView(OwnedView):
    def get(self, request, job_id):
        return Response(job_out(own_job(identity_of(request), job_id)))


class EventStreamRenderer(BaseRenderer):
    media_type = "text/event-stream"
    format = "sse"
    charset = "utf-8"

    def render(self, data, accepted_media_type=None, renderer_context=None):
        return json.dumps(data, ensure_ascii=False).encode("utf-8")


def sse(event: str, data) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


SSE_POLL_SECONDS = 1.0
SSE_HEARTBEAT_SECONDS = 15.0
SSE_MAX_SECONDS = 15 * 60


def job_events(job_pk, poll: float = SSE_POLL_SECONDS, max_seconds: float = SSE_MAX_SECONDS):
    sent, started, last_beat = 0, time.monotonic(), time.monotonic()
    while True:
        job = Job.objects.filter(pk=job_pk).first()
        if job is None:
            yield sse("error", {"code": "job_not_found", "message": "Traitement introuvable."})
            return
        for item in (job.progress or [])[sent:]:
            yield sse("node", item)
        sent = len(job.progress or [])
        if job.state == "done":
            yield sse("done", job_out(job))
            return
        if job.state == "failed":
            yield sse("error", job.error or {"code": "internal_error",
                                             "message": "Une erreur interne est survenue."})
            return
        now = time.monotonic()
        if now - started > max_seconds:
            yield sse("error", {"code": "stream_timeout",
                                "message": "Suivi interrompu ; consultez l'état du traitement."})
            return
        if now - last_beat > SSE_HEARTBEAT_SECONDS:
            yield ": ping\n\n"
            last_beat = now
        time.sleep(poll)


class JobEventsView(OwnedView):
    renderer_classes = [JSONRenderer, EventStreamRenderer]

    def get(self, request, job_id):
        job = own_job(identity_of(request), job_id)
        response = StreamingHttpResponse(job_events(job.pk), content_type="text/event-stream")
        response["Cache-Control"] = "no-cache"
        response["X-Accel-Buffering"] = "no"
        return response


# --------------------------------------------------------------------------- #
# 14-15. Administration
# --------------------------------------------------------------------------- #
class AdminTraceView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request, job_id):
        job = Job.objects.filter(pk=job_id).first()
        if job is None:
            raise ApiError(404, "job_not_found", "Traitement introuvable.")
        trace = dict(job.admin_trace or {})
        trace.setdefault("job_id", str(job.id))
        trace.setdefault("question", job.question)
        trace.setdefault("user_role", job.user_role)
        trace.setdefault("corpora", job.corpora)
        trace.setdefault("repli_cause", None)
        trace["state"] = job.state
        return Response(trace)


class AdminJobListView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        jobs = Job.objects.all().order_by("-created_at")
        state = request.query_params.get("state")
        if state:
            if state not in dict(JOB_STATES):
                raise ApiError(400, "invalid_state",
                               "État inconnu : queued, running, done ou failed.")
            jobs = jobs.filter(state=state)
        try:
            limit = int(request.query_params.get("limit", 50))
        except ValueError:
            raise ApiError(400, "invalid_limit", "limit doit être un entier.")
        limit = max(1, min(limit, 200))
        return Response([
            {"job_id": str(j.id), "question": j.question, "state": j.state,
             "status": (j.result or {}).get("status"), "created_at": iso(j.created_at),
             "latency_ms": (j.admin_trace or {}).get("latency_ms")}
            for j in jobs[:limit]
        ])
