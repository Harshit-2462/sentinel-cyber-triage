"""API tests for incident IOC enrichment endpoint."""

from fastapi.testclient import TestClient


def test_get_incident_iocs_endpoint_returns_enriched_indicators(client: TestClient) -> None:
    """GET /api/incidents/{id}/iocs must return extracted IPs, hosts, and 404 for unknown."""
    assert client.get("/api/incidents/INC-MISSING/iocs").status_code == 404

    client.post("/api/alerts/load-synthetic")
    incidents = client.get("/api/incidents").json()["incidents"]
    brute = next(i for i in incidents if i["category"] == "BRUTE_FORCE")

    resp = client.get(f"/api/incidents/{brute['id']}/iocs")
    assert resp.status_code == 200
    payload = resp.json()
    assert payload["mode"] == "read_only_synthetic_ti"
    assert "prod-web-01" in payload["hosts"]
    assert any(ip["indicator"] == "203.0.113.45" for ip in payload["ip_indicators"])
