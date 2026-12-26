"""Unit tests for transparent alert correlation and explainable risk classification."""

from pathlib import Path

from app.database import get_connection, init_db
from app.services.audit_service import list_audit_events
from app.services.correlator import correlate_new_alerts
from app.services.ingestor import ingest_synthetic_dataset


def test_correlator_groups_synthetic_dataset_and_preserves_injection_severity(tmp_path: Path) -> None:
    """Synthetic dataset should correlate into expected incidents with explainable risk."""
    db_file = tmp_path / "correlate_test.db"
    init_db(db_file)

    with get_connection(db_file) as conn:
        ingest_synthetic_dataset(conn)
        incidents = correlate_new_alerts(conn)

        # Expected 6 incidents:
        # 2 benign (different hosts), 1 brute force (3 alerts), 1 phishing (2 alerts),
        # 1 prompt injection (1 alert), 1 data exfil (1 alert)
        assert len(incidents) == 6

        by_cat = {inc["category"]: inc for inc in incidents}
        assert by_cat["BRUTE_FORCE"]["alert_count"] == 3
        assert by_cat["BRUTE_FORCE"]["severity"] == "CRITICAL"
        assert "Grouped 3 BRUTE_FORCE alerts" in by_cat["BRUTE_FORCE"]["explanation"]

        assert by_cat["PHISHING_EXECUTION"]["alert_count"] == 2
        assert by_cat["PHISHING_EXECUTION"]["severity"] == "CRITICAL"

        # Prompt-injection alert must NOT be downgraded to LOW
        inj_inc = by_cat["PROMPT_INJECTION_SUSPICION"]
        assert inj_inc["severity"] in {"HIGH", "CRITICAL"}
        assert "prompt-injection" in inj_inc["explanation"].lower()

        # Benign incidents stay LOW
        benign_incidents = [i for i in incidents if i["category"] == "BENIGN_ACTIVITY"]
        assert all(i["severity"] == "LOW" for i in benign_incidents)

        # Re-running correlator should produce 0 new incidents
        second_run = correlate_new_alerts(conn)
        assert second_run == []

        # Audit logs recorded INCIDENT_CREATED and RISK_CLASSIFIED
        created_logs = list_audit_events(conn, action="INCIDENT_CREATED")
        classified_logs = list_audit_events(conn, action="RISK_CLASSIFIED")
        assert len(created_logs) == 6
        assert len(classified_logs) == 6
