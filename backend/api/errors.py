"""Format d'erreur unique (§ 6.8) : {"error": {"code", "message", "details"}}, message en français."""
from __future__ import annotations

import logging

from django.http import JsonResponse
from rest_framework import exceptions, status

log = logging.getLogger("api")


class ApiError(exceptions.APIException):
    """Erreur métier : code stable pour le frontend + message affichable tel quel."""

    def __init__(self, http_status: int, code: str, message: str, details: dict | None = None):
        self.status_code = http_status
        self.code = code
        self.message = message
        self.details = details or {}
        super().__init__(detail=message, code=code)


def error_body(code: str, message: str, details: dict | None = None) -> dict:
    return {"error": {"code": code, "message": message, "details": details or {}}}


# Exceptions DRF standard -> (code, message français)
_DEFAULTS: list[tuple[type[exceptions.APIException], str, str]] = [
    (exceptions.NotAuthenticated, "authentication_required",
     "Identification requise : obtenez un identifiant visiteur ou connectez-vous."),
    (exceptions.AuthenticationFailed, "authentication_failed",
     "Votre session a expiré ou est invalide. Veuillez vous reconnecter."),
    (exceptions.PermissionDenied, "forbidden", "Accès réservé aux administrateurs."),
    (exceptions.NotFound, "not_found", "Ressource introuvable."),
    (exceptions.MethodNotAllowed, "method_not_allowed", "Méthode non autorisée."),
    (exceptions.UnsupportedMediaType, "unsupported_media_type",
     "Le corps de la requête doit être au format JSON."),
    (exceptions.ParseError, "invalid_json", "Le corps de la requête n'est pas un JSON valide."),
    (exceptions.Throttled, "rate_limited", "Trop de requêtes. Réessayez plus tard."),
    (exceptions.ValidationError, "invalid_request", "Requête invalide."),
]


def exception_handler(exc, context):
    # import tardif : rest_framework.views importe les classes d'authentification (cycle)
    from rest_framework.views import exception_handler as drf_exception_handler

    if isinstance(exc, ApiError):
        return _response(exc.status_code, exc.code, exc.message, exc.details)

    # Http404 / PermissionDenied de Django -> équivalents DRF
    response = drf_exception_handler(exc, context)
    if response is None:
        log.exception("erreur interne non gérée", exc_info=exc)
        return _response(500, "internal_error", "Une erreur interne est survenue.")

    # token_not_valid (SimpleJWT) : on garde un code explicite pour le frontend
    if getattr(exc, "default_code", None) == "token_not_valid" or (
        isinstance(exc.detail, dict) and exc.detail.get("code") == "token_not_valid"
    ):
        return _response(response.status_code, "token_invalid",
                         "Votre session a expiré ou est invalide. Veuillez vous reconnecter.",
                         headers=response)

    for klass, code, message in _DEFAULTS:
        if isinstance(exc, klass):
            details = {}
            if isinstance(exc, exceptions.ValidationError):
                details = {"fields": exc.detail}
            if isinstance(exc, exceptions.Throttled) and exc.wait:
                details = {"retry_after": int(exc.wait)}
            return _response(response.status_code, code, message, details, headers=response)
    return _response(response.status_code, "error", str(exc), headers=response)


def _response(http_status, code, message, details=None, headers=None):
    from rest_framework.response import Response

    out = Response(error_body(code, message, details), status=http_status)
    if headers is not None:
        for name in ("WWW-Authenticate", "Retry-After", "Allow"):
            if name in headers:
                out[name] = headers[name]
    return out


# --- vues d'erreur Django (hors DRF) en JSON ---------------------------------------
def json_404(request, exception=None):
    return JsonResponse(error_body("not_found", "Ressource introuvable."), status=404)


def json_500(request):
    return JsonResponse(error_body("internal_error", "Une erreur interne est survenue."),
                        status=status.HTTP_500_INTERNAL_SERVER_ERROR)
