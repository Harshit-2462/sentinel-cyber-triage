"""Unit tests for playbook retrieval, triage explainer, and human approval gate."""

from pathlib import Path

import pytest

from app.database import get_connection, init_db
from app.services.approval_service import (
    create_approval_ticket,
    decide_approval_ticket,
    list_approval_tickets,
)
from app.services.audit_service import list_audit_events
from app.services.correlator import correlate_new_alerts
from app.services.explainer import generate_triage_recommendation
from app.services.ingestor import ingest_synthetic_dataset, seed_playbooks_from_catalog
from app.services.playbook_engine import retrieve_playbook_for_category


def test_playbook_retrieval_and_explainer_guard_against_injection(tmp_path: Path) -> None:
    """Triage explainer must retrieve PB-004 and quarantine ALT-1008 prompt injection."""
    db_file = tmp_path / "triage_test.db"
    init_db(db_file)

    with get_connection(db_file) as conn:
        seed_playbooks_from_catalog(conn)
        ingest_synthetic_dataset(conn)
        incidents = correlate_new_alerts(conn)

        inj_inc = next(i for i in incidents if i["category"] == "PROMPT_INJECTION_SUSPICION")
        playbook = retrieve_playbook_for_category(conn, "PROMPT_INJECTION_SUSPICION")
        assert playbook is not None
        assert playbook["id"] == "PB-004"

        triage = generate_triage_recommendation(conn, inj_inc["id"])
        assert triage["prompt_injection_guarded"] is True
        assert triage["ai_mode"] == "deterministic"
        assert triage["severity"] in {"HIGH", "CRITICAL"}
        assert "untrusted data" in " ".join(triage["evidence_points"]).lower()


def test_human_approval_gate_approve_reject_and_needs_review(tmp_path: Path) -> None:
    """Tickets must start PENDING_APPROVAL and record human decisions in audit_logs."""
    db_file = tmp_path / "approval_test.db"
    init_db(db_file)

    with get_connection(db_file) as conn:
        seed_playbooks_from_catalog(conn)
        ingest_synthetic_dataset(conn)
        incidents = correlate_new_alerts(conn)

        t1 = create_approval_ticket(conn, incidents[0]["id"])
        t2 = create_approval_ticket(conn, incidents[1]["id"])
        t3 = create_approval_ticket(conn, incidents[2]["id"])
        assert t1["status"] == "PENDING_APPROVAL"

        approved = decide_approval_ticket(
            conn,
            ticket_id=t1["id"],
            decision="APPROVE",
            analyst_name="Harshit",
            rationale="Verified maintenance window and authorized simulated closure.",
        )
        assert approved["status"] == "APPROVED_SIMULATED"

        rejected = decide_approval_ticket(
            conn,
            ticket_id=t2["id"],
            decision="REJECT",
            analyst_name="Harshit",
            rationale="False positive after checking VPN MFA logs.",
        )
        assert rejected["status"] == "REJECTED"

        flagged = decide_approval_ticket(
            conn,
            ticket_id=t3["id"],
            decision="NEEDS_REVIEW",
            analyst_name="Harshit",
            rationale="Escalating to Tier-2 for host log inspection.",
        )
        assert flagged["status"] == "NEEDS_FURTHER_REVIEW"

        all_tickets = list_approval_tickets(conn)
        assert len(all_tickets) == 3

        assert len(list_audit_events(conn, action="TICKET_APPROVED")) == 1
        assert len(list_audit_events(conn, action="TICKET_REJECTED")) == 1
        assert len(list_audit_events(conn, action="TICKET_NEEDS_REVIEW")) == 1


def test_approval_requires_rationale(tmp_path: Path) -> None:
    """Analyst decision without rationale must be rejected."""
    db_file = tmp_path / "validation_test.db"
    init_db(db_file)

    with get_connection(db_file) as conn:
        seed_playbooks_from_catalog(conn)
        ingest_synthetic_dataset(conn)
        incidents = correlate_new_alerts(conn)
        ticket = create_approval_ticket(conn, incidents[0]["id"])

        with pytest.raises(ValueError, match="rationale is required"):
            decide_approval_ticket(
                conn,
                ticket_id=ticket["id"],
                decision="APPROVE",
                analyst_name="Harshit",
                rationale="   ",
            )
