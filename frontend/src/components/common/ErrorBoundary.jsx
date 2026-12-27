import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || "Unexpected UI error" };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-soc-bg text-gray-100 flex items-center justify-center p-6">
          <div className="bg-soc-surface border border-red-500/30 rounded-lg p-6 max-w-md w-full space-y-3">
            <div className="flex items-center gap-2 text-red-400 text-sm font-semibold">
              <AlertTriangle className="w-4 h-4" />
              <span>Sentinel UI Recovery</span>
            </div>
            <p className="text-xs text-gray-300 font-mono">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-soc-cyan/15 border border-soc-cyan/40 text-soc-cyan hover:bg-soc-cyan/25"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reload Dashboard
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
