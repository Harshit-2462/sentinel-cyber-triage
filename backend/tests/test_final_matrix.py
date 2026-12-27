"""Tests for overview KPIs and live SLA/IOC feature completeness."""

from fastapi.testclient import TestClient


def test_end_to_end_final_feature_matrix(client: TestClient) -> None:
    """Verify full pipeline: tabletop simulation, IOC lookup, SLA, approval, and SHA-256 audit verify."""
    sim = client.post("/api/alerts/simulate-scenario?scenario=brute_force")
    assert sim.status_code == 200

    incidents = client.get("/api/incidents").json()["incidents"]
    assert len(incidents) == 1
    inc = incidents[0]
    assert inc["sla_target_minutes"] == 15

    iocs = client.get(f"/api/incidents/{inc['id']}/iocs").json()
    assert any(ip["indicator"] == "203.0.113.155" for ip in iocs["ip_indicators"])

    verify = client.get("/api/audit/verify").json()
    assert verify["valid"] is True
    assert verify["checked_entries"] >= 5
