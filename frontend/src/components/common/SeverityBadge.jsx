const SEVERITY_STYLES = {
  CRITICAL: "bg-red-500/15 text-red-400 border-red-500/30",
  HIGH: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  MEDIUM: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  LOW: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
};

export default function SeverityBadge({ severity }) {
  const level = (severity || "MEDIUM").toUpperCase();
  const style = SEVERITY_STYLES[level] || SEVERITY_STYLES.MEDIUM;

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-mono font-semibold tracking-wide ${style}`}
    >
      {level}
    </span>
  );
}
