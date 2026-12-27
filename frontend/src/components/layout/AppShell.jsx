import { X } from "lucide-react";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";

export default function AppShell({
  activePage,
  pageTitle,
  pendingCount,
  aiMode,
  isConnected,
  isLoadingBatch,
  bannerMessage,
  onDismissBanner,
  onNavigate,
  onLoadSynthetic,
  onResetDemo,
  onRefresh,
  children,
}) {
  return (
    <div className="min-h-screen bg-soc-bg text-gray-100 flex">
      <Sidebar
        activePage={activePage}
        onNavigate={onNavigate}
        pendingCount={pendingCount}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          pageTitle={pageTitle}
          aiMode={aiMode}
          isConnected={isConnected}
          isLoadingBatch={isLoadingBatch}
          onLoadSynthetic={onLoadSynthetic}
          onResetDemo={onResetDemo}
          onRefresh={onRefresh}
        />

        {bannerMessage && (
          <div className="px-5 py-2 bg-soc-cyan/10 border-b border-soc-cyan/30 text-xs text-soc-cyan font-mono flex items-center justify-between gap-3">
            <span>{bannerMessage}</span>
            {onDismissBanner && (
              <button
                onClick={onDismissBanner}
                className="p-0.5 rounded hover:bg-soc-cyan/20 text-soc-cyan"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        <main className="flex-1 p-5 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
