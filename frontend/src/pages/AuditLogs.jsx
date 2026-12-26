import { useCallback, useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { sentinelApi } from "../api/sentinelApi";
import EmptyState from "../components/common/EmptyState";
import LoadingSkeleton from "../components/common/LoadingSkeleton";

const ACTION_FILTERS = [
  "ALL",
  "PROMPT_INJECTION_DETECTED",
  "ALERT_RECEIVED",
  "INCIDENT_CREATED",
  "RISK_CLASSIFIED",
  "PLAYBOOK_RETRIEVED",
  "RECOMMENDATION_GENERATED",
  "TICKET_CREATED",
  "TICKET_APPROVED",
  "TICKET_REJECTED",
  "TICKET_NEEDS_REVIEW",
];

const ACTION_BADGE_COLORS = {
  PROMPT_INJECTION_DETECTED: "bg-red-500/15 text-red-400 border-red-500/30",
  TICKET_APPROVED: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  TICKET_REJECTED: "bg-red-500/15 text-red-400 border-red-500/30",
  TICKET_NEEDS_REVIEW: "bg-purple-500/15 text-purple-300 border-purple-500/30",
};

export default function AuditLogs({ refreshKey }) {
  const [events, setEvents] = useState([]);
  const [action, setAction] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAudit = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await sentinelApi.getAuditLogs(action);
      setEvents(data.events || []);
    } catch (err) {
      setError(err.message || "Failed to load audit logs.");
    } finally {
      setLoading(false);
    }
  }, [action]);

  useEffect(() => {
    loadAudit();
  }, [loadAudit, refreshKey]);

  return (
    <div className="space-y-4">
      <div className="bg-soc-surface border border-soc-border rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-gray-400 font-mono">
          Immutable Security & Analyst Decision Ledger
        </div>
        <select
          value={action}
          onChange={(e) => setAction(e.target.value)}
          className="bg-soc-bg border border-soc-border rounded-md px-2.5 py-1.5 text-xs font-mono text-gray-200 focus:outline-none focus:border-soc-cyan"
        >
          {ACTION_FILTERS.map((act) => (
            <option key={act} value={act}>
              {act === "ALL" ? "All Event Types" : act}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <EmptyState isError title="Failed to load audit logs" description={error} onRetry={loadAudit} />
      ) : events.length === 0 ? (
        <EmptyState
          title="No audit events recorded"
          description="Load synthetic alerts or review a ticket to populate the immutable audit trail."
        />
      ) : (
        <div className="bg-soc-surface border border-soc-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-soc-bg/80 text-[11px] font-mono uppercase text-gray-400 border-b border-soc-border">
                <tr>
                  <th className="px-4 py-2.5">Timestamp (UTC)</th>
                  <th className="px-4 py-2.5">Actor</th>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Target</th>
                  <th className="px-4 py-2.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-soc-border">
                {events.map((ev) => {
                  const badgeStyle =
                    ACTION_BADGE_COLORS[ev.action] ||
                    "bg-soc-panel text-soc-cyan border-soc-borderBright";
                  return (
                    <tr key={ev.id} className="hover:bg-soc-panel/60 transition-colors">
                      <td className="px-4 py-2.5 font-mono text-[11px] text-gray-400 tabular-nums whitespace-nowrap">
                        {ev.timestamp}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-gray-200 whitespace-nowrap">
                        {ev.actor}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono ${badgeStyle}`}
                        >
                          {ev.action === "PROMPT_INJECTION_DETECTED" && (
                            <ShieldAlert className="w-3 h-3" />
                          )}
                          {ev.action}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-gray-300 whitespace-nowrap">
                        {ev.target_type}:{ev.target_id}
                      </td>
                      <td className="px-4 py-2.5 text-gray-300">{ev.details}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
