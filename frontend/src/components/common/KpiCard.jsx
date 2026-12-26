export default function KpiCard({
  label,
  value,
  subtext,
  icon: Icon,
  accent = "cyan",
  onClick,
}) {
  const accentMap = {
    cyan: "text-soc-cyan bg-soc-cyan/10 border-soc-cyan/20",
    red: "text-red-400 bg-red-500/10 border-red-500/20",
    amber: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    emerald: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  };

  return (
    <div
      onClick={onClick}
      className={`bg-soc-surface border border-soc-border rounded-lg p-4 hover:border-soc-borderBright transition-colors ${
        onClick ? "cursor-pointer hover:bg-soc-panel/50" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-gray-400">
            {label}
          </p>
          <p className="text-2xl font-semibold text-gray-100 tabular-nums mt-1.5">
            {value}
          </p>
          {subtext && <p className="text-xs text-gray-400 mt-1">{subtext}</p>}
        </div>
        {Icon && (
          <div className={`p-2 rounded-md border ${accentMap[accent] || accentMap.cyan}`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
    </div>
  );
}
