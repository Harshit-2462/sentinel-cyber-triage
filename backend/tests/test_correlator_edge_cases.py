"""Edge-case unit tests for Sentinel alert correlation time-window and category boundaries."""

from pathlib import Path

from app.database import get_connection, init_db
from app.services.correlator import correlate_new_alerts
from app.services.ingestor import ingest_alert


def test_correlator_separates_alerts_outside_30_minute_window(tmp_path: Path) -> None:
    """Alerts on the same host/category more than 30 minutes apart must form separate incidents."""
    db_file = tmp_path / "window_test.db"
    init_db(db_file)

    with get_connection(db_file) as conn:
        ingest_alert(
            conn,
            {
                "id": "ALT-WIN-1",
                "timestamp": "2026-12-27T01:00:00Z",
                "host": "web-01",
                "source_ip": "203.0.113.10",
                "rule_name": "Failed SSH",
                "category": "BRUTE_FORCE",
                "severity": "MEDIUM",
                "raw_log": "failed ssh 1",
            },
        )
        ingest_alert(
            conn,
            {
                "id": "ALT-WIN-2",
                "timestamp": "2026-12-27T02:00:00Z",
                "host": "web-01",
                "source_ip": "203.0.113.10",
                "rule_name": "Failed SSH",
                "category": "BRUTE_FORCE",
                "severity": "MEDIUM",
                "raw_log": "failed ssh 2",
            },
        )
        conn.commit()

        incidents = correlate_new_alerts(conn)
        assert len(incidents) == 2
        assert all(inc["alert_count"] == 1 for inc in incidents)


def test_correlator_separates_different_categories_on_same_host(tmp_path: Path) -> None:
    """Alerts with different categories on the same host must not be merged."""
    db_file = tmp_path / "cat_test.db"
    init_db(db_file)

    with get_connection(db_file) as conn:
        ingest_alert(
            conn,
            {
                "id": "ALT-CAT-1",
                "timestamp": "2026-12-27T01:00:00Z",
                "host": "app-01",
                "rule_name": "SSH Brute Force",
                "category": "BRUTE_FORCE",
                "severity": "HIGH",
                "raw_log": "ssh fail",
            },
        )
        ingest_alert(
            conn,
            {
                "id": "ALT-CAT-2",
                "timestamp": "2026-12-27T01:02:00Z",
                "host": "app-01",
                "rule_name": "DNS Exfiltration",
                "category": "DATA_EXFILTRATION",
                "severity": "HIGH",
                "raw_log": "dns txt",
            },
        )
        conn.commit()

        incidents = correlate_new_alerts(conn)
        assert len(incidents) == 2
        assert {inc["category"] for inc in incidents} == {"BRUTE_FORCE", "DATA_EXFILTRATION"}
