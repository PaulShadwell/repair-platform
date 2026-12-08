import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, Home } from "lucide-react";
import "./metro.css";
import { useAppContext } from "../context/AppContext";
import { SkipToContent } from "../components/SkipToContent";
import { Toast } from "../components/Toast";
import { AccountDrawer } from "../pages/AccountDrawer";
import { ProfilePage } from "../pages/ProfilePage";
import { Dashboard } from "../pages/Dashboard";
import { AddRepairForm } from "../pages/AddRepairForm";
import { ManageRepairers } from "../pages/ManageRepairers";
import { CustomersTab } from "../pages/CustomersTab";
import { SettingsTab } from "../pages/SettingsTab";
import { InventoryTab } from "../pages/InventoryTab";
import { SuppliersTab } from "../pages/SuppliersTab";
import { FeedbackBoard } from "../pages/FeedbackBoard";
import { AnalyticsDashboard } from "../pages/AnalyticsDashboard";
import { RepairDetail, type DetailTab } from "../pages/RepairDetail";
import UserGuide from "../UserGuide";
import { MetroStart } from "./MetroStart";
import { MetroList } from "./MetroList";
import { MetroRepair } from "./MetroRepair";
import { metroStatusColor } from "./status";

/**
 * The new "tile" design (Windows-style Kachel layout by Sven).
 *
 * It is a second set of screens on top of the same AppContext: start page, hit list and the
 * landing page of a repair are new; forms and admin pages are the existing components shown
 * inside the new frame (bigger touch targets via metro.css). Users switch designs in the
 * account drawer; the café-level stage is set under Settings.
 */

type Screen = "start" | "list" | "repair";
export type MetroListIntent = "search" | "my" | "work" | "archived" | "ready" | "notify";
type AdminTab = ReturnType<typeof useAppContext>["adminTab"];

