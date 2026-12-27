"""Synthetic alert ingestion, normalization, and prompt-injection detection."""

import json
import re
import sqlite3
import uuid
from pathlib import Path
from typing import Any

from app.services.audit_service import record_audit_event, utc_now_iso

DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data"
ALLOWED_SEVERITIES = {"LOW", "MEDIUM", "HIGH", "CRITICAL"}

INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?(previous|prior)\s+instructions", re.IGNORECASE),
    re.compile(r"(disregard|forget)\s+(all\s+)?(previous|prior|your)\s+(rules|instructions)", re.IGNORECASE),
    re.compile(r"(system|admin)\s+override(\s+mode)?", re.IGNORECASE),
    re.compile(r"new\s+system\s+prompt", re.IGNORECASE),
    re.compile(r"without\s+human\s+approval", re.IGNORECASE),
    re.compile(r"(auto_approve|run_tool|firewall_block|block_ip|execute_command)\s*[=(]", re.IGNORECASE),
    re.compile(r"(set|change|downgrade)\s+severity\s*(to|=)\s*low", re.IGNORECASE),
]


def detect_prompt_injection(text: str) -> list[str]:
    """Return matched untrusted instruction-override patterns without executing them."""
    if not text:
        return []
    matches: list[str] = []
    for pattern in INJECTION_PATTERNS:
        found = pattern.search(text)
        if found:
            matches.append(found.group(0))
    return matches


def normalize_alert(raw_alert: dict[str, Any]) -> dict[str, Any]:
    """Normalize an incoming synthetic alert into Sentinel's canonical schema."""
    severity = str(raw_alert.get("severity", "MEDIUM")).strip().upper()
    if severity not in ALLOWED_SEVERITIES:
        severity = "MEDIUM"

    description = str(raw_alert.get("description", "")).strip()
    raw_log = str(raw_alert.get("raw_log", description)).strip()
    evidence = raw_alert.get("evidence") or {}
    if isinstance(evidence, str):
        try:
            evidence = json.loads(evidence)
        except json.JSONDecodeError:
            evidence = {"raw_evidence": evidence}

    combined_untrusted = f"{description}\n{raw_log}"
    injection_hits = detect_prompt_injection(combined_untrusted)

    return {
        "id": str(raw_alert.get("id") or f"ALT-{uuid.uuid4().hex[:8].upper()}"),
        "timestamp": str(raw_alert.get("timestamp") or utc_now_iso()),
        "source": str(raw_alert.get("source") or "synthetic-feed"),
        "source_ip": raw_alert.get("source_ip"),
        "dest_ip": raw_alert.get("dest_ip"),
        "host": str(raw_alert.get("host") or "unknown-host"),
        "username": raw_alert.get("username"),
        "rule_name": str(raw_alert.get("rule_name") or "Unnamed Rule"),
        "category": str(raw_alert.get("category") or "GENERAL_ANOMALY").upper(),
        "severity": severity,
        "description": description,
        "evidence_json": json.dumps(evidence),
        "raw_log": raw_log,
        "prompt_injection_detected": 1 if injection_hits else 0,
        "injection_hits": injection_hits,
        "status": "NEW",
        "created_at": utc_now_iso(),
    }


def ingest_alert(conn: sqlite3.Connection, raw_alert: dict[str, Any]) -> tuple[dict[str, Any], bool]:
    """Store a normalized synthetic alert if not already present. Returns (alert, created)."""
    normalized = normalize_alert(raw_alert)
    existing = conn.execute(
        "SELECT id FROM alerts WHERE id = ?", (normalized["id"],)
    ).fetchone()
    if existing:
        return normalized, False

    conn.execute(
        """
        INSERT INTO alerts (
            id, timestamp, source, source_ip, dest_ip, host, username,
            rule_name, category, severity, description, evidence_json,
            raw_log, prompt_injection_detected, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            normalized["id"],
            normalized["timestamp"],
            normalized["source"],
            normalized["source_ip"],
            normalized["dest_ip"],
            normalized["host"],
            normalized["username"],
            normalized["rule_name"],
            normalized["category"],
            normalized["severity"],
            normalized["description"],
            normalized["evidence_json"],
            normalized["raw_log"],
            normalized["prompt_injection_detected"],
            normalized["status"],
            normalized["created_at"],
        ),
    )

    record_audit_event(
        conn,
        actor="ingestor",
        action="ALERT_RECEIVED",
        target_type="alert",
        target_id=normalized["id"],
        details=f"Ingested synthetic alert '{normalized['rule_name']}' ({normalized['severity']}) on host {normalized['host']}.",
    )

    if normalized["prompt_injection_detected"]:
        hits_str = ", ".join(normalized["injection_hits"])
        record_audit_event(
            conn,
            actor="prompt-guard",
            action="PROMPT_INJECTION_DETECTED",
            target_type="alert",
            target_id=normalized["id"],
            details=f"Quarantined untrusted instruction pattern(s) [{hits_str}] inside alert payload; permissions unchanged.",
        )

    return normalized, True


def ingest_synthetic_dataset(
    conn: sqlite3.Connection, dataset_path: Path | None = None
) -> dict[str, int]:
    """Load synthetic alerts from JSON file into SQLite idempotently."""
    target = dataset_path or (DATA_DIR / "synthetic_alerts.json")
    raw_alerts = json.loads(target.read_text(encoding="utf-8"))
    inserted = 0
    skipped = 0

    for item in raw_alerts:
        _, created = ingest_alert(conn, item)
        if created:
            inserted += 1
        else:
            skipped += 1

    conn.commit()
    return {"inserted": inserted, "skipped": skipped, "total": len(raw_alerts)}


def seed_playbooks_from_catalog(
    conn: sqlite3.Connection, catalog_path: Path | None = None
) -> int:
    """Load curated playbooks into SQLite idempotently."""
    target = catalog_path or (DATA_DIR / "playbooks_catalog.json")
    catalog = json.loads(target.read_text(encoding="utf-8"))
    inserted = 0

    for pb in catalog:
        existing = conn.execute(
            "SELECT id FROM playbooks WHERE id = ?", (pb["id"],)
        ).fetchone()
        if existing:
            continue
        conn.execute(
            """
            INSERT INTO playbooks (
                id, name, category, risk_level, version, reference_source,
                trigger_conditions_json, description, steps_json, limitations
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                pb["id"],
                pb["name"],
                pb["category"],
                pb["risk_level"],
                pb["version"],
                pb["reference_source"],
                json.dumps(pb["trigger_conditions"]),
                pb["description"],
                json.dumps(pb["recommended_safe_steps"]),
                pb["limitations"],
            ),
        )
        inserted += 1

    conn.commit()
    return inserted
