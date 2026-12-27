"""End-to-end verification script for HLT-AG-30 Sentinel demo requirements."""

import sys
import tempfile
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient  # noqa: E402
from app.database import init_db  # noqa: E402
from app.main import app  # noqa: E402
import os  # noqa: E402


def main() -> int:
    with tempfile.TemporaryDirectory() as tmp:
        db_path = Path(tmp) / "demo_verify.db"
        os.environ["SENTINEL_DB_PATH"] = str(db_path)
        init_db(db_path)

        with TestClient(app) as client:
            health = client.get("/api/health").json()
            assert health["status"] == "ok", "Health check failed"

            load = client.post("/api/alerts/load-synthetic").json()
            assert load["ingestion"]["inserted"] == 9, "Expected 9 synthetic alerts"
            assert load["incidents_created"] == 6, "Expected 6 correlated incidents"

            incidents = client.get("/api/incidents").json()["incidents"]
            benign = [i for i in incidents if i["category"] == "BENIGN_ACTIVITY"]
            inj = [i for i in incidents if i["category"] == "PROMPT_INJECTION_SUSPICION"]
            brute = [i for i in incidents if i["category"] == "BRUTE_FORCE"]

            assert benign and benign[0]["severity"] == "LOW", "Benign must stay LOW"
            assert brute and brute[0]["severity"] == "CRITICAL", "Brute force must be CRITICAL"
            assert inj and inj[0]["severity"] in {"HIGH", "CRITICAL"}, "Injection must not downgrade"

            triage = client.get(f"/api/triage/{inj[0]['id']}").json()
            assert triage["prompt_injection_guarded"] is True, "Injection guard flag missing"

            tickets = client.get("/api/approvals?status=PENDING_APPROVAL").json()["tickets"]
            assert len(tickets) == 6, "All incidents must require human approval"

            decision = client.post(
                f"/api/approvals/{tickets[0]['id']}/decide",
                json={
                    "decision": "APPROVE",
                    "analyst_name": "Harshit Upadhya",
                    "rationale": "Demo verification approval.",
                },
            ).json()["ticket"]
            assert decision["status"] == "APPROVED_SIMULATED"

            report = client.get(f"/api/incidents/{tickets[0]['incident_id']}/report").json()
            assert report["human_decision"]["approval_status"] == "APPROVED_SIMULATED"

    print("ALL HLT-AG-30 DEMO CHECKS PASSED (Benign, Suspicious, Prompt-Injection, Approval, Report).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
