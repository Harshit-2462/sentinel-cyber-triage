import { useCallback, useEffect, useState } from "react";
import { Check, Eye, FileText, XCircle } from "lucide-react";
import { sentinelApi } from "../api/sentinelApi";
import SeverityBadge from "../components/common/SeverityBadge";
import StatusBadge from "../components/common/StatusBadge";
import EmptyState from "../components/common/EmptyState";
import LoadingSkeleton from "../components/common/LoadingSkeleton";
import ApprovalModal from "../components/triage/ApprovalModal";

const STATUS_TABS = [
  { id: "ALL", label: "All Tickets" },
  { id: "PENDING_APPROVAL", label: "Pending Approval" },
  { id: "NEEDS_FURTHER_REVIEW", label: "Needs Review" },
  { id: "APPROVED_SIMULATED", label: "Approved (Simulated)" },
  { id: "REJECTED", label: "Rejected" },
];

export default function ApprovalQueue({
  onOpenIncident,
  onOpenReport,
  onDataChanged,
  refreshKey,
}) {
  const [tickets, setTickets] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalState, setModalState] = useState({ ticket: null, decision: null });

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await sentinelApi.getApprovals(statusFilter);
      setTickets(data.tickets || []);
    } catch (err) {
      setError(err.message || "Failed to load approval queue.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets, refreshKey]);

  const handleConfirmDecision = async ({ ticketId, decision, analyst_name, rationale }) => {
    await sentinelApi.decideApproval(ticketId, { decision, analyst_name, rationale });
    await loadTickets();
    onDataChanged?.();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setStatusFilter(tab.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-mono border transition-colors ${
              statusFilter === tab.id
                ? "bg-soc-cyan/15 border-soc-cyan/40 text-soc-cyan"
                : "bg-soc-surface border-soc-border text-gray-300 hover:border-soc-borderBright"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <EmptyState isError title="Failed to load queue" description={error} onRetry={loadTickets} />
      ) : tickets.length === 0 ? (
        <EmptyState
          title="No review tickets in this state"
          description="Load synthetic alerts or switch filter tabs to view analyst review tickets."
        />
      ) : (
        <div className="space-y-3">
          {tickets.map((tkt) => (
            <div
              key={tkt.id}
              className="bg-soc-surface border border-soc-border rounded-lg p-4 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="text-soc-cyan">{tkt.id}</span>
                    <span className="text-gray-500">·</span>
                    <button
                      onClick={() => onOpenIncident?.(tkt.incident_id)}
                      className="text-gray-300 hover:text-soc-cyan hover:underline"
                    >
                      {tkt.incident_id}
                    </button>
                  </div>
                  <h3 className="text-sm font-semibold text-gray-100 mt-0.5">
                    {tkt.incident_title}
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <SeverityBadge severity={tkt.incident_severity} />
                  <StatusBadge status={tkt.status} />
                </div>
              </div>

              <p className="text-xs text-gray-300 bg-soc-bg border border-soc-border rounded p-2.5">
                {tkt.incident_explanation}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="bg-soc-bg border border-soc-border rounded p-2.5">
                  <span className="text-[10px] font-mono uppercase text-gray-500 block">
                    Retrieved Playbook
                  </span>
                  <span className="text-gray-200 font-medium">
                    {tkt.playbook_id} · {tkt.playbook_name} (v{tkt.playbook_version})
                  </span>
                </div>
                <div className="bg-soc-bg border border-soc-border rounded p-2.5">
                  <span className="text-[10px] font-mono uppercase text-gray-500 block">
                    Recommended First Step
                  </span>
                  <span className="text-gray-200">{tkt.recommended_action}</span>
                </div>
              </div>

              {tkt.analyst_name && (
                <div className="text-xs font-mono text-gray-400 bg-soc-panel/60 border border-soc-border rounded px-3 py-2">
                  Decision by <span className="text-gray-200">{tkt.analyst_name}</span> at{" "}
                  {tkt.decided_at}: "{tkt.rationale}"
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {onOpenReport && (
                  <button
                    onClick={() => onOpenReport(tkt.incident_id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-soc-panel border border-soc-borderBright text-gray-200 hover:border-soc-cyan/50 hover:text-soc-cyan mr-auto"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    View Report
                  </button>
                )}
                <button
                  onClick={() => setModalState({ ticket: tkt, decision: "NEEDS_REVIEW" })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-purple-500/10 border border-purple-500/30 text-purple-300 hover:bg-purple-500/20"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Further Review
                </button>
                <button
                  onClick={() => setModalState({ ticket: tkt, decision: "REJECT" })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-red-500/10 border border-red-500/30 text-red-300 hover:bg-red-500/20"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Reject
                </button>
                <button
                  onClick={() => setModalState({ ticket: tkt, decision: "APPROVE" })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25"
                >
                  <Check className="w-3.5 h-3.5" />
                  Approve (Simulated)
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ApprovalModal
        ticket={modalState.ticket}
        decision={modalState.decision}
        onClose={() => setModalState({ ticket: null, decision: null })}
        onConfirm={handleConfirmDecision}
      />
    </div>
  );
}
