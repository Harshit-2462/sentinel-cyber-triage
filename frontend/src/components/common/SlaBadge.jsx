import { Clock } from "lucide-react";

const SLA_STYLES = {
  MET: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
  ON_TRACK: "bg-sky-500/10 text-sky-300 border-sky-500/30",
  AT_RISK: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  BREACHED: "bg-red-500/15 text-red-400 border-red-500/30",
};

function formatMinutes(mins) {
  if (!mins) return "—";
  if (mins < 60) return `${mins}m`;
  return `${Math.round(mins / 60)}h`;
}

export default function SlaBadge({ targetMinutes, status = "ON_TRACK" }) {
  const key = (status || "ON_TRACK").toUpperCase();
  const style = SLA_STYLES[key] || SLA_STYLES.ON_TRACK;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono ${style}`}
    >
      <Clock className="w-3 h-3" />
      <span>
        {formatMinutes(targetMinutes)} SLA · {key.replace("_", " ")}
      </span>
    </span>
  );
}
