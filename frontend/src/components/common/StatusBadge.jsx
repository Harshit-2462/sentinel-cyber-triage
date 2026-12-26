const STATUS_STYLES = {
  NEW: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  CORRELATED: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  OPEN: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  PENDING_APPROVAL: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  NEEDS_FURTHER_REVIEW: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  APPROVED_SIMULATED: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  RESOLVED: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  REJECTED: "bg-red-500/15 text-red-400 border-red-500/30",
  DISMISSED: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
};

export default function StatusBadge({ status }) {
  const key = (status || "OPEN").toUpperCase();
  const style = STATUS_STYLES[key] || STATUS_STYLES.OPEN;
  const label = key.replaceAll("_", " ");

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-mono font-medium tracking-tight ${style}`}
    >
      {label}
    </span>
  );
}
