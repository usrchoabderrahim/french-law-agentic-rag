try:  # Celery n'est utile qu'avec RAG_EXECUTOR=celery
    from .celery import app as celery_app
except ImportError:  # pragma: no cover
    celery_app = None

__all__ = ("celery_app",)
