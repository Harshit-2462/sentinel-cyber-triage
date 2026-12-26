"""Playbook catalog endpoints."""

from fastapi import APIRouter

from app.database import get_connection
from app.services.playbook_engine import list_playbooks

router = APIRouter(prefix="/api/playbooks", tags=["Playbooks"])


@router.get("")
def get_playbooks() -> dict:
    """Return all curated, version-controlled SOC playbooks."""
    with get_connection() as conn:
        items = list_playbooks(conn)
    return {"playbooks": items, "total": len(items)}
