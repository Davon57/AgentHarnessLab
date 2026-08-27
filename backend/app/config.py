"""Small, explicit environment configuration for the demo service."""

from __future__ import annotations

import os
from dataclasses import dataclass


DEFAULT_DATABASE_URL = "sqlite:///./agent_harness_lab.db"
DEFAULT_CORS_ORIGINS = (
    "http://localhost:5079",
    "http://127.0.0.1:5079",
)


@dataclass(frozen=True, slots=True)
class Settings:
    """Runtime settings intentionally kept dependency-free for teaching."""

    database_url: str
    cors_origins: tuple[str, ...]

    @classmethod
    def from_environment(cls) -> "Settings":
        """Read optional environment overrides with conservative defaults."""

        database_url = os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL).strip()
        configured_origins = os.getenv("CORS_ORIGINS", "").strip()
        if configured_origins:
            cors_origins = tuple(
                origin.strip()
                for origin in configured_origins.split(",")
                if origin.strip()
            )
        else:
            cors_origins = DEFAULT_CORS_ORIGINS

        return cls(database_url=database_url, cors_origins=cors_origins)
