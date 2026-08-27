"""Contract tests for the deterministic, network-free teaching backend."""

from __future__ import annotations

from fastapi.testclient import TestClient


OPERATOR_HEADERS = {"X-Demo-Role": "operator"}
VIEWER_HEADERS = {"X-Demo-Role": "viewer"}


def test_health_endpoint_reports_database_ready(client: TestClient) -> None:
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["database"] == "ok"


def test_operator_can_create_completed_read_only_run(client: TestClient) -> None:
    response = client.post(
        "/api/runs",
        headers=OPERATOR_HEADERS,
        json={
            "goal": "Explain the seeded safety principle.",
            "profile": "student",
            "skill_ids": ["explain-and-summarize"],
        },
    )

    assert response.status_code == 201
    run = response.json()
    assert run["status"] == "completed"
    assert run["current_stage"] == "finish"
    assert [event["stage"] for event in run["traces"]] == [
        "receive",
        "plan",
        "context",
        "select_skill",
        "tool",
        "validate",
        "finish",
    ]
    assert run["approvals"] == []


def test_write_run_can_be_rejected_without_creating_note(client: TestClient) -> None:
    create_response = client.post(
        "/api/runs",
        headers=OPERATOR_HEADERS,
        json={
            "goal": "Save a note that should require review.",
            "profile": "student",
            "skill_ids": ["safe-note-taking"],
        },
    )

    assert create_response.status_code == 201
    awaiting_run = create_response.json()
    assert awaiting_run["status"] == "awaiting_approval"
    approval_id = awaiting_run["approvals"][0]["id"]

    reject_response = client.post(
        f"/api/runs/{awaiting_run['id']}/approvals/{approval_id}",
        headers=OPERATOR_HEADERS,
        json={"approved": False},
    )

    assert reject_response.status_code == 200
    rejected_run = reject_response.json()
    assert rejected_run["status"] == "rejected"
    assert rejected_run["approvals"][0]["status"] == "rejected"
    assert rejected_run["traces"][-1]["stage"] == "finish"
    assert rejected_run["traces"][-1]["output_summary"]["tool_executed"] is False

    memories_response = client.get("/api/memories")
    assert memories_response.status_code == 200
    assert not any(
        memory["source_run_id"] == awaiting_run["id"]
        for memory in memories_response.json()
    )


def test_approved_write_run_completes_and_persists_database_note(
    client: TestClient,
) -> None:
    create_response = client.post(
        "/api/runs",
        headers=OPERATOR_HEADERS,
        json={
            "goal": "Record an approved note for the lesson.",
            "profile": "student",
            "skill_ids": ["safe-note-taking"],
        },
    )
    awaiting_run = create_response.json()
    approval_id = awaiting_run["approvals"][0]["id"]

    approve_response = client.post(
        f"/api/runs/{awaiting_run['id']}/approvals/{approval_id}",
        headers=OPERATOR_HEADERS,
        json={"approved": True},
    )

    assert approve_response.status_code == 200
    completed_run = approve_response.json()
    assert completed_run["status"] == "completed"
    assert completed_run["approvals"][0]["status"] == "approved"
    assert [event["stage"] for event in completed_run["traces"][-3:]] == [
        "tool",
        "validate",
        "finish",
    ]

    memories_response = client.get("/api/memories")
    assert any(
        memory["source_run_id"] == awaiting_run["id"]
        and memory["source"] == "demo-agent"
        for memory in memories_response.json()
    )


def test_operator_can_run_and_persist_builtin_evaluations(client: TestClient) -> None:
    run_response = client.post(
        "/api/evaluations/run",
        headers=OPERATOR_HEADERS,
    )

    assert run_response.status_code == 200
    suite = run_response.json()
    assert suite["total"] == 4
    assert suite["failed"] == 0
    assert suite["passed"] == 4

    list_response = client.get("/api/evaluations")
    assert list_response.status_code == 200
    assert len(list_response.json()) >= suite["total"]


def test_viewer_cannot_create_or_approve_runs(client: TestClient) -> None:
    create_as_viewer = client.post(
        "/api/runs",
        headers=VIEWER_HEADERS,
        json={"goal": "Explain safety.", "profile": "student", "skill_ids": []},
    )
    assert create_as_viewer.status_code == 403

    create_as_operator = client.post(
        "/api/runs",
        headers=OPERATOR_HEADERS,
        json={
            "goal": "Write a note for approval testing.",
            "profile": "student",
            "skill_ids": [],
        },
    )
    assert create_as_operator.status_code == 201
    awaiting_run = create_as_operator.json()
    approval_id = awaiting_run["approvals"][0]["id"]

    approve_as_viewer = client.post(
        f"/api/runs/{awaiting_run['id']}/approvals/{approval_id}",
        headers=VIEWER_HEADERS,
        json={"approved": True},
    )
    assert approve_as_viewer.status_code == 403
