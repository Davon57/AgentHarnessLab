"""Idempotent startup data that makes a fresh local database explorable."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.agent import create_and_execute_run
from app.models import AgentRun, MemoryItem


SEED_MEMORIES = (
    {
        "id": "00000000-0000-4000-8000-000000000011",
        "key": "safety-principle",
        "content": (
            "The demo agent may use only registered tools and never runs shell "
            "commands, network calls, or arbitrary filesystem operations."
        ),
        "scope": "shared",
    },
    {
        "id": "00000000-0000-4000-8000-000000000012",
        "key": "approval-principle",
        "content": (
            "A write-like goal pauses at awaiting_approval until an operator "
            "approves or rejects the stored approval request."
        ),
        "scope": "shared",
    },
)

SEED_RUN_ID = "00000000-0000-4000-8000-000000000010"


def seed_demo_data(session: Session) -> None:
    """Insert fixed records only when they are missing, making startup repeatable."""

    for memory_data in SEED_MEMORIES:
        if session.get(MemoryItem, memory_data["id"]) is None:
            session.add(
                MemoryItem(
                    **memory_data,
                    source="seed",
                )
            )
    session.flush()

    if session.get(AgentRun, SEED_RUN_ID) is None:
        create_and_execute_run(
            session,
            run_id=SEED_RUN_ID,
            goal="Read the safety memory and explain the deterministic demo.",
            profile="starter",
            skill_ids=["explain-and-summarize"],
        )
