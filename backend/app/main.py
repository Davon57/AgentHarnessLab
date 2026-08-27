"""FastAPI application exposing the Agent Harness Lab REST contract."""

from collections.abc import AsyncIterator, Generator
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Annotated, Any

from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from app.agent import DemoAgentStateError, create_and_execute_run, resolve_approval
from app.catalog import architecture_payload, catalog_payload
from app.config import Settings
from app.database import Database
from app.evaluations import EVALUATION_SUITE_NAME, run_builtin_evaluations
from app.models import AgentRun, EvaluationResult, MemoryItem, new_id
from app.schemas import (
    ApprovalDecision,
    EvaluationResultResponse,
    EvaluationSuiteResponse,
    HealthResponse,
    MemoryCreate,
    MemoryResponse,
    RunCreate,
    RunResponse,
)
from app.security import DemoRole, get_demo_role, require_operator
from app.seed import seed_demo_data


def create_app(database_url: str | None = None) -> FastAPI:
    """Create an independently testable application with its own database."""

    settings = Settings.from_environment()
    database = Database(database_url or settings.database_url)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        database.create_all()
        with database.session() as session:
            seed_demo_data(session)
        yield
        database.dispose()

    app = FastAPI(
        title="Agent Harness Lab API",
        version="1.0.0",
        description=(
            "A deterministic teaching API for agent loops, traces, approvals, "
            "memory, and evaluations. It does not call an LLM provider."
        ),
        lifespan=lifespan,
    )
    app.state.database = database
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    def get_session(request: Request) -> Generator[Session, None, None]:
        yield from request.app.state.database.request_session()

    session_dependency = Annotated[Session, Depends(get_session)]
    viewer_dependency = Annotated[DemoRole, Depends(get_demo_role)]
    operator_dependency = Annotated[DemoRole, Depends(require_operator)]

    @app.get("/api/health", response_model=HealthResponse, tags=["system"])
    def health(request: Request, _: viewer_dependency) -> HealthResponse:
        """Report the application and configured database availability."""

        try:
            request.app.state.database.ping()
        except SQLAlchemyError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Database is unavailable.",
            ) from exc
        return HealthResponse(
            status="ok",
            database="ok",
            timestamp=datetime.now(timezone.utc),
        )

    @app.get("/api/catalog", tags=["learning"])
    def get_catalog(_: viewer_dependency) -> dict[str, Any]:
        """Expose fixed lessons, skills, tools, and security principles."""

        return catalog_payload()

    @app.get("/api/architecture", tags=["learning"])
    def get_architecture(_: viewer_dependency) -> dict[str, Any]:
        """Expose the topic-to-implementation map for the teaching project."""

        return architecture_payload()

    @app.get("/api/runs", response_model=list[RunResponse], tags=["runs"])
    def list_runs(
        session: session_dependency,
        _: viewer_dependency,
    ) -> list[RunResponse]:
        """List persisted runs and their ordered traces for any demo role."""

        runs = session.scalars(
            select(AgentRun)
            .options(
                selectinload(AgentRun.traces),
                selectinload(AgentRun.approvals),
            )
            .order_by(AgentRun.created_at.desc(), AgentRun.id.desc())
        ).all()
        return [RunResponse.model_validate(run) for run in runs]

    @app.post(
        "/api/runs",
        response_model=RunResponse,
        status_code=status.HTTP_201_CREATED,
        tags=["runs"],
    )
    def create_run(
        payload: RunCreate,
        session: session_dependency,
        _: operator_dependency,
    ) -> RunResponse:
        """Create and execute a deterministic run until a human gate if needed."""

        run = create_and_execute_run(
            session,
            goal=payload.goal,
            profile=payload.profile,
            skill_ids=payload.skill_ids,
        )
        session.flush()
        return RunResponse.model_validate(run)

    @app.get("/api/runs/{run_id}", response_model=RunResponse, tags=["runs"])
    def get_run(
        run_id: str,
        session: session_dependency,
        _: viewer_dependency,
    ) -> RunResponse:
        """Get a single run, including all structured trace and approval records."""

        return RunResponse.model_validate(_get_run_or_404(session, run_id))

    @app.post(
        "/api/runs/{run_id}/approvals/{approval_id}",
        response_model=RunResponse,
        tags=["approvals"],
    )
    def decide_approval(
        run_id: str,
        approval_id: str,
        payload: ApprovalDecision,
        session: session_dependency,
        role: operator_dependency,
    ) -> RunResponse:
        """Approve or reject a pending write request and persist the outcome."""

        run = _get_run_or_404(session, run_id)
        approval = next(
            (candidate for candidate in run.approvals if candidate.id == approval_id),
            None,
        )
        if approval is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Approval request was not found for this run.",
            )

        try:
            resolve_approval(
                session,
                run=run,
                approval=approval,
                approved=payload.approved,
                decided_by=role.value,
            )
        except DemoAgentStateError as exc:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=str(exc),
            ) from exc

        session.flush()
        return RunResponse.model_validate(run)

    @app.get("/api/memories", response_model=list[MemoryResponse], tags=["memory"])
    def list_memories(
        session: session_dependency,
        _: viewer_dependency,
    ) -> list[MemoryResponse]:
        """List database-backed memory items for any demo role."""

        memories = session.scalars(
            select(MemoryItem).order_by(MemoryItem.created_at.desc(), MemoryItem.id.desc())
        ).all()
        return [MemoryResponse.model_validate(memory) for memory in memories]

    @app.post(
        "/api/memories",
        response_model=MemoryResponse,
        status_code=status.HTTP_201_CREATED,
        tags=["memory"],
    )
    def create_memory(
        payload: MemoryCreate,
        session: session_dependency,
        _: operator_dependency,
    ) -> MemoryResponse:
        """Create a manual local-memory item; no filesystem write is involved."""

        memory = MemoryItem(
            id=new_id(),
            key=payload.key,
            content=payload.content,
            scope=payload.scope,
            source="manual",
        )
        session.add(memory)
        session.flush()
        return MemoryResponse.model_validate(memory)

    @app.get(
        "/api/evaluations",
        response_model=list[EvaluationResultResponse],
        tags=["evaluations"],
    )
    def list_evaluations(
        session: session_dependency,
        _: viewer_dependency,
    ) -> list[EvaluationResultResponse]:
        """List persisted behavior checks for any demo role."""

        results = session.scalars(
            select(EvaluationResult).order_by(
                EvaluationResult.created_at.desc(),
                EvaluationResult.id.desc(),
            )
        ).all()
        return [EvaluationResultResponse.model_validate(result) for result in results]

    @app.post(
        "/api/evaluations/run",
        response_model=EvaluationSuiteResponse,
        tags=["evaluations"],
    )
    def run_evaluations(
        session: session_dependency,
        _: operator_dependency,
    ) -> EvaluationSuiteResponse:
        """Run the local, network-free behavior suite and save its results."""

        results = run_builtin_evaluations(session)
        passed_count = sum(result.passed for result in results)
        return EvaluationSuiteResponse(
            suite_name=EVALUATION_SUITE_NAME,
            total=len(results),
            passed=passed_count,
            failed=len(results) - passed_count,
            results=[EvaluationResultResponse.model_validate(result) for result in results],
        )

    return app


def _get_run_or_404(session: Session, run_id: str) -> AgentRun:
    """Load a run with required child records or produce a stable 404."""

    run = session.scalar(
        select(AgentRun)
        .where(AgentRun.id == run_id)
        .options(
            selectinload(AgentRun.traces),
            selectinload(AgentRun.approvals),
        )
    )
    if run is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Run was not found.",
        )
    return run


app = create_app()
