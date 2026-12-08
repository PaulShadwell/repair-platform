import {
  Camera,
  Check,
  FileText,
  History,
  Package,
  Printer,
  Sparkles,
  Eye,
  User,
  Wrench,
  Box,
} from "lucide-react";
import { ThermalLabelPreview } from "../components/ThermalLabelPreview";
import { useAppContext } from "../context/AppContext";
import { useRepairResearch } from "../pages/useRepairResearch";
import type { DetailTab } from "../pages/RepairDetail";
import type { Repair } from "../types";

/**
 * Landing page of one repair in the new design: four big tiles (customer, item, repair, label),
 * smaller tiles for the remaining areas, and the problem text. Each tile opens the existing
 * detail screen on the matching tab, so all editing logic stays in one place.
 */
export function MetroRepair({ repair, onOpenSection }: { repair: Repair; onOpenSection: (tab: DetailTab) => void }) {
  const {
    t,
    busyActions,
    canPrintFromDetail,
    canToggleLabelSimulation,
    showThermalPreview,
    setShowThermalPreview,
    printLabel,
    printRepairA4,
    translatedContent,
    repairMaterials,
    repairChangeHistory,
    formatRepairRef,
    formatCustomerFullName,
    formatDisplayDate,
    formatArticleType,
    canToggleCustomerNotified,
    setCustomerNotified,
  } = useAppContext();

  const research = useRepairResearch(repair.id);
  const researchEnabled = research.data?.enabled === true;
  const notified = Boolean(repair.notified);
  const itemTranslation = translatedContent?.itemName ?? null;
  const brandModel = [repair.brand, repair.model].filter((value) => value && value.trim()).join(" ");

  return (
    <>
      <div className="metro-detail-grid">
        {/* Customer */}
        <button type="button" className="metro-tile t-green" onClick={() => onOpenSection("details")}>
          <span className="metro-tile-top">
            <User size={44} aria-hidden="true" />
            <span className="metro-badge">
              {t("customerNotified")}: {notified ? t("yes") : t("no")}
            </span>
          </span>
          <span className="metro-tile-lines">
            <span>{formatCustomerFullName(repair)}</span>
            {repair.phone && <span>{repair.phone}</span>}
            {repair.email && <span className="metro-ellipsis">{repair.email}</span>}
          </span>
          <span className="metro-tile-label">{t("sectionCustomerDetails")}</span>
        </button>

        {/* Item */}
        <button type="button" className="metro-tile t-teal" onClick={() => onOpenSection("details")}>
          <Box size={44} aria-hidden="true" />
          <span className="metro-tile-lines">
            <span className="metro-tile-strong metro-clamp-2">{repair.itemName ?? t("noProduct")}</span>
            {itemTranslation && (
              <span className="metro-clamp-1">
                {itemTranslation.targetLang.toUpperCase()}: {itemTranslation.text}
              </span>
            )}
            {brandModel && <span className="metro-ellipsis">{brandModel}</span>}
            <span>{formatArticleType(repair.productType)}</span>
          </span>
          <span className="metro-tile-label">{t("metroSectionProduct")}</span>
        </button>

        {/* Repair work */}
        <button type="button" className="metro-tile t-orange" onClick={() => onOpenSection("work")}>
          <span className="metro-tile-top">
            <Wrench size={44} aria-hidden="true" />
            {repairMaterials.length > 0 && (
              <span className="metro-badge">{t("metroPartsCount", { count: repairMaterials.length })}</span>
            )}
          </span>
          <span className="metro-tile-lines">
            <span className="metro-clamp-3">{repair.problemDescription ?? "-"}</span>
            <span>
              {repair.assignedToUser?.fullName ?? t("unassigned")} · {formatDisplayDate(repair.createdDate)}
            </span>
          </span>
          <span className="metro-tile-label">{t("sectionRepairDetails")}</span>
        </button>

        {/* Label / print */}
        <div className="metro-tile t-indigo metro-tile-print">
          <span className="metro-tile-top">
            <Printer size={44} aria-hidden="true" />
            <span className="metro-label-sample" aria-hidden="true">
              <b>{formatRepairRef(repair)}</b>
              <span className="metro-ellipsis">{repair.itemName ?? ""}</span>
              <span>{formatDisplayDate(repair.createdDate)}</span>
            </span>
          </span>
          <span className="metro-print-buttons">
            {canPrintFromDetail && (
              <button
                type="button"
                className="metro-btn-solid"
                disabled={busyActions.printLabel}
                onClick={() => void printLabel(repair.id)}
              >
                {busyActions.printLabel ? t("loadingPrintLabel") : t("printLabel")}
              </button>
            )}
            <span className="metro-print-row">
              <button type="button" className="metro-btn-outline" onClick={() => printRepairA4(repair)}>
                <FileText size={18} aria-hidden="true" /> {t("metroPrintA4Short")}
              </button>
              {canToggleLabelSimulation && (
                <button type="button" className="metro-btn-outline" onClick={() => setShowThermalPreview(true)}>
                  <Eye size={18} aria-hidden="true" /> {t("metroPreview")}
                </button>
              )}
            </span>
          </span>
          <span className="metro-tile-label">{t("metroPrintLabel")}</span>
        </div>
      </div>

      {/* Remaining areas of the repair */}
      <div className="metro-more metro-more-detail">
        {researchEnabled && (
          <button type="button" className="metro-more-tile" onClick={() => onOpenSection("research")}>
            <Sparkles size={24} aria-hidden="true" />
            <span>{t("tabResearch")}</span>
          </button>
        )}
        <button type="button" className="metro-more-tile" onClick={() => onOpenSection("parts")}>
          <Package size={24} aria-hidden="true" />
          <span>{t("tabParts")}</span>
          {repairMaterials.length > 0 && <span className="metro-more-count">{repairMaterials.length}</span>}
        </button>
        <button type="button" className="metro-more-tile" onClick={() => onOpenSection("photos")}>
          <Camera size={24} aria-hidden="true" />
          <span>{t("tabPhotos")}</span>
          {repair.photos.length > 0 && <span className="metro-more-count">{repair.photos.length}</span>}
        </button>
        <button type="button" className="metro-more-tile" onClick={() => onOpenSection("history")}>
          <History size={24} aria-hidden="true" />
          <span>{t("tabHistory")}</span>
          {repairChangeHistory.length > 0 && <span className="metro-more-count">{repairChangeHistory.length}</span>}
        </button>
        {canToggleCustomerNotified(repair) && (
          <button
            type="button"
            className={`metro-more-tile metro-notified${notified ? " on" : ""}`}
            aria-pressed={notified}
            onClick={() => void setCustomerNotified(repair.id, !notified)}
          >
            <Check size={24} aria-hidden="true" />
            <span>{notified ? t("customerNotified") : t("metroMarkNotified")}</span>
          </button>
        )}
      </div>

      <section className="metro-panel">
        <h2>{t("problem")}</h2>
        <p>{repair.problemDescription ?? "-"}</p>
        {translatedContent?.problemDescription && (
          <p className="metro-panel-translation">
            {translatedContent.problemDescription.targetLang.toUpperCase()}: {translatedContent.problemDescription.text}
          </p>
        )}
        <small>{t("metroReceivedOn", { date: formatDisplayDate(repair.createdDate) })}</small>
      </section>

      {showThermalPreview && <ThermalLabelPreview repair={repair} onClose={() => setShowThermalPreview(false)} />}
    </>
  );
}
