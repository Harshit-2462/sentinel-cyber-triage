import { AlertTriangle, Inbox } from "lucide-react";

export default function EmptyState({
  title = "No records found",
  description = "Load synthetic alerts or adjust your active filters.",
  isError = false,
  onRetry,
  actionLabel,
  onAction,
}) {
  const Icon = isError ? AlertTriangle : Inbox;

  return (
    <div className="bg-soc-surface border border-soc-border rounded-lg p-8 text-center">
      <div
        className={`w-10 h-10 rounded-md mx-auto flex items-center justify-center border mb-3 ${
          isError
            ? "bg-red-500/10 border-red-500/30 text-red-400"
            : "bg-soc-panel border-soc-borderBright text-gray-400"
        }`}
      >
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="text-sm font-semibold text-gray-200">{title}</h3>
      <p className="text-xs text-gray-400 mt-1 max-w-md mx-auto">{description}</p>
      <div className="mt-4 flex items-center justify-center gap-2">
        {onRetry && (
          <button
            onClick={onRetry}
            className="px-3 py-1.5 text-xs font-medium rounded border border-soc-borderBright bg-soc-panel text-gray-200 hover:border-soc-cyan/50 transition-colors"
          >
            Retry
          </button>
        )}
        {onAction && actionLabel && (
          <button
            onClick={onAction}
            className="px-3 py-1.5 text-xs font-medium rounded bg-soc-cyan/15 border border-soc-cyan/40 text-soc-cyan hover:bg-soc-cyan/25 transition-colors"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
