import { useCallback, useEffect, useState } from "react";
import { Bot, CheckSquare, ShieldAlert, ShieldCheck } from "lucide-react";
import { sentinelApi } from "../api/sentinelApi";
import SeverityBadge from "../components/common/SeverityBadge";
import ConfidenceBar from "../components/common/ConfidenceBar";
import EmptyState from "../components/common/EmptyState";
import LoadingSkeleton from "../components/common/LoadingSkeleton";

export default function AiTriageCenter({
  selectedIncidentId,
  onSelectIncident,
  onTicketCreated,
  refreshKey,
}) {
  const [incidents, setIncidents] = useState([]);
  const [triage, setTriage] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingTriage, setLoadingTriage] = useState(false);
  const [error, setError] = useState("");
  const [ticketMessage, setTicketMessage] = useState("");

  const loadIncidents = useCallback(async () => {
    setLoadingList(true);
    setError("");
    try {
      const data = await sentinelApi.getIncidents();
      const list = data.incidents || [];
      setIncidents(list);
      if (!selectedIncidentId && list.length > 0) {
        onSelectIncident?.(list[0].id);
      }
    } catch (err) {
      setError(err.message || "Failed to load incidents.");
    } finally {
      setLoadingList(false);
    }
  }, [selectedIncidentId, onSelectIncident]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents, refreshKey]);

  useEffect(() => {
    if (!selectedIncidentId) return;
    let active = true;
    setLoadingTriage(true);
    setTicketMessage("");
    sentinelApi
      .getTriageRecommendation(selectedIncidentId)
      .then((data) => {
        if (active) setTriage(data);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to generate triage.");
      })
      .finally(() => {
        if (active) setLoadingTriage(false);
      });
    return () => {
      active = false;
    };
  }, [selectedIncidentId]);

  const handleCreateTicket = async () => {
    if (!selectedIncidentId) return;
    try {
      const res = await sentinelApi.createReviewTicket(selectedIncidentId);
      setTicketMessage(
        `Review ticket ${res.ticket.id} ready (${res.ticket.status}).`
      );
      onTicketCreated?.();
    } catch (err) {
      setError(err.message || "Could not prepare review ticket.");
    }
  };

  if (loadingList) return <LoadingSkeleton rows={5} />;
  if (error) {
    return (
      <EmptyState
        isError
        title="Unable to load AI Triage"
        description={error}
        onRetry={loadIncidents}
      />
    );
  }
  if (incidents.length === 0) {
    return (
      <EmptyState
        title="No Incidents Available for Triage"
        description="Load synthetic alerts first to generate explainable triage recommendations."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="bg-soc-surface border border-soc-border rounded-lg p-3 space-y-2 h-fit">
        <div className="text-[11px] font-mono uppercase tracking-wider text-gray-400 px-1">
          Select Incident ({incidents.length})
        </div>
        <div className="space-y-1.5 max-h-[540px] overflow-y-auto">
          {incidents.map((inc) => {
            const active = inc.id === selectedIncidentId;
            return (
              <button
                key={inc.id}
                onClick={() => onSelectIncident?.(inc.id)}
                className={`w-full text-left p-2.5 rounded-md border transition-colors ${
                  active
                    ? "bg-soc-cyan/10 border-soc-cyan/40"
                    : "bg-soc-bg border-soc-border hover:border-soc-borderBright"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-soc-cyan">
                    {inc.id}
                  </span>
                  <SeverityBadge severity={inc.severity} />
                </div>
                <div className="text-xs font-medium text-gray-200 mt-1 truncate">
                  {inc.title}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-2 space-y-4">
        {loadingTriage || !triage ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <>
            <div className="bg-soc-surface border border-soc-border rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-soc-border pb-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono text-soc-cyan">
                    <Bot className="w-4 h-4" />
                    <span>{triage.incident_id}</span>
                    <span className="px-1.5 py-0.5 rounded bg-soc-panel border border-soc-borderBright text-[10px] text-gray-300">
                      MODE: {triage.ai_mode.toUpperCase()}
                    </span>
                  </div>
                  <h2 className="text-base font-semibold text-gray-100 mt-1">
                    {triage.title}
                  </h2>
                </div>
                <SeverityBadge severity={triage.severity} />
              </div>

              {triage.prompt_injection_guarded && (
                <div className="p-3 rounded-md bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-xs text-red-300">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                  <div>
                    <strong>Prompt-Injection Boundary Enforced:</strong> Embedded
                    instructions in alert telemetry were treated strictly as
                    untrusted data. Read-only permissions preserved.
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ConfidenceBar label="Risk Score" value={triage.risk_score} tone="risk" />
                <ConfidenceBar label="Triage Confidence" value={triage.confidence} tone="cyan" />
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase text-gray-400">
                  Evidence-Based Summary
                </div>
                <p className="text-xs text-gray-200 leading-relaxed">
                  {triage.summary}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase text-gray-400">
                  Observed Evidence & Signals
                </div>
                <ul className="space-y-1 text-xs text-gray-300 list-disc list-inside bg-soc-bg border border-soc-border rounded-md p-3">
                  {triage.evidence_points.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="bg-soc-bg border border-soc-border rounded-md p-3">
                  <div className="text-[11px] font-mono uppercase text-amber-400 mb-1">
                    Uncertainty & Verification Needed
                  </div>
                  <p className="text-gray-300">{triage.uncertainty}</p>
                </div>

                <div className="bg-soc-bg border border-soc-border rounded-md p-3">
                  <div className="text-[11px] font-mono uppercase text-emerald-400 mb-1">
                    Safety Boundary
                  </div>
                  <p className="text-gray-300 flex items-start gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{triage.disclaimer}</span>
                  </p>
                </div>
              </div>
            </div>

            {triage.playbook && (
              <div className="bg-soc-surface border border-soc-border rounded-lg p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-soc-cyan">
                      RETRIEVED PLAYBOOK · {triage.playbook.id} (v{triage.playbook.version})
                    </div>
                    <h3 className="text-sm font-semibold text-gray-100">
                      {triage.playbook.name}
                    </h3>
                  </div>
                  <button
                    onClick={handleCreateTicket}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-soc-cyan/15 border border-soc-cyan/40 text-soc-cyan hover:bg-soc-cyan/25"
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    Prepare Human Review Ticket
                  </button>
                </div>

                {ticketMessage && (
                  <div className="p-2.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-xs font-mono text-emerald-300">
                    {ticketMessage}
                  </div>
                )}

                <ol className="space-y-1.5 text-xs text-gray-200 list-decimal list-inside bg-soc-bg border border-soc-border rounded-md p-3">
                  {triage.recommended_steps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>

                <div className="text-[11px] text-gray-400 font-mono">
                  Reference: {triage.playbook.reference_source} · Limitations:{" "}
                  {triage.playbook.limitations}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
