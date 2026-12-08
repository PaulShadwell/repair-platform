import { useEffect, useRef, useState } from "react";
import { Archive, Check, PhoneCall, Search, User, Wrench, X, Clock, Sparkle } from "lucide-react";
import { useAppContext } from "../context/AppContext";
import type { Repair } from "../types";
import type { MetroListIntent } from "./MetroApp";
import { METRO_STATUS_COLOR, metroStatusColor, metroStatusKey, type MetroStatusKey } from "./status";

type Filters = { status?: string; notified?: boolean };

// Same statuses as the classic list; "ready" means ready AND customer informed (as on the home page).
const CHIPS: Array<{ key: MetroStatusKey; labelKey: string; filters: Filters }> = [
  { key: "NEW", labelKey: "statusNew", filters: { status: "NEW" } },
  { key: "IN_PROGRESS", labelKey: "statusInProgress", filters: { status: "IN_PROGRESS" } },
  { key: "WAITING_PARTS", labelKey: "statusWaitingParts", filters: { status: "WAITING_PARTS" } },
  { key: "READY", labelKey: "statusReadyForPickup", filters: { status: "READY_FOR_PICKUP", notified: true } },
  { key: "NOTIFY", labelKey: "statusNotifyCustomer", filters: { status: "NOTIFY_CUSTOMER" } },
];

function activeChipKey(filters: Filters): MetroStatusKey | "all" {
  if (!filters.status) return "all";
  if (filters.status === "READY_FOR_PICKUP") return "READY";
  if (filters.status === "NOTIFY_CUSTOMER") return "NOTIFY";
  return (CHIPS.find((chip) => chip.filters.status === filters.status)?.key ?? "all");
}

function StatusIcon({ repair, size }: { repair: Repair; size: number }) {
  switch (metroStatusKey(repair)) {
    case "READY":
      return <Check size={size} aria-hidden="true" />;
    case "NOTIFY":
      return <PhoneCall size={size} aria-hidden="true" />;
    case "WAITING_PARTS":
      return <Clock size={size} aria-hidden="true" />;
    case "NEW":
      return <Sparkle size={size} aria-hidden="true" />;
    case "COMPLETED":
    case "CANCELLED":
      return <Archive size={size} aria-hidden="true" />;
    default:
      return <Wrench size={size} aria-hidden="true" />;
  }
}

export function MetroList({ intent }: { intent: MetroListIntent }) {
  const {
    t,
    repairs,
    isLoading,
    searchText,
    setSearchText,
    scope,
    sort,
    viewMode,
    listFilters,
    pagination,
    loadRepairs,
    openRepairDetail,
    renderPagination,
    formatRepairRef,
    formatStatus,
  } = useAppContext();

  // --- Search as you type (same timing as the classic list) ---
  const [draft, setDraft] = useState(searchText);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    setDraft(searchText);
  }, [searchText]);
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (draft !== searchText) {
        void loadRepairs(scope, draft, 1, sort, viewMode, false, listFilters);
      }
    }, 350);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  function searchNow(value: string) {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setDraft(value);
    setSearchText(value);
    void loadRepairs(scope, value, 1, sort, viewMode, false, listFilters);
  }

  function pickChip(filters: Filters) {
    void loadRepairs(scope, searchText, 1, sort, viewMode, false, filters);
  }

  const active = activeChipKey(listFilters);
  const showChips = viewMode === "active";
  const empty = !isLoading && repairs.length === 0;

  return (
    <>
      {intent === "work" && <p className="metro-hint">{t("metroRecordWorkHint")}</p>}

      <form
        role="search"
        className="metro-search-row metro-search-wide"
        onSubmit={(event) => {
          event.preventDefault();
          searchNow(draft);
        }}
      >
        <label htmlFor="metro-list-search" className="visually-hidden">
          {t("search")}
        </label>
        <input
          id="metro-list-search"
          type="search"
          enterKeyHint="search"
          placeholder={t("metroSearchPlaceholder")}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        {draft.trim() !== "" && (
          <button type="button" className="metro-search-clear" aria-label={t("clearSearch")} onClick={() => searchNow("")}>
            <X size={22} aria-hidden="true" />
          </button>
        )}
        <button type="submit" aria-label={t("search")}>
          <Search size={22} aria-hidden="true" />
        </button>
      </form>

      {showChips && (
        <div className="metro-chips" role="group" aria-label={t("metroFilterByStatus")}>
          <button
            type="button"
            className={`metro-chip metro-chip-all${active === "all" ? " on" : ""}`}
            aria-pressed={active === "all"}
            onClick={() => pickChip({})}
          >
            <span className="metro-chip-swatch" aria-hidden="true" />
            <span>{t("metroAll")}</span>
            {active === "all" && <Check size={20} aria-hidden="true" />}
          </button>
          {CHIPS.map((chip) => (
            <button
              key={chip.key}
              type="button"
              className={`metro-chip${active === chip.key ? " on" : ""}`}
              style={{ "--st": METRO_STATUS_COLOR[chip.key] } as React.CSSProperties}
              aria-pressed={active === chip.key}
              onClick={() => pickChip(active === chip.key ? {} : chip.filters)}
            >
              <span className="metro-chip-swatch" aria-hidden="true" />
              <span>{t(chip.labelKey)}</span>
              {active === chip.key && <Check size={20} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}

      <p className="metro-list-heading" aria-live="polite">
        {isLoading
          ? t("loading")
          : t("metroResultCount", { total: pagination.total, shown: repairs.length })}
      </p>

      {empty ? (
        <div className="metro-empty">{t("noRepairsFound")}</div>
      ) : (
        <div className={`metro-results${isLoading ? " is-loading" : ""}`}>
          {repairs.map((repair) => (
            <button
              key={repair.id}
              type="button"
              className="metro-result"
              style={{ "--st": metroStatusColor(repair) } as React.CSSProperties}
              onClick={() => openRepairDetail(repair.id)}
            >
              <span className="metro-result-num">
                <span>{formatRepairRef(repair)}</span>
                <StatusIcon repair={repair} size={26} />
              </span>
              <span className="metro-result-body">
                <span className="metro-result-item">{repair.itemName ?? t("noProduct")}</span>
                <span className="metro-result-status">{formatStatus(repair.status, repair.notified ?? false)}</span>
                <span className="metro-result-rep">
                  <User size={14} aria-hidden="true" />
                  {repair.assignedToUser?.fullName ?? t("unassigned")}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && renderPagination()}
    </>
  );
}
