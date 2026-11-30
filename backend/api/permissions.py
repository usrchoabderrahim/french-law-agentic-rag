from __future__ import annotations

from rest_framework.permissions import BasePermission

from .authentication import get_identity


class VisitorOrAdmin(BasePermission):
    """Un visiteur identifié (X-Visitor-Id) ou un utilisateur connecté (JWT)."""

    def has_permission(self, request, view) -> bool:
        return get_identity(request) is not None


class IsAdminRole(BasePermission):
    """Endpoints /admin/… : profil admin obligatoire (403 sinon, 401 si non identifié)."""

    message = "Accès réservé aux administrateurs."

    def has_permission(self, request, view) -> bool:
        identity = get_identity(request)
        if identity is None:
            return False
        return identity.is_admin
