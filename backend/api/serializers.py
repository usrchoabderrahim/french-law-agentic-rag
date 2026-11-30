"""Objets JSON publics (§ 6) — contrat partagé avec le frontend.

Règle F-SEC-05 : `repli_cause`, `trace` et le détail de `sub_results` ne sortent que via
`to_admin_trace` / l'endpoint admin. Les DTO publics ci-dessous ne les contiennent jamais.
"""
from __future__ import annotations

import json
from datetime import datetime
from typing import Any

from src.agent import config as rag_config

TECHNICAL_CAUSES = {"llm_indisponible", "budget_depasse", "noeud_indisponible"}
SUFFIX = f"\n\n⚠️ {rag_config.WARNING_MESSAGE}"
TITLE_MAX = 120
AUTO_TITLE_CHARS = 60


def iso(value: datetime | None) -> str | None:
    if value is None:
        return None
    return value.strftime("%Y-%m-%dT%H:%M:%SZ")


def json_safe(value: Any) -> Any:
    """Convertit en JSON pur (valeurs non sérialisables -> str)."""
    return json.loads(json.dumps(value, ensure_ascii=False, default=str))


# --------------------------------------------------------------------------- #
# state (AgenticRAG.run) -> Answer public  (§ 6.4, implémenté tel quel)
# --------------------------------------------------------------------------- #
def to_public_answer(state: dict) -> dict:
    text = state.get("final_answer") or ""
    warning = None
    if text.endswith(SUFFIX):
        text, warning = text[: -len(SUFFIX)], rag_config.WARNING_MESSAGE
    citations = [
        {"n": c["n"], "document": str(c.get("document") or ""), "page": c.get("page"),
         "extract": str(c.get("extract") or ""), "chunk_id": str(c.get("chunk_id") or "")}
        for c in (state.get("citations") or []) if isinstance(c, dict) and isinstance(c.get("n"), int)
    ]
    subs = state.get("sub_results") or {}
    return {
        "answer": text,
        "status": state["status"],
        "confidence": state.get("confidence"),
        "route": state.get("route"),
        "citations": sorted(citations, key=lambda c: c["n"]),
        "sub_questions": [{"id": k, "text": v["text"],
                           "status": "valide" if v["status"] == "valide" else "insuffisant"}
                          for k, v in subs.items()],
        "not_found": [line[len(rag_config.NOT_FOUND_PREFIX):].strip()
                      for line in text.splitlines() if line.startswith(rag_config.NOT_FOUND_PREFIX)],
        "warning": warning,
        "degraded": state.get("repli_cause") in TECHNICAL_CAUSES,
    }


# --------------------------------------------------------------------------- #
# state -> AdminTrace (§ 6.6) — admin uniquement
# --------------------------------------------------------------------------- #
_PASSAGE_KEYS = ("chunk_id", "document", "page")
_SUB_KEYS = ("text", "status", "attempts", "queries_tried", "cited_chunk_ids",
             "rejected_chunk_ids", "partial_answer", "verdict")


def _admin_sub(sub: dict) -> dict:
    out = {k: sub[k] for k in _SUB_KEYS if k in sub}
    out["passages"] = [{k: p.get(k) for k in _PASSAGE_KEYS}
                       for p in sub.get("passages") or [] if isinstance(p, dict)]
    return out


def to_admin_trace(state: dict, job) -> dict:
    trace = state.get("trace") or {}
    return json_safe({
        "job_id": str(job.id),
        "question": job.question,
        "user_role": job.user_role,
        "corpora": job.corpora,
        "repli_cause": state.get("repli_cause"),
        "llm_calls": trace.get("llm_calls", 0),
        "tokens": trace.get("tokens", 0),
        "latency_ms": trace.get("latency_ms"),
        "events": trace.get("events", []),
        "sub_results": {k: _admin_sub(v) for k, v in (state.get("sub_results") or {}).items()
                        if isinstance(v, dict)},
    })


# --------------------------------------------------------------------------- #
# Historique passé à run() (§ 8) : messages ANTÉRIEURS à la question en cours
# --------------------------------------------------------------------------- #
def build_history(conversation, before) -> list[dict]:
    """`before` : le Message de la question en cours (exclu) ou None (tous les messages)."""
    msgs = conversation.messages.all()
    if before is not None:
        msgs = msgs.filter(position__lt=before.position)
    msgs = list(msgs.order_by("-position")[:6])[::-1]
    return [{"role": m.author, "content": m.content,
             **({"citations": (m.answer or {}).get("citations", [])}
                if m.author == "assistant" else {})}
            for m in msgs]


# --------------------------------------------------------------------------- #
# DTO publics
# --------------------------------------------------------------------------- #
def job_out(job) -> dict:
    """Job public (§ 6.5) : jamais admin_trace."""
    return {
        "job_id": str(job.id),
        "conversation_id": str(job.conversation_id),
        "state": job.state,
        "current_node": job.current_node,
        "progress": job.progress or [],
        "answer": job.result if job.state == "done" else None,
        "error": job.error if job.state == "failed" else None,
        "created_at": iso(job.created_at),
        "started_at": iso(job.started_at),
        "finished_at": iso(job.finished_at),
    }


def message_out(message) -> dict:
    return {
        "id": str(message.id),
        "author": message.author,
        "content": message.content,
        "created_at": iso(message.created_at),
        "job_id": str(message.job_id) if message.job_id else None,
        "answer": message.answer if message.author == "assistant" else None,
    }


def conversation_out(conversation, message_count: int | None = None) -> dict:
    if message_count is None:
        message_count = conversation.messages.count()
    return {
        "id": str(conversation.id),
        "title": conversation.title,
        "created_at": iso(conversation.created_at),
        "updated_at": iso(conversation.updated_at),
        "message_count": message_count,
    }


def user_out(identity) -> dict:
    if identity is None or identity.user is None:
        return {"id": None, "username": None, "role": "reader", "is_authenticated": False}
    return {"id": identity.user.id, "username": identity.user.username,
            "role": identity.role, "is_authenticated": True}


def auto_title(question: str) -> str:
    return " ".join(question.split())[:AUTO_TITLE_CHARS]
