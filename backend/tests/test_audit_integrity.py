"""Tests for SHA-256 tamper-evident audit hash chain and integrity verification."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.database import get_connection, init_db
from app.services.audit_service import record_audit_event, verify_audit_chain


def test_audit_hash_chain_detects_tampering(tmp_path: Path) -> None:
    """Modifying an audit row in SQLite must cause verify_audit_chain to fail."""
    db_file = tmp_path / "hash_chain.db"
    init_db(db_file)

    with get_connection(db_file) as conn:
        record_audit_event(
            conn,
            actor="ingestor",
            action="ALERT_RECEIVED",
            target_type="alert",
            target_id="ALT-1",
            details="First event",
        )
        record_audit_event(
            conn,
            actor="Harshit",
            action="TICKET_APPROVED",
            target_type="approval_request",
            target_id="TKT-1",
            details="Approved simulated action",
        )
        conn.commit()

        assert verify_audit_chain(conn)["valid"] is True

        # Tamper with first entry details directly in SQLite
        conn.execute("UPDATE audit_logs SET details = 'Tampered event' WHERE id = 1")
        conn.commit()

        result = verify_audit_chain(conn)
        assert result["valid"] is False
        assert result["broken_at_id"] == 1


def test_audit_verify_endpoint_returns_valid_chain(client: TestClient) -> None:
    """GET /api/audit/verify must report valid=True after synthetic ingestion."""
    client.post("/api/alerts/load-synthetic")
    resp = client.get("/api/audit/verify")
    assert resp.status_code == 200
    data = resp.json()
    assert data["valid"] is True
    assert data["checked_entries"] >= 10
