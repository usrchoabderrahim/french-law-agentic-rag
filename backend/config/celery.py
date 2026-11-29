"""Application Celery (RAG_EXECUTOR=celery).

    celery -A config worker --concurrency=2 --loglevel=info          # Linux
    celery -A config worker --pool=solo --loglevel=info              # Windows
"""
import os

from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

app = Celery("config")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()
