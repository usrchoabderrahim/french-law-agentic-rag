import os
import sys
from pathlib import Path

from django.apps import AppConfig


def _is_serving_process() -> bool:
    """Vrai pour le processus qui sert l'API (runserver, uvicorn, gunicorn…),
    faux pour migrate, test, shell, celery…"""
    argv = sys.argv
    prog = Path(argv[0]).name.lower() if argv else ""
    if "pytest" in prog or "celery" in prog:
        return False
    if prog in {"manage.py", "django-admin", "django-admin.exe"} or prog.endswith("manage.py"):
        if len(argv) < 2 or argv[1] != "runserver":
            return False
        # runserver avec auto-reload : seul l'enfant (RUN_MAIN=true) sert les requêtes
        return os.environ.get("RUN_MAIN") == "true" or "--noreload" in argv
    return True


class ApiConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "api"

    def ready(self):
        from django.conf import settings

        if settings.RAG_EXECUTOR != "thread" or not _is_serving_process():
            return
        import threading

        def startup():
            from .rag_service import ensure_loading, fail_interrupted_jobs
            try:
                fail_interrupted_jobs()      # jobs perdus au redémarrage précédent
            except Exception:  # noqa: BLE001 — base pas encore migrée, etc.
                pass
            if settings.RAG_WARMUP:
                ensure_loading()             # la 1re question ne paie pas le chargement

        # après le démarrage d'Django (pas d'accès base dans ready() lui-même)
        timer = threading.Timer(0.5, startup)
        timer.daemon = True
        timer.start()
