"""A deterministic, allowlisted agent loop used for teaching harness design."""

from __future__ import annotations

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.catalog import SKILL_BY_ID, TOOL_BY_ID
from app.models import ApprovalRequest, AgentRun, MemoryItem, TraceEvent, new_id, utc_now


# This intentionally errs toward asking for approval. It is a classroom demo,
# not a semantic classifier or a replacement for a production policy engine.
WRITE_INTENT_TOKENS = (
    "save",
    "write",
    "record",
    "note",
    "保存",
    "写入",
    "记录",
    "笔记",
    "写",
)


class DemoAgentStateError(RuntimeError):
    """Raised only if persisted state violates the deterministic state machine."""


def create_and_execute_run(
    session: Session,
    *,
    goal: str,
    profile: str,
    skill_ids: list[str],
    run_id: str | None = None,
) -> AgentRun:
    """Create a run and execute every non-sensitive stage synchronously."""

    run = AgentRun(
        id=run_id or new_id(),
        goal=goal,
        profile=profile,
        skill_ids=list(skill_ids),
        status="running",
        current_stage="receive",
    )
    session.add(run)
    session.flush()
    _execute_initial_loop(session, run)
    return run


def is_write_intent(goal: str) -> bool:
    """Classify explicit write-like goals conservatively and deterministically."""

    normalized_goal = goal.casefold()
    return any(token in normalized_goal for token in WRITE_INTENT_TOKENS)


def resolve_approval(
    session: Session,
    *,
    run: AgentRun,
    approval: ApprovalRequest,
    approved: bool,
    decided_by: str,
) -> AgentRun:
    """Persist a decision and either finish safely or reject without a write."""

    if approval.run_id != run.id:
        raise DemoAgentStateError("审批请求不属于当前运行。")
    if approval.status != "pending" or run.status != "awaiting_approval":
        raise DemoAgentStateError("只能处理待确认的审批请求。")

    tool = TOOL_BY_ID.get(approval.tool_name)
    if tool is None or not tool.requires_approval:
        raise DemoAgentStateError("审批请求引用了不允许的敏感工具。")

    approval.status = "approved" if approved else "rejected"
    approval.decided_at = utc_now()
    approval.decided_by = decided_by
    _add_trace(
        run,
        stage="approval",
        message=(
            "人工操作员已批准本次写入请求。"
            if approved
            else "人工操作员已拒绝本次写入请求。"
        ),
        input_summary={"approval_id": approval.id, "tool": approval.tool_name},
        output_summary={"decision": approval.status, "decided_by": decided_by},
        status=approval.status,
    )

    if not approved:
        run.status = "rejected"
        run.current_stage = "finish"
        run.output_summary = (
            "人工操作员拒绝了写入请求；write_note 未被执行。"
        )
        _add_trace(
            run,
            stage="finish",
            message="运行因审批被拒绝而结束；没有执行可变工具。",
            input_summary={"approval_id": approval.id},
            output_summary={"run_status": run.status, "tool_executed": False},
            status="rejected",
        )
        return run

    run.status = "running"
    run.current_stage = "tool"
    tool_result = _execute_allowed_tool(
        session,
        tool_name=approval.tool_name,
        run=run,
        approval_granted=True,
    )
    _add_trace(
        run,
        stage="tool",
        message="已在数据库沙箱中执行获批的允许列表工具 write_note。",
        input_summary={"tool": approval.tool_name, "approval_id": approval.id},
        output_summary=tool_result,
        status="completed",
    )
    _finish_success(run, tool_name=approval.tool_name, tool_result=tool_result)
    return run


