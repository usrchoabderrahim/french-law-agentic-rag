"""Service RAG (§ 4) : singleton AgenticRAG, progression nœud par nœud et exécution d'un job.

Aucune modification de src/agent : la progression vient d'une sous-classe qui enveloppe
`AgenticRAG._node` (appelé par `AgenticRAG.run` avant chaque nœud).
"""
from __future__ import annotations

import logging
import os
import threading
import time
from functools import lru_cache

from django.conf import settings
from django.db import transaction
from django.utils import timezone

log = logging.getLogger("api")

NODE_STEPS = {"garde_entree": 1, "orchestrateur": 2, "chercheur": 3, "verificateur": 4,
              "generateur_final": 5, "controle_citations": 6, "repli": 7, "finalisation": 8}
NODE_LABELS = {"garde_entree": "Vérification de la question",
               "orchestrateur": "Analyse et découpage de la question",
               "chercheur": "Recherche dans le corpus", "verificateur": "Vérification des sources",
               "generateur_final": "Rédaction de la réponse",
               "controle_citations": "Contrôle des citations",
               "repli": "Réponse de repli", "finalisation": "Finalisation"}
LAZY_NODES = ("chercheur", "verificateur", "generateur_final", "controle_citations")
READY_CACHE_KEY = "rag_ready"

_local = threading.local()          # job en cours dans CE thread : _local.on_node(name)
_lock = threading.Lock()
_rag = None
_ready = threading.Event()
_load_error: str | None = None
_warmup_thread: threading.Thread | None = None


def notify(name: str) -> None:
    callback = getattr(_local, "on_node", None)
    if callback:
        callback(name)


def _make_tracked_class():
    from src.agent import AgenticRAG

    class TrackedRAG(AgenticRAG):
        """Signale chaque nœud avant son exécution, sans toucher au code de src/agent."""

        def _node(self, name):
            fn = super()._node(name)

            def wrapped(state):
                notify(name)
                return fn(state)
            return wrapped
    return TrackedRAG


def _warm_retrieval(rag) -> None:
    """Pré-construit les index BM25 (corpus × rôle) : évite une course entre deux jobs."""
    from src.retrieval.config import ROLES

    retriever = rag.search_tool.retriever
    for corpus in retriever.corpora:
        for role in ROLES:
            retriever.bm25.search("préchauffage", corpus, role, 1)


def get_rag():
    """Instance unique (chargement ~20 s pour le vrai agent : corpus + bge-m3)."""
    global _rag, _load_error
    with _lock:
        if _rag is None:
            started = time.monotonic()
            try:
                if settings.RAG_FAKE:
                    from .fake_rag import FakeAgenticRAG
                    rag = FakeAgenticRAG()
                else:
                    # chemins relatifs de src/ (data/…) : racine du dépôt comme répertoire courant
                    os.chdir(settings.REPO_ROOT)
                    rag = _make_tracked_class()()
                    _warm_retrieval(rag)                 # charge corpus (+ bge-m3) maintenant
                    for name in LAZY_NODES:
                        rag._node(name)                  # pré-charge les nœuds
            except Exception as exc:
                _load_error = f"{type(exc).__name__}: {exc}"
                log.exception("chargement de l'agent RAG impossible")
                raise
            _rag, _load_error = rag, None
            _ready.set()
            log.info("agent RAG prêt (%s) en %.1f s", backend_info()["llm_backend"],
                     time.monotonic() - started)
        return _rag


def is_ready() -> bool:
    if settings.RAG_EXECUTOR == "celery":
        from django.core.cache import cache
        return bool(cache.get(READY_CACHE_KEY))
    return _ready.is_set()


def mark_ready_in_cache() -> None:
    """Appelé par le worker Celery une fois l'agent chargé."""
    from django.core.cache import cache
    cache.set(READY_CACHE_KEY, True, timeout=None)


def ensure_loading() -> None:
    """Lance le chargement en arrière-plan s'il n'a pas encore commencé (mode thread)."""
    global _warmup_thread
    if settings.RAG_EXECUTOR == "celery" or _ready.is_set():
        return
    with _lock:
        if _warmup_thread is not None and _warmup_thread.is_alive():
            return
        _warmup_thread = threading.Thread(target=_safe_load, name="rag-warmup", daemon=True)
        _warmup_thread.start()


def _safe_load() -> None:
    try:
        get_rag()
    except Exception:  # noqa: BLE001 — déjà journalisé ; /health le signale
        pass


def load_error() -> str | None:
    return _load_error


