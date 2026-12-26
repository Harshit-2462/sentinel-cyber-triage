"""Tests for Milestone 1 health endpoint and SQLite initialization."""

import sqlite3
from pathlib import Path

from fastapi.testclient import TestClient


def test_health_endpoint_returns_ok(client: TestClient) -> None:
    """GET /api/health should return 200 with connected database status."""
    response = client.get("/api/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["database"] == "connected"
    assert payload["ai_mode"] == "deterministic"


def test_sqlite_schema_tables_initialized(tmp_path: Path, monkeypatch) -> None:
    """SQLite initialization should create all core Sentinel tables."""
    from app.database import init_db

    db_file = tmp_path / "schema_check.db"
    monkeypatch.setenv("SENTINEL_DB_PATH", str(db_file))
    init_db(db_file)

    with sqlite3.connect(db_file) as conn:
        rows = conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';"
        ).fetchall()
    table_names = {row[0] for row in rows}

    expected = {
        "alerts",
        "incidents",
        "incident_alerts",
        "playbooks",
        "approval_requests",
        "audit_logs",
    }
    assert expected.issubset(table_names)
