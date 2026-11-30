"""§ 11.8 — vrai agent (mode heuristique hors-ligne) sur les vrais corpus.

    python -m pytest -m slow

Ignoré tant que data/embeddings/ n'est pas présent (voir docs/AGENTIC_RAG.md).
"""
import pytest

from api import rag_service
from src.retrieval.config import CORPORA

from .conftest import API, ask

DATA_PRESENT = all((p / "embeddings.npy").exists() for p in CORPORA.values())

pytestmark = [
    pytest.mark.slow,
    pytest.mark.django_db,
    pytest.mark.skipif(not DATA_PRESENT, reason="data/embeddings absent (embeddings_*.zip)"),
]


@pytest.fixture
def real_agent(settings, monkeypatch):
    settings.RAG_FAKE = False
    monkeypatch.setenv("RAG_LLM", "heuristic")
    monkeypatch.setenv("RAG_SEARCH_MODE", "bm25")       # pas besoin du modèle bge-m3
    monkeypatch.setattr(rag_service, "_rag", None)
    rag_service._ready.clear()
    rag_service.get_rag()
    yield
    rag_service._ready.set()


def test_vraie_question(visitor, real_agent):
    response, _ = ask(visitor, "Quelle est la durée de préparation de la thèse ?")
    job = visitor.get(f"{API}/jobs/{response.json()['job_id']}").json()
    assert job["state"] == "done"
    assert job["answer"]["status"] == "reponse"
    assert job["answer"]["citations"]
    nodes = [p["node"] for p in job["progress"]]
    assert nodes[:2] == ["garde_entree", "orchestrateur"] and nodes[-1] == "finalisation"
