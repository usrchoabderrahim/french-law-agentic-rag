"""Limitation de débit (§ 7.1) : protège le quota LLM gratuit.

Comptée en base sur les Jobs de la dernière heure (survit aux redémarrages et fonctionne
avec un worker Celery séparé) :
  * visiteur / compte reader : N questions par identité ET N par adresse IP ;
  * administrateur : M questions par compte.
"""
from __future__ import annotations

import math
from datetime import timedelta

from django.conf import settings
from django.utils import timezone

from .errors import ApiError
from .models import Job


def _retry_after(queryset, window: timedelta) -> int:
    oldest = queryset.order_by("created_at").values_list("created_at", flat=True).first()
    if oldest is None:
        return 1
    return max(1, math.ceil((oldest + window - timezone.now()).total_seconds()))


def check_rate_limit(identity, ip: str | None) -> None:
    window = timedelta(seconds=settings.RATE_LIMIT_WINDOW_SECONDS)
    recent = Job.objects.filter(created_at__gte=timezone.now() - window)

    if identity.is_admin:
        checks = [(recent.filter(owner=identity.user), settings.RATE_LIMIT_ADMIN)]
    else:
        mine = recent.filter(**({"owner": identity.user} if identity.user is not None
                                else {"visitor": identity.visitor}))
        checks = [(mine, settings.RATE_LIMIT_VISITOR)]
        if ip:
            checks.append((recent.filter(client_ip=ip, user_role="reader"),
                           settings.RATE_LIMIT_VISITOR))

    for queryset, limit in checks:
        if queryset.count() >= limit:
            wait = _retry_after(queryset, window)
            raise ApiError(429, "rate_limited",
                           f"Limite de {limit} questions par heure atteinte. "
                           f"Réessayez dans {math.ceil(wait / 60)} minute(s).",
                           {"retry_after": wait})
