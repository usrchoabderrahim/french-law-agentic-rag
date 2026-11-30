"""Envoi d'un job au worker : ThreadPoolExecutor (développement, défaut) ou Celery (production).

RAG_EXECUTOR=thread : simple, mais les jobs en cours sont perdus si le serveur redémarre
(ils passent en `failed` au redémarrage suivant). RAG_EXECUTOR=celery : worker séparé + Redis.
"""
from __future__ import annotations

import threading
from concurrent.futures import ThreadPoolExecutor

from django.conf import settings
from django.db import close_old_connections, connection, transaction

_pool: ThreadPoolExecutor | None = None
_pool_lock = threading.Lock()


def _thread_pool() -> ThreadPoolExecutor:
    global _pool
    with _pool_lock:
        if _pool is None:
            _pool = ThreadPoolExecutor(max_workers=settings.RAG_WORKERS,
                                       thread_name_prefix="rag-job")
        return _pool


def _run_in_thread(job_id) -> None:
    from .rag_service import run_job

    close_old_connections()
    try:
        run_job(job_id)
    finally:
        connection.close()          # chaque thread a sa propre connexion


def submit(job_id) -> None:
    """Planifie l'exécution APRÈS validation de la transaction qui a créé le job."""
    if settings.RAG_EXECUTOR == "celery":
        from .tasks import run_job_task
        transaction.on_commit(lambda: run_job_task.delay(str(job_id)))
    else:
        transaction.on_commit(lambda: _thread_pool().submit(_run_in_thread, job_id))
