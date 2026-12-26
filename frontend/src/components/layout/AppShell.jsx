import Sidebar from "./Sidebar";
import TopBar from "./TopBar";

export default function AppShell({
  activePage,
  pageTitle,
  pendingCount,
  aiMode,
  isLoadingBatch,
  bannerMessage,
  onNavigate,
  onLoadSynthetic,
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
          isLoadingBatch={isLoadingBatch}
          onLoadSynthetic={onLoadSynthetic}
          onRefresh={onRefresh}
        />

        {bannerMessage && (
          <div className="px-5 py-2 bg-soc-cyan/10 border-b border-soc-cyan/30 text-xs text-soc-cyan font-mono">
            {bannerMessage}
          </div>
        )}

        <main className="flex-1 p-5 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
