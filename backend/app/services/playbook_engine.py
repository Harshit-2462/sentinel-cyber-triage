"""Trusted playbook retrieval service (no invented security instructions)."""

import json
import sqlite3
from typing import Any

from app.services.ingestor import seed_playbooks_from_catalog


def _parse_playbook_row(row: sqlite3.Row) -> dict[str, Any]:
    data = dict(row)
    data["trigger_conditions"] = json.loads(data.pop("trigger_conditions_json", "[]"))
    data["recommended_safe_steps"] = json.loads(data.pop("steps_json", "[]"))
    return data


def list_playbooks(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """Return all curated playbooks, seeding from catalog if table is empty."""
    rows = conn.execute("SELECT * FROM playbooks ORDER BY id ASC").fetchall()
    if not rows:
        seed_playbooks_from_catalog(conn)
        rows = conn.execute("SELECT * FROM playbooks ORDER BY id ASC").fetchall()
    return [_parse_playbook_row(row) for row in rows]


def retrieve_playbook_for_category(
    conn: sqlite3.Connection, category: str
) -> dict[str, Any] | None:
    """Retrieve the matching curated playbook for an incident category."""
    row = conn.execute(
        "SELECT * FROM playbooks WHERE category = ? LIMIT 1",
        (category.upper(),),
    ).fetchone()
    if not row:
        seed_playbooks_from_catalog(conn)
        row = conn.execute(
            "SELECT * FROM playbooks WHERE category = ? LIMIT 1",
            (category.upper(),),
        ).fetchone()
    if not row:
        row = conn.execute("SELECT * FROM playbooks WHERE id = 'PB-004' LIMIT 1").fetchone()
    return _parse_playbook_row(row) if row else None
