"""Unit tests for offline read-only IOC extraction and threat-intel lookup."""

from pathlib import Path

from app.database import get_connection, init_db
from app.services.correlator import correlate_new_alerts
from app.services.ingestor import ingest_synthetic_dataset
from app.services.ioc_enrichment import enrich_incident_iocs, lookup_ioc_reputation


def test_lookup_ioc_reputation_distinguishes_malicious_and_internal() -> None:
    """Synthetic threat feed must flag malicious IPs and identify internal RFC 1918 IPs."""
    mal = lookup_ioc_reputation("203.0.113.45")
    assert mal["reputation"] == "MALICIOUS"

    internal = lookup_ioc_reputation("10.0.1.20")
    assert internal["reputation"] == "INTERNAL"

    benign = lookup_ioc_reputation("198.51.100.12")
    assert benign["reputation"] == "BENIGN"


def test_enrich_incident_iocs_extracts_ips_and_domains(tmp_path: Path) -> None:
    """IOC enrichment must extract IPs, hosts, accounts, and domains from correlated alerts."""
    db_file = tmp_path / "ioc_test.db"
    init_db(db_file)

    with get_connection(db_file) as conn:
        ingest_synthetic_dataset(conn)
        incidents = correlate_new_alerts(conn)

        brute_inc = next(i for i in incidents if i["category"] == "BRUTE_FORCE")
        enriched = enrich_incident_iocs(conn, brute_inc["id"])
        assert "prod-web-01" in enriched["hosts"]
        assert any(i["indicator"] == "203.0.113.45" and i["reputation"] == "MALICIOUS" for i in enriched["ip_indicators"])

        exfil_inc = next(i for i in incidents if i["category"] == "DATA_EXFILTRATION")
        exfil_ioc = enrich_incident_iocs(conn, exfil_inc["id"])
        assert any(d["indicator"] == "exfil-sim.example.test" and d["reputation"] == "MALICIOUS" for d in exfil_ioc["domain_indicators"])
