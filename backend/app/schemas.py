"""Pydantic request and response contracts for the stable REST API."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ApiModel(BaseModel):
    """ORM-friendly base response model."""

    model_config = ConfigDict(from_attributes=True)


class HealthResponse(ApiModel):
    status: str
    database: str
    timestamp: datetime


class TraceEventResponse(ApiModel):
    id: str
    run_id: str
    sequence: int
    stage: str
    message: str
    input_summary: dict[str, Any]
    output_summary: dict[str, Any]
    status: str
    occurred_at: datetime


class ApprovalResponse(ApiModel):
    id: str
    run_id: str
    tool_name: str
    reason: str
    requested_permissions: dict[str, Any]
    status: str
    requested_at: datetime
    decided_at: datetime | None
    decided_by: str | None


class RunCreate(BaseModel):
    goal: str = Field(min_length=1, max_length=2_000)
    profile: str = Field(default="learning", min_length=1, max_length=100)
    skill_ids: list[str] = Field(default_factory=list, max_length=10)

    @field_validator("goal", "profile")
    @classmethod
    def reject_blank_text(cls, value: str) -> str:
        """Avoid accepting whitespace-only goals or profile names."""

        cleaned = value.strip()
        if not cleaned:
            raise ValueError("must not be blank")
        return cleaned

    @field_validator("skill_ids")
    @classmethod
    def normalize_skill_ids(cls, values: list[str]) -> list[str]:
        """Keep client input predictable without rejecting unknown lesson IDs."""

        cleaned = [skill_id.strip() for skill_id in values if skill_id.strip()]
        return list(dict.fromkeys(cleaned))


class RunResponse(ApiModel):
    id: str
    goal: str
    profile: str
    skill_ids: list[str]
    status: str
    current_stage: str
    output_summary: str | None
    created_at: datetime
    updated_at: datetime
    traces: list[TraceEventResponse]
    approvals: list[ApprovalResponse]


class ApprovalDecision(BaseModel):
    approved: bool


class MemoryCreate(BaseModel):
    key: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=5_000)
    scope: str = Field(default="shared", min_length=1, max_length=100)

    @field_validator("key", "content", "scope")
    @classmethod
    def normalize_memory_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("must not be blank")
        return cleaned


class MemoryResponse(ApiModel):
    id: str
    key: str
    content: str
    scope: str
    source: str
    source_run_id: str | None
    created_at: datetime


class EvaluationResultResponse(ApiModel):
    id: str
    suite_name: str
    case_name: str
    passed: bool
    expected: dict[str, Any]
    actual: dict[str, Any]
    detail: str
    created_at: datetime


class EvaluationSuiteResponse(ApiModel):
    suite_name: str
    total: int
    passed: int
    failed: int
    results: list[EvaluationResultResponse]
