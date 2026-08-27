"""Deliberately simple header-based roles for the local teaching demo."""

from __future__ import annotations

from enum import Enum
from typing import Annotated

from fastapi import Depends, Header, HTTPException, status


class DemoRole(str, Enum):
    """Roles intentionally model authorization, not real authentication."""

    VIEWER = "viewer"
    OPERATOR = "operator"
    ADMIN = "admin"


def get_demo_role(
    x_demo_role: Annotated[str | None, Header(alias="X-Demo-Role")] = None,
) -> DemoRole:
    """Parse the role header, defaulting safely to the read-only role."""

    raw_role = (x_demo_role or DemoRole.VIEWER.value).strip().lower()
    try:
        return DemoRole(raw_role)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Unknown X-Demo-Role. Use viewer, operator, or admin.",
        ) from exc


def require_operator(
    role: Annotated[DemoRole, Depends(get_demo_role)],
) -> DemoRole:
    """Allow mutation only for operator or admin demo roles."""

    if role not in {DemoRole.OPERATOR, DemoRole.ADMIN}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This operation requires X-Demo-Role: operator or admin.",
        )
    return role
