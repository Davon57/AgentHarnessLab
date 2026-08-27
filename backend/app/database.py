"""SQLAlchemy 2 database wiring with a SQLite-first default."""

from __future__ import annotations

from collections.abc import Generator, Iterator
from contextlib import contextmanager
from typing import Any

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.models import Base


class Database:
    """Own one engine and produce short-lived request sessions."""

    def __init__(self, database_url: str) -> None:
        engine_options: dict[str, Any] = {}

        # SQLite needs this for TestClient's worker thread. StaticPool keeps an
        # in-memory database alive across the sessions used by one application.
        if database_url.startswith("sqlite"):
            engine_options["connect_args"] = {"check_same_thread": False}
            if database_url in {"sqlite://", "sqlite:///:memory:"}:
                engine_options["poolclass"] = StaticPool

        self.engine: Engine = create_engine(database_url, **engine_options)
        self.session_factory = sessionmaker(
            bind=self.engine,
            autoflush=False,
            expire_on_commit=False,
        )

    def create_all(self) -> None:
        """Create the teaching schema without requiring a migration service."""

        Base.metadata.create_all(self.engine)

    @contextmanager
    def session(self) -> Iterator[Session]:
        """Provide an atomic session for startup work or a web request."""

        session = self.session_factory()
        try:
            yield session
            session.commit()
        except Exception:
            session.rollback()
            raise
        finally:
            session.close()

    def request_session(self) -> Generator[Session, None, None]:
        """FastAPI dependency adapter around :meth:`session`."""

        with self.session() as session:
            yield session

    def ping(self) -> None:
        """Raise SQLAlchemy errors when the configured database is unavailable."""

        with self.engine.connect() as connection:
            connection.execute(text("SELECT 1"))

    def dispose(self) -> None:
        """Release database resources during application shutdown."""

        self.engine.dispose()
