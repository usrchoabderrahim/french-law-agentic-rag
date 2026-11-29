"""Tâche Celery (RAG_EXECUTOR=celery)."""
from __future__ import annotations

from celery import shared_task
from celery.signals import worker_process_init, worker_ready


@shared_task(name="api.run_job")
def run_job_task(job_id: str) -> None:
    from .rag_service import run_job
    run_job(job_id)


def _load_agent() -> None:
    """Charge l'agent au démarrage du worker : la 1re question ne paie pas les ~20 s."""
    from .rag_service import get_rag, mark_ready_in_cache
    get_rag()
    mark_ready_in_cache()


@worker_process_init.connect(weak=False)
def _on_child_start(**_kwargs) -> None:
    """Pool prefork (Linux) : un chargement par processus enfant."""
    _load_agent()


@worker_ready.connect(weak=False)
def _on_worker_ready(sender=None, **_kwargs) -> None:
    """Pools solo / threads (Windows) : les tâches tournent dans ce processus."""
    pool = getattr(sender, "pool", None)
    if pool is not None and type(pool).__module__.endswith("prefork"):
        return                      # déjà chargé dans chaque enfant
    _load_agent()
