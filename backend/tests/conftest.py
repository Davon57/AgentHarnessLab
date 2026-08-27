"""Reusable isolated FastAPI client for network-free API tests."""

from __future__ import annotations

from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient

from app.main import create_app


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    """Use one StaticPool-backed in-memory SQLite database per test."""

    application = create_app(database_url="sqlite://")
    with TestClient(application) as test_client:
        yield test_client
