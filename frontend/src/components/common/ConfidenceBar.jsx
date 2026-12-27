export default function ConfidenceBar({ label, value = 0, tone = "cyan" }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const barColor =
    tone === "risk"
      ? clamped >= 85
        ? "bg-red-500"
        : clamped >= 65
        ? "bg-orange-500"
        : clamped >= 40
        ? "bg-amber-500"
        : "bg-emerald-500"
      : "bg-soc-cyan";

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] font-mono">
        <span className="text-gray-400 uppercase">{label}</span>
        <span className="text-gray-200 tabular-nums">{clamped}%</span>
      </div>
      <div className="h-1.5 bg-soc-bg rounded-full overflow-hidden border border-soc-border">
        <div
          className={`h-full transition-all duration-300 ${barColor}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
