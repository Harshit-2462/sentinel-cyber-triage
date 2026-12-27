import { useCallback, useEffect, useState } from "react";
import { sentinelApi } from "./api/sentinelApi";
import AppShell from "./components/layout/AppShell";
import EmptyState from "./components/common/EmptyState";
import SocOverview from "./pages/SocOverview";
import AlertCenter from "./pages/AlertCenter";
import IncidentManagement from "./pages/IncidentManagement";
import IncidentInvestigation from "./pages/IncidentInvestigation";
import AiTriageCenter from "./pages/AiTriageCenter";
import ApprovalQueue from "./pages/ApprovalQueue";
import IncidentReports from "./pages/IncidentReports";
import AuditLogs from "./pages/AuditLogs";
import PlaybooksAbout from "./pages/PlaybooksAbout";

const PAGE_TITLES = {
  overview: "SOC Overview Dashboard",
  alerts: "Alert Center",
  incidents: "Incident Management",
  triage: "AI Triage Recommendations",
  approvals: "Analyst Approval Queue",
  reports: "Incident Reports",
  audit: "Audit Logs",
  playbooks: "Playbook Center & About Sentinel",
};

export default function App() {
  const [activePage, setActivePage] = useState("overview");
  const [overview, setOverview] = useState(null);
  const [aiMode, setAiMode] = useState("deterministic");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isLoadingBatch, setIsLoadingBatch] = useState(false);
  const [bannerMessage, setBannerMessage] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedIncidentId, setSelectedIncidentId] = useState("");

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [healthData, overviewData] = await Promise.all([
        sentinelApi.getHealth(),
        sentinelApi.getOverview(),
      ]);
      setAiMode(healthData.ai_mode || "deterministic");
      setOverview(overviewData);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err.message || "Failed to load Sentinel backend data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const handleLoadSynthetic = async () => {
    setIsLoadingBatch(true);
    setBannerMessage("");
    try {
      const res = await sentinelApi.loadSyntheticBatch();
      setBannerMessage(
        `Loaded ${res.ingestion.inserted} new alert(s), correlated ${res.incidents_created} incident(s), and queued ${res.tickets_created} review ticket(s).`
      );
      await fetchOverview();
    } catch (err) {
      setError(err.message || "Failed to load synthetic batch.");
    } finally {
      setIsLoadingBatch(false);
    }
  };

  const handleResetDemo = async () => {
    setIsLoadingBatch(true);
    setBannerMessage("");
    try {
      await sentinelApi.resetDemo();
      setSelectedIncidentId("");
      setBannerMessage("Demo state reset. Click 'Load Synthetic Alerts' to replay.");
      await fetchOverview();
    } catch (err) {
      setError(err.message || "Failed to reset demo.");
    } finally {
      setIsLoadingBatch(false);
    }
  };

  return (
    <AppShell
      activePage={activePage}
      pageTitle={PAGE_TITLES[activePage]}
      pendingCount={overview?.kpis?.pending_approvals || 0}
      aiMode={aiMode}
      isConnected={!error}
      isLoadingBatch={isLoadingBatch}
      bannerMessage={bannerMessage}
      onDismissBanner={() => setBannerMessage("")}
      onNavigate={setActivePage}
      onLoadSynthetic={handleLoadSynthetic}
      onResetDemo={handleResetDemo}
      onRefresh={fetchOverview}
    >
      {activePage === "overview" ? (
        <SocOverview
          overview={overview}
          loading={loading}
          error={error}
          onLoadSynthetic={handleLoadSynthetic}
          onRetry={fetchOverview}
          onNavigate={setActivePage}
        />
      ) : activePage === "alerts" ? (
        <AlertCenter
          refreshKey={refreshKey}
          onDataChanged={fetchOverview}
          onOpenIncident={(id) => {
            setSelectedIncidentId(id);
            setActivePage("incidents");
          }}
        />
      ) : activePage === "incidents" ? (
        selectedIncidentId ? (
          <IncidentInvestigation
            incidentId={selectedIncidentId}
            onBack={() => setSelectedIncidentId("")}
            onOpenTriage={(id) => {
              setSelectedIncidentId(id);
              setActivePage("triage");
            }}
            onOpenApprovals={() => setActivePage("approvals")}
          />
        ) : (
          <IncidentManagement
            refreshKey={refreshKey}
            onSelectIncident={(id) => setSelectedIncidentId(id)}
          />
        )
      ) : activePage === "triage" ? (
        <AiTriageCenter
          selectedIncidentId={selectedIncidentId}
          onSelectIncident={setSelectedIncidentId}
          onTicketCreated={fetchOverview}
          refreshKey={refreshKey}
        />
      ) : activePage === "approvals" ? (
        <ApprovalQueue
          refreshKey={refreshKey}
          onDataChanged={fetchOverview}
          onOpenIncident={(id) => {
            setSelectedIncidentId(id);
            setActivePage("incidents");
          }}
          onOpenReport={(id) => {
            setSelectedIncidentId(id);
            setActivePage("reports");
          }}
        />
      ) : activePage === "reports" ? (
        <IncidentReports
          selectedIncidentId={selectedIncidentId}
          onSelectIncident={setSelectedIncidentId}
          refreshKey={refreshKey}
        />
      ) : activePage === "audit" ? (
        <AuditLogs refreshKey={refreshKey} />
      ) : (
        <PlaybooksAbout aiMode={aiMode} />
      )}
    </AppShell>
  );
}
