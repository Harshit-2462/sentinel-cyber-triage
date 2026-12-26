import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Bot, CheckSquare, ShieldAlert } from "lucide-react";
import { sentinelApi } from "../api/sentinelApi";
import SeverityBadge from "../components/common/SeverityBadge";
import StatusBadge from "../components/common/StatusBadge";
import EmptyState from "../components/common/EmptyState";
import LoadingSkeleton from "../components/common/LoadingSkeleton";

export default function IncidentInvestigation({
  incidentId,
  onBack,
  onOpenTriage,
  onOpenApprovals,
}) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDetail = useCallback(async () => {
    if (!incidentId) return;
    setLoading(true);
    setError("");
    try {
      const data = await sentinelApi.getIncidentDetail(incidentId);
      setDetail(data);
    } catch (err) {
      setError(err.message || "Failed to load incident details.");
    } finally {
      setLoading(false);
    }
  }, [incidentId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error) {
    return (
      <EmptyState
        isError
        title="Unable to load incident"
        description={error}
        onRetry={loadDetail}
      />
    );
  }
  if (!detail?.incident) return null;

  const { incident, alerts, approval_ticket } = detail;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-mono text-gray-300 hover:text-soc-cyan transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Incidents
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onOpenTriage?.(incident.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-soc-panel border border-soc-borderBright text-gray-200 hover:border-soc-cyan/50 hover:text-soc-cyan"
          >
            <Bot className="w-3.5 h-3.5" />
            Open AI Triage
          </button>
          <button
            onClick={() => onOpenApprovals?.()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-soc-cyan/15 border border-soc-cyan/40 text-soc-cyan hover:bg-soc-cyan/25"
          >
            <CheckSquare className="w-3.5 h-3.5" />
            Review Queue
          </button>
        </div>
      </div>

      <div className="bg-soc-surface border border-soc-border rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-mono text-soc-cyan">{incident.id}</p>
            <h2 className="text-base font-semibold text-gray-100 mt-0.5">
              {incident.title}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <SeverityBadge severity={incident.severity} />
            <StatusBadge status={incident.status} />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-soc-border text-xs">
          <div>
            <div className="text-[11px] font-mono text-gray-500">CATEGORY</div>
            <div className="font-mono text-gray-200 mt-0.5">{incident.category}</div>
          </div>
          <div>
            <div className="text-[11px] font-mono text-gray-500">RISK SCORE</div>
            <div className="font-mono text-gray-200 tabular-nums mt-0.5">
              {incident.risk_score} / 100
            </div>
          </div>
          <div>
            <div className="text-[11px] font-mono text-gray-500">CONFIDENCE</div>
            <div className="font-mono text-gray-200 tabular-nums mt-0.5">
              {incident.confidence}%
            </div>
          </div>
          <div>
            <div className="text-[11px] font-mono text-gray-500">TICKET STATUS</div>
            <div className="mt-0.5">
              {approval_ticket ? (
                <StatusBadge status={approval_ticket.status} />
              ) : (
                <span className="font-mono text-gray-500">NOT QUEUED</span>
              )}
            </div>
          </div>
        </div>

        <div className="bg-soc-bg border border-soc-border rounded-md p-3 text-xs text-gray-300">
          <span className="font-mono text-[11px] text-soc-cyan uppercase block mb-1">
            Correlation & Risk Classification Rationale
          </span>
          {incident.explanation}
        </div>
      </div>

      <div className="bg-soc-surface border border-soc-border rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-mono uppercase tracking-wider text-gray-300">
            Correlated Alert Timeline ({alerts.length})
          </h3>
          <span className="text-[11px] font-mono text-gray-500">
            Chronological order
          </span>
        </div>

        <div className="space-y-3 border-l-2 border-soc-borderBright pl-4 ml-2">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className="bg-soc-bg border border-soc-border rounded-md p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-soc-cyan">
                    {alert.id}
                  </span>
                  <span className="text-xs font-semibold text-gray-100">
                    {alert.rule_name}
                  </span>
                  {alert.prompt_injection_detected && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono rounded bg-red-500/15 text-red-400 border border-red-500/30">
                      <ShieldAlert className="w-3 h-3" />
                      INJECTION QUARANTINED
                    </span>
                  )}
                </div>
                <SeverityBadge severity={alert.severity} />
              </div>

              <div className="text-[11px] font-mono text-gray-400">
                {alert.timestamp} · host={alert.host} · src={alert.source_ip || "internal"} · user={alert.username || "n/a"}
              </div>
              <p className="text-xs text-gray-300">{alert.description}</p>
              <pre className="text-[11px] font-mono text-gray-400 bg-soc-surface border border-soc-border rounded p-2 overflow-x-auto">
                {alert.raw_log}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
