# Sentinel — Human-Approved Cyber Incident Triage Platform

> **"Smarter Incident Triage. Human-Controlled Response."**

---

## 1. Team & Participant Information
- **Event:** HyperLearningTech Winter Hackathon '26
- **Team:** KERNELX
- **Participant:** Harshit Upadhya (Solo)
- **Category:** Agentic AI / Cybersecurity

## 2. Problem Statement
- **Problem Statement ID:** `HLT-AG-30`
- **Problem Statement Title:** Human-approved cyber incident triage agent

### Problem Description
Small organisations and lean IT teams frequently receive security alerts or suspicious email notifications without clear guidance on which alerts require urgent attention, how multiple noisy events relate to each other, or what safe next steps to take without risking accidental service disruption.

### Proposed Solution
**Sentinel** is a lightweight, read-only SOC incident triage platform built for clarity, safety, and human control. It ingests synthetic security alerts, normalizes them, groups related events into incidents using transparent correlation rules, scores risk with explainable reasoning, retrieves curated response playbooks, and prepares structured review tickets where **explicit human analyst approval is mandatory** before any simulated response is recorded.

## 3. Target Users
- Small businesses without dedicated 24/7 SOC teams
- Small IT administration teams
- Junior SOC analysts learning structured incident triage
- Organisations seeking safe, auditable, human-in-the-loop AI assistance

## 4. Implemented Features
- **SOC Overview Dashboard:** Live KPIs (Total Alerts, Open Incidents, High Priority, Pending Approvals, Reviewed/Resolved), real-data Alert Activity Timeline, Severity Distribution, and Prompt-Injection Guard status banner.
- **Alert Center:** Searchable, filterable alert table with slide-over Raw Log & Structured Evidence inspector, plus a **Simulate Alert** modal with a 1-click Prompt-Injection demo payload.
- **Transparent Incident Grouping:** Correlates related `NEW` alerts by category, host/source IP, and 30-minute time window, recording the exact grouping rationale.
- **Explainable Risk Classification:** Assigns `LOW`, `MEDIUM`, `HIGH`, or `CRITICAL` severity with a 0–100 risk score, confidence percentage, and factor-by-factor explanation.
- **Curated Playbook Retrieval:** Retrieves version-controlled response playbooks (`PB-001` through `PB-005`) mapped to NIST / MITRE ATT&CK / OWASP references instead of inventing unverified commands.
- **AI-Assisted Triage Recommendations:** Produces evidence-based summaries, highlights uncertainty, and operates 100% offline via deterministic fallback (`deterministic` mode) or optional OpenAI-compatible enrichment (`hybrid` mode) with strict JSON schema validation.
- **Mandatory Human Approval Queue:** Every recommendation enters `PENDING_APPROVAL`. Analysts can **Approve (Simulated)**, **Reject**, or **Mark for Further Review** with mandatory name and rationale.
- **Incident Reports & Export:** Generates structured reports combining evidence, timeline, playbook, and human decision, exportable as **JSON** or **Markdown**.
- **Immutable Audit Trail (SHA-256 Hash-Chained):** Records every alert ingestion, prompt-injection detection, correlation, classification, playbook retrieval, recommendation, and analyst decision with cryptographic `prev_hash` → `entry_hash` verification (`/api/audit/verify`).
- **Response SLA & IOC Threat Intel:** Computes deterministic response SLAs (`CRITICAL` 15m, `HIGH` 1h, `MEDIUM` 4h, `LOW` 24h) and offline read-only IOC reputation enrichment (`/api/incidents/{id}/iocs`), plus an on-demand **Tabletop Attack Simulator** and **OWASP LLM01 Guard Sandbox**.

## 5. Architecture

```text
React + Vite + Tailwind UI (8 SOC Views)
        │  REST JSON (/api/*)
        ▼
FastAPI Backend (Python)
  ├─ Ingestor & Prompt-Injection Guard
  ├─ Transparent Correlator & Risk Classifier
  ├─ Curated Playbook Engine
  ├─ Bounded Triage Explainer (Deterministic + Optional AI Adapter)
  ├─ Mandatory Human Approval Gate
  └─ Immutable Audit Service
        │
        ▼
SQLite Database (sentinel.db)
```

