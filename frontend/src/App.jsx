import { useState } from "react";
import AppShell from "./components/layout/AppShell";
import EmptyState from "./components/common/EmptyState";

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

  return (
    <AppShell
      activePage={activePage}
      pageTitle={PAGE_TITLES[activePage]}
      pendingCount={0}
      aiMode="deterministic"
      onNavigate={setActivePage}
      onLoadSynthetic={() => {}}
      onRefresh={() => {}}
    >
      <EmptyState
        title={`${PAGE_TITLES[activePage]} — Shell Ready`}
        description="Layout and reusable SOC components are mounted. Page views will be wired in the next milestone."
      />
    </AppShell>
  );
}