function initials(name: string | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function MetroApp({ dialogs }: { dialogs: ReactNode }) {
  const ctx = useAppContext();
  const {
    t,
    user,
    brandLogoSrc,
    brandAppName,
    profileAvatarUrl,
    toggleAccountMenu,
    message,
    messageType,
    showToast,
    adminTab,
    setAdminTab,
    showProfilePage,
    setShowProfilePage,
    setShowFunctionHub,
    canUseFunctionHub,
    isAdmin,
    isSupervisor,
    canCreateRepair,
    canManageUsers,
    selectedRepair,
    repairOpenSignal,
    guardUnsavedChanges,
    loadRepairs,
    sort,
    viewMode,
    setMobileView,
    formatRepairRef,
    formatStatus,
  } = ctx;

  // A label QR code (/repairs/<ref>) opens straight on the repair
  const [screen, setScreen] = useState<Screen>(() =>
    window.location.pathname.startsWith("/repairs/") ? "repair" : "start",
  );
  const [intent, setIntent] = useState<MetroListIntent>("search");
  const [section, setSection] = useState<DetailTab | null>(null);

  // A repair was opened somewhere (hit list, "open repair" after intake, customer page, QR code)
  const [seenSignal, setSeenSignal] = useState(repairOpenSignal);
  if (repairOpenSignal !== seenSignal) {
    setSeenSignal(repairOpenSignal);
    setScreen("repair");
    // "Record repair work" goes directly to the work form of the chosen repair
    setSection(intent === "work" ? "work" : null);
  }

  // New page -> start at the top
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen, section, adminTab, showProfilePage]);

  // ---- Navigation ----
  function goHome() {
    guardUnsavedChanges(() => {
      setAdminTab("none");
      setShowProfilePage(false);
      setShowFunctionHub(canUseFunctionHub); // keeps the classic design in step if the user switches back
      setSection(null);
      setIntent("search");
      setScreen("start");
      if (viewMode === "archived") void loadRepairs("all", "", 1, sort, "active", true, {});
    });
  }

  function openList(nextIntent: MetroListIntent, query = "") {
    guardUnsavedChanges(() => {
      setIntent(nextIntent);
      setSection(null);
      setScreen("list");
      switch (nextIntent) {
        case "my":
          void loadRepairs("my", "", 1, sort, "active", true, {});
          break;
        case "archived":
          void loadRepairs(canCreateRepair ? "all" : "my", "", 1, sort, "archived", true, {});
          break;
        case "ready":
          void loadRepairs("all", "", 1, sort, "active", true, { status: "READY_FOR_PICKUP", notified: true });
          break;
        case "notify":
          void loadRepairs("all", "", 1, sort, "active", true, { status: "NOTIFY_CUSTOMER" });
          break;
        default:
          void loadRepairs("all", query, 1, sort, "active", true, {});
      }
    });
  }

  function openAdminTab(tab: AdminTab) {
    guardUnsavedChanges(() => {
      setShowProfilePage(false);
      setShowFunctionHub(false);
      setIntent("search");
      setAdminTab(tab);
    });
  }

  function openSection(tab: DetailTab) {
    setMobileView("detail");
    setSection(tab);
  }

  // ---- What to show ----
  const adminTitles: Record<Exclude<AdminTab, "none">, string> = {
    dashboard: t("adminDashboard"),
    addRepair: t("metroNewRepair"),
    addRepairer: t("manageUsers"),
    manageRepairers: t("manageUsers"),
    customers: t("adminCustomers"),
    settings: t("settings"),
    inventory: t("inventorySection"),
    suppliers: t("suppliersSection"),
    help: t("helpButton"),
    feedback: t("feedbackSection"),
    analytics: t("analyticsSection"),
  };
  const listTitles: Record<MetroListIntent, string> = {
    search: t("metroSearchAndChange"),
    my: t("myRepairs"),
    work: t("metroRecordWork"),
    archived: t("archivedItems"),
    ready: t("homeReadyForPickup"),
    notify: t("homeNotifyCustomer"),
  };

  let title: ReactNode = null;
  let titleExtra: ReactNode = null;
  let onBack: (() => void) | null = null;
  let body: ReactNode;

  const showRepair = screen === "repair" && selectedRepair != null;

  if (showProfilePage) {
    title = t("profile");
    onBack = () => guardUnsavedChanges(() => setShowProfilePage(false));
    body = (
      <div className="metro-classic">
        <ProfilePage />
      </div>
    );
  } else if (adminTab !== "none") {
    title = adminTitles[adminTab];
    onBack = () => guardUnsavedChanges(() => setAdminTab("none"));
    body = (
      <div className="metro-classic">
        <section
          className={`card admin-tabs-container${adminTab === "addRepair" ? " metro-bare" : ""}`}
          aria-label={t("adminSection")}
        >
          {adminTab === "dashboard" && isAdmin && <Dashboard />}
          {adminTab === "addRepair" && canCreateRepair && <AddRepairForm />}
          {(adminTab === "addRepairer" || adminTab === "manageRepairers") && canManageUsers && <ManageRepairers />}
          {adminTab === "customers" && canCreateRepair && <CustomersTab />}
          {adminTab === "settings" && <SettingsTab />}
          {adminTab === "inventory" && <InventoryTab />}
          {adminTab === "suppliers" && <SuppliersTab />}
          {adminTab === "help" && <UserGuide onClose={() => setAdminTab("none")} />}
          {adminTab === "feedback" && <FeedbackBoard />}
          {adminTab === "analytics" && (isAdmin || isSupervisor) && <AnalyticsDashboard />}
        </section>
      </div>
    );
  } else if (showRepair && selectedRepair) {
    title = (
      <>
        <strong>{formatRepairRef(selectedRepair)}</strong> {selectedRepair.itemName ?? t("noProduct")}
      </>
    );
    titleExtra = (
      <span className="metro-status" style={{ background: metroStatusColor(selectedRepair) }}>
        <span className="metro-status-dot" aria-hidden="true" />
        <span className="visually-hidden">{t("status")}: </span>
        {formatStatus(selectedRepair.status, selectedRepair.notified ?? false)}
      </span>
    );
    if (section) {
      onBack = () => guardUnsavedChanges(() => setSection(null));
      body = (
        <div className="metro-classic metro-repair-section">
          <RepairDetail key={`${selectedRepair.id}:${section}`} initialTab={section} />
        </div>
      );
    } else {
      onBack = () =>
        guardUnsavedChanges(() => {
          setScreen("list");
          setMobileView("list");
        });
      body = <MetroRepair repair={selectedRepair} onOpenSection={openSection} />;
    }
  } else if (screen === "list" || screen === "repair") {
    // ("repair" without a selected repair: e.g. while a QR-code link is still loading)
    title = listTitles[intent];
    onBack = goHome;
    body = <MetroList intent={intent} />;
  } else {
    body = <MetroStart onOpenList={openList} onOpenAdminTab={openAdminTab} />;
  }

  const isStart = title === null;

  return (
    <main className="metro" id="main-content">
      <SkipToContent />
      <div className="metro-inner">
        <header className="metro-header">
          <button type="button" className="metro-brand" onClick={goHome} title={t("home")}>
            <img src={brandLogoSrc} alt="" />
            <span>{brandAppName}</span>
          </button>
          <button type="button" className="metro-user" onClick={toggleAccountMenu} title={t("metroAccountMenu")}>
            <span className="metro-user-meta">
              <span>{user?.fullName}</span>
              <small>{user?.username}</small>
            </span>
            <span className="metro-user-avatar">
              {profileAvatarUrl ? <img src={profileAvatarUrl} alt="" /> : initials(user?.fullName)}
            </span>
          </button>
          <AccountDrawer />
        </header>

        <Toast message={message} type={messageType} onDismiss={() => showToast("", "success")} />

        {isStart ? (
          body
        ) : (
          <div className="metro-page">
            <div className="metro-titlebar">
              <button type="button" className="metro-round" onClick={onBack ?? goHome} aria-label={t("metroBack")} title={t("metroBack")}>
                <ArrowLeft size={22} aria-hidden="true" />
              </button>
              <button type="button" className="metro-round" onClick={goHome} aria-label={t("home")} title={t("home")}>
                <Home size={22} aria-hidden="true" />
              </button>
              <h1 className="metro-title">{title}</h1>
              {titleExtra}
            </div>
            {body}
          </div>
        )}
      </div>

      {dialogs}
    </main>
  );
}
