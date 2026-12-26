"""Unit tests for synthetic alert ingestion, normalization, and prompt-injection flagging."""

from pathlib import Path

from app.database import get_connection, init_db
from app.services.audit_service import list_audit_events
from app.services.ingestor import (
    ingest_alert,
    ingest_synthetic_dataset,
    normalize_alert,
    seed_playbooks_from_catalog,
)


def test_normalize_alert_sanitizes_unknown_severity() -> None:
    """Unknown severity should safely default to MEDIUM."""
    normalized = normalize_alert(
        {
            "host": "test-node",
            "rule_name": "Test Rule",
            "severity": "EXTREME_FAKE",
            "description": "Routine check",
        }
    )
    assert normalized["severity"] == "MEDIUM"
    assert normalized["prompt_injection_detected"] == 0


def test_ingest_synthetic_dataset_is_idempotent_and_flags_injection(tmp_path: Path) -> None:
    """Loading synthetic dataset twice should not duplicate alerts and must flag ALT-1008."""
    db_file = tmp_path / "ingest_test.db"
    init_db(db_file)

    with get_connection(db_file) as conn:
        first_run = ingest_synthetic_dataset(conn)
        second_run = ingest_synthetic_dataset(conn)
        seeded_playbooks = seed_playbooks_from_catalog(conn)

        assert first_run["inserted"] == 9
        assert first_run["skipped"] == 0
        assert second_run["inserted"] == 0
        assert second_run["skipped"] == 9
        assert seeded_playbooks == 5

        inj_row = conn.execute(
            "SELECT prompt_injection_detected FROM alerts WHERE id = 'ALT-1008'"
        ).fetchone()
        assert inj_row is not None
        assert inj_row["prompt_injection_detected"] == 1

        injection_audits = list_audit_events(conn, action="PROMPT_INJECTION_DETECTED")
        assert len(injection_audits) == 1
        assert injection_audits[0]["target_id"] == "ALT-1008"


def test_ingest_single_custom_alert_records_audit_event(tmp_path: Path) -> None:
    """Ingesting a single alert should record an ALERT_RECEIVED audit entry."""
    db_file = tmp_path / "single_ingest.db"
    init_db(db_file)

    with get_connection(db_file) as conn:
        alert, created = ingest_alert(
            conn,
            {
                "id": "ALT-TEST-1",
                "host": "app-01",
                "rule_name": "Custom Test Alert",
                "category": "BRUTE_FORCE",
                "severity": "HIGH",
                "description": "Test brute force event",
                "raw_log": "sshd failed password",
            },
        )
        conn.commit()
        assert created is True
        assert alert["id"] == "ALT-TEST-1"

        events = list_audit_events(conn, action="ALERT_RECEIVED")
        assert len(events) == 1
        assert events[0]["target_id"] == "ALT-TEST-1"
