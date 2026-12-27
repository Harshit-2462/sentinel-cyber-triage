"""Offline read-only IOC extraction and synthetic threat-intel reputation lookup."""

import ipaddress
import json
import re
import sqlite3
from typing import Any

DOMAIN_REGEX = re.compile(r"\b([a-z0-9-]+(?:\.[a-z0-9-]+)+)\b", re.IGNORECASE)

SYNTHETIC_THREAT_FEED: dict[str, dict[str, str]] = {
    "203.0.113.45": {
        "reputation": "MALICIOUS",
        "source": "Synthetic-TI-Feed",
        "note": "Known external SSH brute-force scanner (RFC 5737 demo IP).",
    },
    "192.0.2.77": {
        "reputation": "SUSPICIOUS",
        "source": "Synthetic-TI-Feed",
        "note": "Unverified external phishing relay (RFC 5737 demo IP).",
    },
    "192.0.2.99": {
        "reputation": "MALICIOUS",
        "source": "Synthetic-TI-Feed",
        "note": "Simulated C2 callback destination (RFC 5737 demo IP).",
    },
    "198.51.100.200": {
        "reputation": "SUSPICIOUS",
        "source": "Synthetic-TI-Feed",
        "note": "External source associated with untrusted payload injection test.",
    },
    "198.51.100.12": {
        "reputation": "BENIGN",
        "source": "Corporate-Allowlist",
        "note": "Registered corporate VPN egress IP.",
    },
    "exfil-sim.example.test": {
        "reputation": "MALICIOUS",
        "source": "Synthetic-DNS-TI",
        "note": "Simulated DNS tunneling sinkhole domain.",
    },
}


def _classify_ip_scope(ip_str: str) -> str:
    try:
        ip_obj = ipaddress.ip_address(ip_str)
        return "INTERNAL" if ip_obj.is_private else "EXTERNAL"
    except ValueError:
        return "UNKNOWN"


def lookup_ioc_reputation(indicator: str) -> dict[str, str]:
    """Return read-only synthetic reputation metadata for an IP or domain."""
    key = indicator.strip().lower()
    if key in SYNTHETIC_THREAT_FEED:
        return dict(SYNTHETIC_THREAT_FEED[key])
    if _classify_ip_scope(key) == "INTERNAL":
        return {
            "reputation": "INTERNAL",
            "source": "Asset-Inventory",
            "note": "Private RFC 1918 internal network address.",
        }
    return {
        "reputation": "UNKNOWN",
        "source": "Local-Baseline",
        "note": "No prior threat-intel match in synthetic feed.",
    }


def enrich_incident_iocs(conn: sqlite3.Connection, incident_id: str) -> dict[str, Any]:
    """Extract and enrich all IPs, domains, hosts, and accounts for an incident."""
    inc = conn.execute("SELECT id, title FROM incidents WHERE id = ?", (incident_id,)).fetchone()
    if not inc:
        raise ValueError(f"Incident '{incident_id}' not found.")

    rows = conn.execute(
        """
        SELECT a.source_ip, a.dest_ip, a.host, a.username, a.evidence_json, a.raw_log
        FROM alerts a
        JOIN incident_alerts ia ON ia.alert_id = a.id
        WHERE ia.incident_id = ?
        """,
        (incident_id,),
    ).fetchall()

    ips: set[str] = set()
    domains: set[str] = set()
    hosts: set[str] = set()
    users: set[str] = set()

    for row in rows:
        if row["source_ip"]:
            ips.add(row["source_ip"])
        if row["dest_ip"]:
            ips.add(row["dest_ip"])
        if row["host"]:
            hosts.add(row["host"])
        if row["username"]:
            users.add(row["username"])

        evidence = json.loads(row["evidence_json"] or "{}")
        if isinstance(evidence, dict) and evidence.get("domain"):
            domains.add(str(evidence["domain"]).lower())

        for match in DOMAIN_REGEX.findall(row["raw_log"] or ""):
            if match.endswith(".test") or match.endswith(".local"):
                domains.add(match.lower())

    enriched_ips = [
        {"indicator": ip, "scope": _classify_ip_scope(ip), **lookup_ioc_reputation(ip)}
        for ip in sorted(ips)
    ]
    enriched_domains = [
        {"indicator": dom, "scope": "EXTERNAL", **lookup_ioc_reputation(dom)}
        for dom in sorted(domains)
    ]

    return {
        "incident_id": incident_id,
        "hosts": sorted(hosts),
        "accounts": sorted(users),
        "ip_indicators": enriched_ips,
        "domain_indicators": enriched_domains,
        "mode": "read_only_synthetic_ti",
    }
