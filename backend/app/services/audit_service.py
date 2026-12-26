"""Immutable audit trail service for Sentinel."""

import sqlite3
from datetime import datetime, timezone
from typing import Any


def utc_now_iso() -> str:
    """Return current UTC timestamp in ISO-8601 format."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def record_audit_event(
    conn: sqlite3.Connection,
    *,
    actor: str,
    action: str,
    target_type: str,
    target_id: str,
    details: str,
    timestamp: str | None = None,
) -> int:
    """Append an immutable audit log entry inside the active transaction."""
    ts = timestamp or utc_now_iso()
    cursor = conn.execute(
        """
        INSERT INTO audit_logs (timestamp, actor, action, target_type, target_id, details)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (ts, actor, action, target_type, target_id, details),
    )
    return int(cursor.lastrowid)


def list_audit_events(
    conn: sqlite3.Connection,
    *,
    action: str | None = None,
    limit: int = 200,
) -> list[dict[str, Any]]:
    """Return recent audit log records ordered newest first."""
    if action:
        rows = conn.execute(
            """
            SELECT id, timestamp, actor, action, target_type, target_id, details
            FROM audit_logs
            WHERE action = ?
            ORDER BY id DESC
            LIMIT ?
            """,
            (action, limit),
        ).fetchall()
    else:
        rows = conn.execute(
            """
            SELECT id, timestamp, actor, action, target_type, target_id, details
            FROM audit_logs
            ORDER BY id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    return [dict(row) for row in rows]
