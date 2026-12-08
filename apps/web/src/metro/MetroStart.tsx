import { useEffect, useState, type FormEvent } from "react";
import {
  Archive,
  BarChart3,
  Boxes,
  ClipboardList,
  Contact,
  FileDown,
  HelpCircle,
  LayoutDashboard,
  MessageSquare,
  PackageCheck,
  PhoneCall,
  Search,
  Settings,
  Shield,
  Truck,
  UserCircle,
  UserPlus,
  Users,
  Wrench,
} from "lucide-react";
import { api } from "../api";
import { useAppContext } from "../context/AppContext";
import type { MetroListIntent } from "./MetroApp";

type AdminTab = ReturnType<typeof useAppContext>["adminTab"];

type Props = {
  onOpenList: (intent: MetroListIntent, query?: string) => void;
  onOpenAdminTab: (tab: AdminTab) => void;
};

/** Number of active repairs (all / mine) for the counters on the tiles. */
function useActiveCounts(): { all: number | null; my: number | null } {
  const [counts, setCounts] = useState<{ all: number | null; my: number | null }>({ all: null, my: null });
  useEffect(() => {
    let alive = true;
    const count = (scope: "all" | "my") =>
      api
        .get<{ pagination: { total: number } }>("/repairs", {
          params: { scope, page: 1, pageSize: 1, archived: false },
        })
        .then((response) => response.data.pagination.total)
        .catch(() => null);
    void Promise.all([count("all"), count("my")]).then(([all, my]) => {
      if (alive) setCounts({ all, my });
    });
    return () => {
      alive = false;
    };
  }, []);
  return counts;
}