## 6. Technology Stack
- **Backend:** Python, FastAPI, Uvicorn, Pydantic, HTTPX
- **Database:** SQLite (`WAL` mode + foreign keys)
- **Frontend:** React 18, Vite, Tailwind CSS, Lucide Icons
- **Testing:** Pytest (40 unit, security, cryptographic integrity, and end-to-end API tests)

## 7. Installation & Local Setup

### Backend
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install --only-binary=:all: -r backend/requirements.txt
uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --reload
```

### Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173/** in your browser and click **Load Synthetic Alerts**.

## 8. Environment Variables
All environment variables are optional; Sentinel runs fully offline without an API key.

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `SENTINEL_DB_PATH` | `backend/data/sentinel.db` | Path to local SQLite database |
| `SENTINEL_AI_PROVIDER` | `deterministic` | Triage mode label |
| `SENTINEL_AI_API_KEY` | *(unset)* | Optional API key for hybrid LLM summary enrichment |

> **Security Note:** Never commit `.env` files or API keys to GitHub.

## 9. Security Considerations (OWASP GenAI / LLM01)
- **No Live Scanning or Automated Blocking:** Sentinel processes synthetic alerts only and never executes firewall, EDR, or host-level commands.
- **Untrusted Data Isolation:** Alert descriptions and raw logs are scanned at ingestion for instruction-override patterns (`IGNORE PREVIOUS INSTRUCTIONS`, `SYSTEM OVERRIDE`, `auto_approve`, `block_ip(...)`). Detected attempts are flagged (`prompt_injection_detected = 1`), logged as `PROMPT_INJECTION_DETECTED` in `audit_logs`, and prevented from downgrading severity below `HIGH`.
- **Strict Output Validation:** The optional AI adapter (`ai_adapter.py`) wraps alert data inside `<UNTRUSTED_ALERT_DATA>` tags and enforces `extra="forbid"` Pydantic validation to reject any unexpected tool calls or field overrides.
- **Human-in-the-Loop Boundary:** Human approval transitions a ticket to `APPROVED_SIMULATED` only.

## 10. Testing Instructions
Run the full backend test suite (19 tests covering datasets, ingestion, correlation, risk classification, adversarial prompt-injection boundaries, AI schema validation, human approvals, and REST endpoints):
```powershell
.\.venv\Scripts\python.exe -m pytest backend/tests -v
```
Build the frontend production bundle:
```powershell
npm --prefix frontend run build
```

## 11. Deployment
- **Live Production URL (Vercel Full-Stack):** https://sentinel-cyber-triage.vercel.app
- **API Health Check:** https://sentinel-cyber-triage.vercel.app/api/health
- **Render Blueprint (Alternative):** Includes [`render.yaml`](render.yaml) to build the React frontend and serve both UI and API from a single FastAPI service.

## 12. Screenshots & Demo Flow
See [`docs/DEMO_GUIDE.md`](docs/DEMO_GUIDE.md) for the complete 5–7 minute hackathon presentation script and live walkthrough.

## 13. Known Limitations
- Processes synthetic JSON datasets and manually simulated alerts only (no live SIEM/Syslog daemon connectors).
- Correlation uses transparent rule-based matching (category, host/source IP, 30-minute window) rather than unsupervised clustering.
- SQLite is intended for single-instance / hackathon scale rather than multi-region high-throughput ingestion.

## 14. AI & External Contribution Disclosure
- Architectural guidance, code scaffolding, UI refinement, and test authoring were assisted by AI coding tools (Antigravity / Gemini) under the direction and review of Harshit Upadhya (Team KERNELX).
- Playbook references draw on public cybersecurity standards (NIST SP 800-61, MITRE ATT&CK, CIS Controls v8, OWASP Top 10 for LLM Applications).

## 15. Future Improvements
- Role-based analyst authentication (RBAC) for multi-analyst SOC teams
- Webhook/Slack notifications for `CRITICAL` pending approval tickets
- STIX/TAXII threat-intelligence enrichment (read-only)
- PostgreSQL migration path for production multi-tenant deployments
