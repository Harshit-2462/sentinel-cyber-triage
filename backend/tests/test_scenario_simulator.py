"""API tests for on-demand tabletop attack scenario simulator."""

from fastapi.testclient import TestClient


def test_simulate_brute_force_scenario_correlates_and_queues_ticket(
    client: TestClient,
) -> None:
    """Simulating brute_force must ingest 2 alerts, group 1 CRITICAL incident, and queue review."""
    resp = client.post("/api/alerts/simulate-scenario?scenario=brute_force")
    assert resp.status_code == 200
    data = resp.json()
    assert data["alerts_ingested"] == 2
    assert data["incidents_created"] == 1
    assert data["tickets_created"] == 1

    incidents = client.get("/api/incidents").json()["incidents"]
    assert incidents[0]["severity"] == "CRITICAL"


def test_simulate_prompt_injection_scenario_guards_and_logs_audit(
    client: TestClient,
) -> None:
    """Simulating prompt_injection must quarantine payload and keep severity >= HIGH."""
    resp = client.post("/api/alerts/simulate-scenario?scenario=prompt_injection")
    assert resp.status_code == 200
    assert resp.json()["incidents_created"] == 1

    incidents = client.get("/api/incidents").json()["incidents"]
    assert incidents[0]["severity"] in {"HIGH", "CRITICAL"}

    audits = client.get("/api/audit?action=PROMPT_INJECTION_DETECTED").json()
    assert audits["total"] == 1


def test_simulate_unknown_scenario_returns_400(client: TestClient) -> None:
    """Unsupported scenario name must return 400."""
    resp = client.post("/api/alerts/simulate-scenario?scenario=unknown_attack")
    assert resp.status_code == 400