def _execute_initial_loop(session: Session, run: AgentRun) -> None:
    """Run receive → plan → context → select skill → tool → validate → finish."""

    write_requested = is_write_intent(run.goal)
    _add_trace(
        run,
        stage="receive",
        message="已接收目标，准备执行确定性的演示运行。",
        input_summary={"goal": run.goal, "profile": run.profile},
        output_summary={"accepted": True},
        status="completed",
    )

    run.current_stage = "plan"
    selected_tool = _select_tool(run.goal, write_requested)
    _add_trace(
        run,
        stage="plan",
        message="已根据目标的写入意图策略生成固定执行计划。",
        input_summary={"goal": run.goal},
        output_summary={
            "selected_tool": selected_tool,
            "requires_approval": TOOL_BY_ID[selected_tool].requires_approval,
        },
        status="completed",
    )

    run.current_stage = "context"
    context_summary = _retrieve_context(session)
    _add_trace(
        run,
        stage="context",
        message="已加载数量受限的数据库记忆摘要。",
        input_summary={"memory_limit": 3},
        output_summary=context_summary,
        status="completed",
    )

    run.current_stage = "select_skill"
    selected_skill, ignored_skill_ids = _select_skill(
        requested_skill_ids=run.skill_ids,
        write_requested=write_requested,
        goal=run.goal,
    )
    _add_trace(
        run,
        stage="select_skill",
        message="已选择一个已注册教学技能；未知技能 ID 会被忽略。",
        input_summary={"requested_skill_ids": run.skill_ids},
        output_summary={
            "selected_skill": selected_skill,
            "ignored_skill_ids": ignored_skill_ids,
        },
        status="completed",
    )

    tool = TOOL_BY_ID[selected_tool]
    if tool.requires_approval:
        approval = ApprovalRequest(
            id=new_id(),
            run_id=run.id,
            tool_name=tool.id,
            reason=(
                "目标包含明确的写入意图，因此只允许操作数据库的 "
                "write_note 工具需要人工决定。"
            ),
            requested_permissions={
                "permission_level": tool.permission_level,
                "requires_approval": tool.requires_approval,
                "sandbox_policy": tool.sandbox_policy,
            },
        )
        run.approvals.append(approval)
        run.status = "awaiting_approval"
        run.current_stage = "awaiting_approval"
        _add_trace(
            run,
            stage="tool",
            message="已选择 write_note，但在人工确认前不会执行。",
            input_summary={"tool": tool.id, "permission_level": tool.permission_level},
            output_summary={
                "executed": False,
                "reason": "需要人工审批",
                "approval_id": approval.id,
            },
            status="awaiting_approval",
        )
        _add_trace(
            run,
            stage="approval",
            message="已创建可持久化的待处理审批请求。",
            input_summary={"tool": tool.id},
            output_summary={"approval_id": approval.id, "status": "pending"},
            status="pending",
        )
        return

    run.current_stage = "tool"
    tool_result = _execute_allowed_tool(
        session,
        tool_name=tool.id,
        run=run,
        approval_granted=False,
    )
    _add_trace(
        run,
        stage="tool",
        message=f"已执行允许列表中的只读模拟工具 {tool.id}。",
        input_summary={"tool": tool.id, "permission_level": tool.permission_level},
        output_summary=tool_result,
        status="completed",
    )
    _finish_success(run, tool_name=tool.id, tool_result=tool_result)


def _finish_success(
    run: AgentRun,
    *,
    tool_name: str,
    tool_result: dict[str, Any],
) -> None:
    """Write validation and finish trace events for a successful execution."""

    run.current_stage = "validate"
    _add_trace(
        run,
        stage="validate",
        message="已验证所选工具位于允许列表中且执行完成。",
        input_summary={"tool": tool_name},
        output_summary={
            "allowlisted": tool_name in TOOL_BY_ID,
            "tool_status": "completed",
        },
        status="completed",
    )

    run.status = "completed"
    run.current_stage = "finish"
    run.output_summary = (
        f"已使用 {tool_name} 完成确定性演示；"
        "未调用真实模型、shell、网络或任意文件系统命令。"
    )
    _add_trace(
        run,
        stage="finish",
        message="确定性 Agent 循环已完成。",
        input_summary={"tool": tool_name},
        output_summary={
            "run_status": run.status,
            "result_keys": sorted(tool_result.keys()),
        },
        status="completed",
    )


