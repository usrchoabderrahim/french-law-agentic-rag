"""Identification (§ 5) : visiteur anonyme par `X-Visitor-Id`, administrateur par JWT.

Le rôle de sécurité n'est JAMAIS lu dans la requête : il est déduit ici, côté serveur.
"""
from __future__ import annotations

import uuid
from dataclasses import dataclass

from django.contrib.auth.models import AnonymousUser, User
from rest_framework import authentication

from .errors import ApiError
from .models import Visitor

VISITOR_HEADER = "HTTP_X_VISITOR_ID"


def client_ip(request) -> str | None:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if forwarded:
        return forwarded.split(",")[0].strip() or None
    return request.META.get("REMOTE_ADDR") or None


class VisitorAuthentication(authentication.BaseAuthentication):
    """Renvoie (AnonymousUser, Visitor) si l'en-tête X-Visitor-Id désigne un visiteur connu."""

    def authenticate(self, request):
        raw = request.META.get(VISITOR_HEADER)
        if not raw:
            return None
        try:
            visitor_id = uuid.UUID(raw.strip())
        except (ValueError, AttributeError):
            raise ApiError(401, "invalid_visitor", "Identifiant visiteur invalide.")
        visitor = Visitor.objects.filter(pk=visitor_id).first()
        if visitor is None:
            raise ApiError(401, "invalid_visitor",
                           "Identifiant visiteur inconnu. Demandez-en un nouveau.")
        ip = client_ip(request)
        if ip and ip != visitor.last_seen_ip:
            Visitor.objects.filter(pk=visitor.pk).update(last_seen_ip=ip)
        return AnonymousUser(), visitor

    def authenticate_header(self, request):
        return "Visitor"


@dataclass(frozen=True)
class Identity:
    """Qui pose la question : un utilisateur authentifié (JWT) ou un visiteur."""

    user: User | None
    visitor: Visitor | None

    @property
    def role(self) -> str:
        """« admin » seulement pour un compte dont le profil est admin ; sinon « reader »."""
        if self.user is not None:
            profile = getattr(self.user, "profile", None)
            if profile is not None and profile.role == "admin":
                return "admin"
        return "reader"

    @property
    def is_admin(self) -> bool:
        return self.role == "admin"

    def owner_filter(self) -> dict:
        """Filtre ORM des objets appartenant à cette identité (conversations)."""
        if self.user is not None:
            return {"owner": self.user}
        return {"visitor": self.visitor}


def get_identity(request) -> Identity | None:
    user = getattr(request, "user", None)
    if user is not None and user.is_authenticated:
        return Identity(user=user, visitor=None)
    if isinstance(request.auth, Visitor):
        return Identity(user=None, visitor=request.auth)
    return None