export function MetroStart({ onOpenList, onOpenAdminTab }: Props) {
  const {
    t,
    isAdmin,
    isSupervisor,
    canCreateRepair,
    canEditRepairFields,
    canManageUsers,
    canViewArchivedItems,
    canSwitchUiDesign,
    setUiDesignPreference,
    setShowProfilePage,
    setShowCsvExportDialog,
    busyActions,
  } = useAppContext();
  const counts = useActiveCounts();
  const [query, setQuery] = useState("");

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    onOpenList("search", query.trim());
  }

  const showAdminGroup = canManageUsers || isAdmin || isSupervisor;

  const moreTiles: Array<{ key: string; label: string; icon: React.ReactNode; visible: boolean; onClick: () => void }> = [
    { key: "ready", label: t("homeReadyForPickup"), icon: <PackageCheck size={24} />, visible: true, onClick: () => onOpenList("ready") },
    { key: "notify", label: t("homeNotifyCustomer"), icon: <PhoneCall size={24} />, visible: true, onClick: () => onOpenList("notify") },
    { key: "archived", label: t("archivedItems"), icon: <Archive size={24} />, visible: canViewArchivedItems, onClick: () => onOpenList("archived") },
    { key: "customers", label: t("adminCustomers"), icon: <Contact size={24} />, visible: canCreateRepair, onClick: () => onOpenAdminTab("customers") },
    { key: "inventory", label: t("inventorySection"), icon: <Boxes size={24} />, visible: isAdmin, onClick: () => onOpenAdminTab("inventory") },
    { key: "suppliers", label: t("suppliersSection"), icon: <Truck size={24} />, visible: isAdmin, onClick: () => onOpenAdminTab("suppliers") },
    { key: "dashboard", label: t("adminDashboard"), icon: <LayoutDashboard size={24} />, visible: isAdmin, onClick: () => onOpenAdminTab("dashboard") },
    { key: "settings", label: t("settings"), icon: <Settings size={24} />, visible: true, onClick: () => onOpenAdminTab("settings") },
    { key: "feedback", label: t("feedbackSection"), icon: <MessageSquare size={24} />, visible: true, onClick: () => onOpenAdminTab("feedback") },
    { key: "help", label: t("helpButton"), icon: <HelpCircle size={24} />, visible: true, onClick: () => onOpenAdminTab("help") },
  ];

  return (
    <div className="metro-page">
      <h1 className="metro-title metro-title-start">{t("home")}</h1>

      <nav className="metro-tiles" aria-label={t("mainNavigation")}>
        {/* Search & change */}
        <div className="metro-tile t-blue metro-tile-search">
          <span className="metro-tile-top">
            <Search size={40} aria-hidden="true" />
            {counts.all != null && <span className="metro-tile-note">{t("metroActiveCount", { count: counts.all })}</span>}
          </span>
          <form role="search" onSubmit={submitSearch} className="metro-tile-form">
            <label htmlFor="metro-start-search" className="metro-tile-label">
              {t("metroSearchAndChange")}
            </label>
            <span className="metro-search-row">
              <input
                id="metro-start-search"
                type="search"
                enterKeyHint="search"
                placeholder={t("metroSearchPlaceholderShort")}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button type="submit" aria-label={t("search")}>
                <Search size={22} aria-hidden="true" />
              </button>
            </span>
          </form>
        </div>

        {canCreateRepair && (
          <button type="button" className="metro-tile t-green" onClick={() => onOpenAdminTab("addRepair")}>
            <UserPlus size={48} aria-hidden="true" />
            <span className="metro-tile-label">{t("metroNewRepair")}</span>
          </button>
        )}

        {canEditRepairFields && (
          <button type="button" className="metro-tile t-orange" onClick={() => onOpenList("work")}>
            <Wrench size={48} aria-hidden="true" />
            <span className="metro-tile-label">{t("metroRecordWork")}</span>
          </button>
        )}

        <button type="button" className="metro-tile t-magenta" onClick={() => onOpenList("my")}>
          <span className="metro-tile-top">
            <ClipboardList size={48} aria-hidden="true" />
            {counts.my != null && <span className="metro-tile-count">{counts.my}</span>}
          </span>
          <span className="metro-tile-label">{t("myRepairs")}</span>
        </button>

        {showAdminGroup && (
          <div className="metro-tile-group" role="group" aria-label={t("metroAdmin")}>
            <div className="metro-tile-mini t-indigo metro-tile-mini-label">
              <Shield size={26} aria-hidden="true" />
              <span>{t("metroAdmin")}</span>
            </div>
            {canManageUsers && (
              <button type="button" className="metro-tile-mini t-crimson" onClick={() => onOpenAdminTab("manageRepairers")}>
                <Users size={26} aria-hidden="true" />
                <span>{t("metroUsers")}</span>
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                className="metro-tile-mini t-teal"
                disabled={busyActions.exportCsv}
                onClick={() => setShowCsvExportDialog(true)}
              >
                <FileDown size={26} aria-hidden="true" />
                <span>CSV</span>
              </button>
            )}
            {(isAdmin || isSupervisor) && (
              <button type="button" className="metro-tile-mini t-brown" onClick={() => onOpenAdminTab("analytics")}>
                <BarChart3 size={26} aria-hidden="true" />
                <span>{t("analyticsSection")}</span>
              </button>
            )}
          </div>
        )}

        <button type="button" className="metro-tile t-violet" onClick={() => setShowProfilePage(true)}>
          <UserCircle size={48} aria-hidden="true" />
          <span className="metro-tile-label">{t("metroMyProfile")}</span>
        </button>
      </nav>

      <h2 className="metro-subtitle">{t("metroMore")}</h2>
      <nav className="metro-more" aria-label={t("metroMore")}>
        {moreTiles
          .filter((tile) => tile.visible)
          .map((tile) => (
            <button key={tile.key} type="button" className="metro-more-tile" onClick={tile.onClick}>
              {tile.icon}
              <span>{tile.label}</span>
            </button>
          ))}
      </nav>

      {canSwitchUiDesign && (
        <p className="metro-trial-note">
          {t("metroTrialNote")}{" "}
          <button type="button" className="metro-link" onClick={() => onOpenAdminTab("feedback")}>
            {t("metroTrialFeedback")}
          </button>
          {" · "}
          <button type="button" className="metro-link" onClick={() => void setUiDesignPreference("classic")}>
            {t("uiDesignBackToClassic")}
          </button>
        </p>
      )}
    </div>
  );
}
