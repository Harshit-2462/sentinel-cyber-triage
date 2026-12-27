"""Immutable, tamper-evident SHA-256 hash-chained audit trail service for Sentinel."""

import hashlib
import sqlite3
from datetime import datetime, timezone
from typing import Any


def utc_now_iso() -> str:
    """Return current UTC timestamp in ISO-8601 format."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def compute_entry_hash(
    *,
    prev_hash: str,
    timestamp: str,
    actor: str,
    action: str,
    target_type: str,
    target_id: str,
    details: str,
) -> str:
    """Compute a deterministic SHA-256 digest linking this audit entry to the previous hash."""
    payload = f"{prev_hash}|{timestamp}|{actor}|{action}|{target_type}|{target_id}|{details}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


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
    """Append a SHA-256 hash-chained audit log entry inside the active transaction."""
    ts = timestamp or utc_now_iso()
    last_row = conn.execute(
        "SELECT entry_hash FROM audit_logs ORDER BY id DESC LIMIT 1"
    ).fetchone()
    prev_hash = last_row["entry_hash"] if (last_row and last_row["entry_hash"]) else "GENESIS"
    entry_hash = compute_entry_hash(
        prev_hash=prev_hash,
        timestamp=ts,
        actor=actor,
        action=action,
        target_type=target_type,
        target_id=target_id,
        details=details,
    )
    cursor = conn.execute(
        """
        INSERT INTO audit_logs (
            timestamp, actor, action, target_type, target_id, details, prev_hash, entry_hash
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (ts, actor, action, target_type, target_id, details, prev_hash, entry_hash),
    )
    return int(cursor.lastrowid)


def verify_audit_chain(conn: sqlite3.Connection) -> dict[str, Any]:
    """Verify SHA-256 hash-chain integrity across all audit_logs entries."""
    rows = conn.execute(
        """
        SELECT id, timestamp, actor, action, target_type, target_id, details, prev_hash, entry_hash
        FROM audit_logs
        ORDER BY id ASC
        """
    ).fetchall()

    expected_prev = "GENESIS"
    for row in rows:
        if not row["entry_hash"]:
            continue
        if row["prev_hash"] != expected_prev:
            return {
                "valid": False,
                "checked_entries": len(rows),
                "broken_at_id": row["id"],
                "reason": "Previous hash mismatch detected.",
            }
        recomputed = compute_entry_hash(
            prev_hash=row["prev_hash"],
            timestamp=row["timestamp"],
            actor=row["actor"],
            action=row["action"],
            target_type=row["target_type"],
            target_id=row["target_id"],
            details=row["details"],
        )
        if row["entry_hash"] != recomputed:
            return {
                "valid": False,
                "checked_entries": len(rows),
                "broken_at_id": row["id"],
                "reason": "Entry SHA-256 digest mismatch (tampering detected).",
            }
        expected_prev = row["entry_hash"]

    return {
        "valid": True,
        "checked_entries": len(rows),
        "latest_hash": expected_prev,
    }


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
            SELECT id, timestamp, actor, action, target_type, target_id, details, prev_hash, entry_hash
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
            SELECT id, timestamp, actor, action, target_type, target_id, details, prev_hash, entry_hash
            FROM audit_logs
            ORDER BY id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    return [dict(row) for row in rows]
