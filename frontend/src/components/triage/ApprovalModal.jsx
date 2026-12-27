import { useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { useEscapeKey } from "../../utils/useEscapeKey";

const DECISION_LABELS = {
  APPROVE: {
    title: "Approve Recommendation (Simulated)",
    hint: "Records human approval as APPROVED_SIMULATED. No live firewall or host blocking is executed.",
    btnClass: "bg-emerald-500/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30",
    btnText: "Confirm Approval",
  },
  REJECT: {
    title: "Reject Recommendation",
    hint: "Marks this recommendation as REJECTED and dismisses the incident with your rationale.",
    btnClass: "bg-red-500/20 border-red-500/40 text-red-300 hover:bg-red-500/30",
    btnText: "Confirm Rejection",
  },
  NEEDS_REVIEW: {
    title: "Mark for Further Review",
    hint: "Flags this ticket as NEEDS_FURTHER_REVIEW and keeps the incident open for deeper investigation.",
    btnClass: "bg-purple-500/20 border-purple-500/40 text-purple-300 hover:bg-purple-500/30",
    btnText: "Flag for Review",
  },
};

export default function ApprovalModal({ ticket, decision, onClose, onConfirm }) {
  const [analystName, setAnalystName] = useState("Harshit Upadhya");
  const [rationale, setRationale] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEscapeKey(Boolean(ticket && decision), onClose);

  if (!ticket || !decision) return null;
  const meta = DECISION_LABELS[decision] || DECISION_LABELS.APPROVE;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!analystName.trim() || !rationale.trim()) {
      setError("Both Analyst Name and Rationale are required.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await onConfirm({
        ticketId: ticket.id,
        decision,
        analyst_name: analystName.trim(),
        rationale: rationale.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.message || "Failed to submit decision.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
      <div className="bg-soc-surface border border-soc-border rounded-lg w-full max-w-md p-5 space-y-4">
        <div className="flex items-start justify-between border-b border-soc-border pb-3">
          <div>
            <div className="text-[11px] font-mono text-soc-cyan">
              {ticket.id} · {ticket.incident_id}
            </div>
            <h3 className="text-sm font-semibold text-gray-100 mt-0.5">
              {meta.title}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-soc-panel text-gray-400 hover:text-gray-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-2.5 rounded bg-soc-bg border border-soc-border text-[11px] text-gray-300 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-soc-cyan shrink-0 mt-0.5" />
          <span>{meta.hint}</span>
        </div>

        {error && (
          <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="text-gray-400 font-mono text-[11px]">Analyst Name *</span>
            <input
              required
              value={analystName}
              onChange={(e) => setAnalystName(e.target.value)}
              className="w-full bg-soc-bg border border-soc-border rounded px-2.5 py-1.5 text-gray-100 focus:outline-none focus:border-soc-cyan"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-gray-400 font-mono text-[11px]">
              Decision Rationale *
            </span>
            <textarea
              required
              rows={3}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              placeholder="Explain why you are approving, rejecting, or escalating this recommendation..."
              className="w-full bg-soc-bg border border-soc-border rounded px-2.5 py-1.5 text-gray-100 placeholder-gray-500 focus:outline-none focus:border-soc-cyan"
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded border border-soc-border text-gray-300 hover:bg-soc-panel"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-3 py-1.5 rounded border font-medium disabled:opacity-50 ${meta.btnClass}`}
            >
              {submitting ? "Recording..." : meta.btnText}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
