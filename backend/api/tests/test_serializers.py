"""Conversion state -> Answer / AdminTrace (§ 6.4, § 6.6, § 11.7)."""
import json
from types import SimpleNamespace

import pytest

from api.serializers import build_history, to_admin_trace, to_public_answer
from src.agent import config as rag_config

WARNING = f"\n\n⚠️ {rag_config.WARNING_MESSAGE}"


def state(**over):
    base = {"final_answer": "Réponse [1]." + WARNING, "status": "reponse", "confidence": 0.9,
            "route": "recherche", "repli_cause": None, "sub_results": {},
            "citations": [{"n": 1, "chunk_id": "c1", "document": "Charte", "page": 3,
                           "extract": "trois ans", "score": 0.9}]}
    return {**base, **over}


def test_avertissement_retire():
    out = to_public_answer(state())
    assert out["answer"] == "Réponse [1]." and out["warning"] == rag_config.WARNING_MESSAGE


def test_sans_avertissement():
    out = to_public_answer(state(final_answer=rag_config.FALLBACK_MESSAGE, status="je_ne_sais_pas"))
    assert out["answer"] == rag_config.FALLBACK_MESSAGE and out["warning"] is None


def test_not_found_extrait():
    text = f"**Durée**\nTrois ans [1]\n\n{rag_config.NOT_FOUND_PREFIX}Montant de la bourse ?"
    out = to_public_answer(state(final_answer=text + WARNING))
    assert out["not_found"] == ["Montant de la bourse ?"]


@pytest.mark.parametrize("cause,degraded", [
    ("llm_indisponible", True), ("budget_depasse", True), ("noeud_indisponible", True),
    ("aucune_sous_question_valide", False), ("entree_refusee", False), (None, False),
])
def test_degraded(cause, degraded):
    assert to_public_answer(state(repli_cause=cause))["degraded"] is degraded


def test_citations_filtrees_et_triees():
    cites = [{"n": 2, "chunk_id": "b", "document": "D", "page": None, "extract": "e2"},
             {"n": "x"}, "pas un dict",
             {"n": 1, "chunk_id": "a", "document": None, "page": 4, "extract": "e1", "score": 1}]
    out = to_public_answer(state(citations=cites))["citations"]
    assert [c["n"] for c in out] == [1, 2]
    assert out[0] == {"n": 1, "document": "", "page": 4, "extract": "e1", "chunk_id": "a"}


def test_sous_questions_publiques():
    subs = {"q1": {"text": "a", "status": "valide", "verdict": {"feedback": "secret"}},
            "q2": {"text": "b", "status": "en_cours"}}
    out = to_public_answer(state(sub_results=subs))["sub_questions"]
    assert out == [{"id": "q1", "text": "a", "status": "valide"},
                   {"id": "q2", "text": "b", "status": "insuffisant"}]
    assert "secret" not in json.dumps(out)


def test_trace_admin_sans_texte_des_passages():
    job = SimpleNamespace(id="j1", question="q", user_role="reader", corpora=["fstbm"])
    subs = {"q1": {"text": "a", "status": "valide", "attempts": 1, "queries_tried": ["a"],
                   "cited_chunk_ids": ["c1"],
                   "passages": [{"chunk_id": "c1", "document": "D", "page": 2,
                                 "text": "TEXTE COMPLET DU PASSAGE"}],
                   "verdict": {"supported_ratio": 1.0, "relevance": 1.0, "confidence": 1.0}}}
    trace = {"events": [{"node": "x", "t": 0.1, "obj": object()}], "llm_calls": 8,
             "tokens": 6537, "latency_ms": 12.5}
    out = to_admin_trace(state(sub_results=subs, trace=trace, repli_cause="echec_citations"), job)
    assert out["repli_cause"] == "echec_citations" and out["llm_calls"] == 8
    assert out["latency_ms"] == 12.5 and isinstance(out["events"][0]["obj"], str)
    assert out["sub_results"]["q1"]["passages"] == [{"chunk_id": "c1", "document": "D", "page": 2}]
    assert "TEXTE COMPLET" not in json.dumps(out)


@pytest.mark.django_db
def test_build_history_six_derniers():
    from api.models import Conversation, Message
    conv = Conversation.objects.create()
    for i in range(8):
        Message.objects.create(conversation=conv, author="user" if i % 2 == 0 else "assistant",
                               content=f"m{i}", answer={"citations": [{"n": 1}]} if i % 2 else None)
    history = build_history(conv, before=None)
    assert [m["content"] for m in history] == ["m2", "m3", "m4", "m5", "m6", "m7"]
    assert "citations" not in history[0] and history[1]["citations"] == [{"n": 1}]
