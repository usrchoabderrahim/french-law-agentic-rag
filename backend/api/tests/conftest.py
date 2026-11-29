"""Fixtures communes : faux agent (RAG_FAKE), jobs exécutés immédiatement, clients identifiés."""
from __future__ import annotations

import pytest
from django.contrib.auth.models import User
from rest_framework.test import APIClient

from api import executor, rag_service
from api.fake_rag import FakeAgenticRAG

API = "/api/v1"


@pytest.fixture(autouse=True)
def fake_agent(settings, monkeypatch):
    """Faux agent prêt, sans délai, et exécution synchrone des jobs."""
    settings.RAG_FAKE = True
    settings.RAG_EXECUTOR = "thread"
    monkeypatch.setenv("RAG_FAKE_DELAY", "0")
    monkeypatch.setattr(rag_service, "_rag", FakeAgenticRAG())
    rag_service._ready.set()
    rag_service.corpora_info.cache_clear()
    monkeypatch.setattr(executor, "submit", lambda job_id: rag_service.run_job(job_id))
    yield
    rag_service.corpora_info.cache_clear()


@pytest.fixture
def client() -> APIClient:
    return APIClient()


def new_visitor_client() -> APIClient:
    c = APIClient()
    visitor_id = c.post(f"{API}/visitor").json()["visitor_id"]
    c.credentials(HTTP_X_VISITOR_ID=visitor_id)
    c.visitor_id = visitor_id
    return c


@pytest.fixture
def visitor(db) -> APIClient:
    return new_visitor_client()


@pytest.fixture
def other_visitor(db) -> APIClient:
    return new_visitor_client()


def make_user(username: str, role: str = "reader", password: str = "s3cret-Passw0rd") -> User:
    user = User.objects.create_user(username=username, password=password)
    user.profile.role = role
    user.profile.save()
    return user


def login(username: str, password: str = "s3cret-Passw0rd") -> tuple[APIClient, dict]:
    c = APIClient()
    data = c.post(f"{API}/auth/login", {"username": username, "password": password},
                  format="json").json()
    c.credentials(HTTP_AUTHORIZATION=f"Bearer {data['access']}")
    return c, data


@pytest.fixture
def admin(db) -> APIClient:
    make_user("admin.fstbm", "admin")
    return login("admin.fstbm")[0]


@pytest.fixture
def reader_account(db) -> APIClient:
    make_user("lecteur1", "reader")
    return login("lecteur1")[0]


def ask(c: APIClient, question: str, conversation_id: str | None = None, **extra):
    """Crée (si besoin) une conversation, pose la question et renvoie (réponse 202, conv_id)."""
    if conversation_id is None:
        conversation_id = c.post(f"{API}/conversations", {}, format="json").json()["id"]
    response = c.post(f"{API}/conversations/{conversation_id}/questions",
                      {"question": question, **extra}, format="json")
    return response, conversation_id
