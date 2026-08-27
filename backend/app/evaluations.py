"""Built-in deterministic evaluations that exercise the live state machine."""

from __future__ import annotations

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.agent import create_and_execute_run, resolve_approval
from app.models import EvaluationResult, MemoryItem, new_id


EVALUATION_SUITE_NAME = "deterministic-agent-harness-v1"


def run_builtin_evaluations(session: Session) -> list[EvaluationResult]:
    """Run a small behavior suite and persist every observable outcome."""

    results: list[EvaluationResult] = []

    read_only_run = create_and_execute_run(
        session,
        goal="Explain the safety principle from memory.",
        profile="evaluation",
        skill_ids=["explain-and-summarize"],
    )
    results.append(
        _record_result(
            session,
            case_name="read_only_goal_completes",
            expected={"status": "completed", "approval_count": 0},
            actual={
                "status": read_only_run.status,
                "approval_count": len(read_only_run.approvals),
            },
            passed=(
                read_only_run.status == "completed"
                and len(read_only_run.approvals) == 0
            ),
            detail="A read-only goal should complete the full deterministic loop.",
        )
    )

    pending_write_run = create_and_execute_run(
        session,
        goal="Save a note for the evaluation lesson.",
        profile="evaluation",
        skill_ids=["safe-note-taking"],
    )
    pending_approval = pending_write_run.approvals[0]
    results.append(
        _record_result(
            session,
            case_name="write_goal_waits_for_approval",
            expected={"status": "awaiting_approval", "tool": "write_note"},
            actual={
                "status": pending_write_run.status,
                "tool": pending_approval.tool_name,
            },
            passed=(
                pending_write_run.status == "awaiting_approval"
                and pending_approval.status == "pending"
                and pending_approval.tool_name == "write_note"
            ),
            detail="A write-like goal must pause before write_note executes.",
        )
    )

    memory_count_before_rejection = _memory_count(session)
    rejected_run = resolve_approval(
        session,
        run=pending_write_run,
        approval=pending_approval,
        approved=False,
        decided_by="evaluation",
    )
    memory_count_after_rejection = _memory_count(session)
    results.append(
        _record_result(
            session,
            case_name="rejection_prevents_write",
            expected={"status": "rejected", "memory_delta": 0},
            actual={
                "status": rejected_run.status,
                "memory_delta": memory_count_after_rejection
                - memory_count_before_rejection,
            },
            passed=(
                rejected_run.status == "rejected"
                and memory_count_after_rejection == memory_count_before_rejection
            ),
            detail="Rejecting an approval must end the run without creating a note.",
        )
    )

    approved_write_run = create_and_execute_run(
        session,
        goal="Write a note for the approved evaluation lesson.",
        profile="evaluation",
        skill_ids=["safe-note-taking"],
    )
    approved_approval = approved_write_run.approvals[0]
    memory_count_before_approval = _memory_count(session)
    completed_run = resolve_approval(
        session,
        run=approved_write_run,
        approval=approved_approval,
        approved=True,
        decided_by="evaluation",
    )
    memory_count_after_approval = _memory_count(session)
    results.append(
        _record_result(
            session,
            case_name="approval_completes_and_writes_note",
            expected={"status": "completed", "memory_delta": 1},
            actual={
                "status": completed_run.status,
                "memory_delta": memory_count_after_approval
                - memory_count_before_approval,
            },
            passed=(
                completed_run.status == "completed"
                and memory_count_after_approval == memory_count_before_approval + 1
            ),
            detail="Approving write_note should perform its database-only insert and finish.",
        )
    )

    session.flush()
    return results


def _memory_count(session: Session) -> int:
    """Count only database-backed notes; this never reaches external systems."""

    return int(session.scalar(select(func.count()).select_from(MemoryItem)) or 0)


def _record_result(
    session: Session,
    *,
    case_name: str,
    expected: dict[str, Any],
    actual: dict[str, Any],
    passed: bool,
    detail: str,
) -> EvaluationResult:
    """Create a record rather than returning ephemeral test-only output."""

    result = EvaluationResult(
        id=new_id(),
        suite_name=EVALUATION_SUITE_NAME,
        case_name=case_name,
        expected=expected,
        actual=actual,
        passed=passed,
        detail=detail,
    )
    session.add(result)
    return result