def backend_info() -> dict:
    if settings.RAG_FAKE:
        return {"llm_backend": "FakeAgenticRAG", "search_mode": "fake"}
    rag = _rag
    if rag is None:
        return {"llm_backend": None, "search_mode": None}
    tool = getattr(rag, "_search_tool", None)
    return {"llm_backend": type(rag.llm).__name__, "search_mode": getattr(tool, "mode", None)}


# --------------------------------------------------------------------------- #
# Corpus (§ 6.1)
# --------------------------------------------------------------------------- #
FAKE_CORPORA = [
    {"id": "fstbm", "documents": 4, "chunks": 44},
    {"id": "ocr", "documents": 3, "chunks": 981},
]


@lru_cache(maxsize=1)
def corpora_info() -> tuple[dict, ...]:
    from src.retrieval.config import CORPORA, CORPUS_LABELS

    if settings.RAG_FAKE:
        return tuple({**c, "label": CORPUS_LABELS[c["id"]]} for c in FAKE_CORPORA)
    rag = _rag
    tool = getattr(rag, "_search_tool", None) if rag is not None else None
    if tool is not None:
        loaded = tool.retriever.corpora
    else:
        from src.retrieval.loader import load_all
        loaded = load_all()
    return tuple(
        {"id": name, "label": CORPUS_LABELS.get(name, name),
         "documents": len({c.document_id for c in loaded.get(name, [])}),
         "chunks": len(loaded.get(name, []))}
        for name in CORPORA
    )


def corpus_ids() -> tuple[str, ...]:
    from src.retrieval.config import CORPORA
    return tuple(CORPORA)


# --------------------------------------------------------------------------- #
# Exécution d'un job (§ 4.3)
# --------------------------------------------------------------------------- #
def run_job(job_id) -> None:
    """Exécute un job. Les écritures passent par .update() : si la conversation est
    supprimée pendant le calcul, rien n'est recréé et aucune erreur de clé étrangère."""
    from .models import Conversation, Job, Message
    from .serializers import build_history, to_admin_trace, to_public_answer

    job = Job.objects.select_related("conversation", "user_message").filter(pk=job_id).first()
    if job is None or job.state != "queued":
        return
    jobs = Job.objects.filter(pk=job.pk)
    jobs.update(state="running", started_at=timezone.now())
    t0 = time.monotonic()
    progress: list[dict] = []

    def on_node(name: str) -> None:                     # progression visible par GET /jobs/{id}
        progress.append({"node": name, "step": NODE_STEPS.get(name, 0),
                         "label": NODE_LABELS.get(name, name),
                         "t": round(time.monotonic() - t0, 2)})
        jobs.update(current_node=name, progress=list(progress))

    before = job.user_message          # la question en cours n'entre pas dans l'historique
    _local.on_node = on_node
    status, cause = None, None
    try:
        state = get_rag().run(job.question, job.user_role,
                              history=build_history(job.conversation, before=before),
                              corpora=job.corpora or None)
        result = to_public_answer(state)
        status, cause = result["status"], state.get("repli_cause")
        with transaction.atomic():
            updated = jobs.update(state="done", result=result,
                                  admin_trace=to_admin_trace(state, job),
                                  finished_at=timezone.now())
            if updated and Conversation.objects.filter(pk=job.conversation_id).exists():
                Message.objects.create(conversation_id=job.conversation_id, author="assistant",
                                       content=result["answer"], answer=result, job_id=job.pk)
                Conversation.objects.filter(pk=job.conversation_id).update(
                    updated_at=timezone.now())
    except Exception as exc:                            # bug inattendu uniquement
        log.exception("job %s en échec", job.pk)
        jobs.update(state="failed",
                    error={"code": "internal_error",
                           "message": "Une erreur interne est survenue."},
                    admin_trace={"exception": repr(exc)}, finished_at=timezone.now())
        status = "failed"
    finally:
        _local.on_node = None
        log.info("job=%s role=%s durée=%.1fs status=%s repli_cause=%s", job.pk, job.user_role,
                 time.monotonic() - t0, status, cause)


def fail_interrupted_jobs() -> int:
    """Au démarrage (mode thread) : les jobs perdus lors d'un redémarrage passent en échec."""
    from .models import Job

    return Job.objects.filter(state__in=("queued", "running")).update(
        state="failed", finished_at=timezone.now(),
        error={"code": "server_restarted",
               "message": "Le serveur a redémarré pendant le traitement. Reposez la question."})