def _select_tool(goal: str, write_requested: bool) -> str:
    """Choose only from the fixed tool registry; never execute user commands."""

    if write_requested:
        return "write_note"
    if "catalog" in goal.casefold() or "目录" in goal:
        return "search_catalog"
    return "read_memory"


def _select_skill(
    *,
    requested_skill_ids: list[str],
    write_requested: bool,
    goal: str,
) -> tuple[str, list[str]]:
    """Pick a known skill deterministically while retaining ignored IDs in trace."""

    known_requested = [skill_id for skill_id in requested_skill_ids if skill_id in SKILL_BY_ID]
    ignored_skill_ids = [
        skill_id for skill_id in requested_skill_ids if skill_id not in SKILL_BY_ID
    ]
    if known_requested:
        return known_requested[0], ignored_skill_ids
    if write_requested:
        return "safe-note-taking", ignored_skill_ids
    if "catalog" in goal.casefold() or "目录" in goal:
        return "catalog-navigation", ignored_skill_ids
    return "explain-and-summarize", ignored_skill_ids


def _retrieve_context(session: Session) -> dict[str, Any]:
    """Return bounded context so the trace is readable and deterministic."""

    memory_items = session.scalars(
        select(MemoryItem)
        .order_by(MemoryItem.created_at.desc(), MemoryItem.id.desc())
        .limit(3)
    ).all()
    return {
        "memory_count": len(memory_items),
        "memory_keys": [item.key for item in memory_items],
    }


def _execute_allowed_tool(
    session: Session,
    *,
    tool_name: str,
    run: AgentRun,
    approval_granted: bool,
) -> dict[str, Any]:
    """Execute a fixed simulation, rejecting unknown or unapproved tools."""

    tool = TOOL_BY_ID.get(tool_name)
    if tool is None:
        raise DemoAgentStateError(f"Tool {tool_name!r} is not allowlisted.")
    if tool.requires_approval and not approval_granted:
        raise DemoAgentStateError(f"Tool {tool_name!r} requires approval.")

    if tool_name == "read_memory":
        count = session.scalar(select(func.count()).select_from(MemoryItem)) or 0
        return {
            "tool": tool_name,
            "memory_count": int(count),
            "simulated": True,
        }
    if tool_name == "search_catalog":
        return {
            "tool": tool_name,
            "tool_ids": sorted(TOOL_BY_ID),
            "simulated": True,
        }
    if tool_name == "write_note":
        # This is the only mutable tool. Its sandbox is an ORM insert into the
        # local database; the goal is never interpreted as a path or command.
        note = MemoryItem(
            id=new_id(),
            key=f"approved-note-{run.id[:8]}",
            content=f"Approved note generated from goal: {run.goal}",
            scope="agent-run",
            source="demo-agent",
            source_run_id=run.id,
        )
        session.add(note)
        session.flush()
        return {
            "tool": tool_name,
            "memory_id": note.id,
            "memory_key": note.key,
            "simulated": True,
        }

    # Kept for future registry edits: an allowlisted definition alone must not
    # silently make a new side-effecting implementation executable.
    raise DemoAgentStateError(f"Tool {tool_name!r} has no simulation handler.")


def _add_trace(
    run: AgentRun,
    *,
    stage: str,
    message: str,
    input_summary: dict[str, Any],
    output_summary: dict[str, Any],
    status: str,
) -> None:
    """Append an ordered, structured, timestamped trace event."""

    run.traces.append(
        TraceEvent(
            id=new_id(),
            sequence=len(run.traces) + 1,
            stage=stage,
            message=message,
            input_summary=input_summary,
            output_summary=output_summary,
            status=status,
        )
    )
    run.updated_at = utc_now()
