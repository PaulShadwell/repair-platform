import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Printer, ExternalLink, CheckCircle2, Eraser } from "lucide-react";
import { useAppContext, ARTICLE_TYPE_OPTIONS } from "../context/AppContext";
import { FormField } from "../components/FormField";
import { Spinner } from "../components/Spinner";
import { Modal } from "../components/Modal";
import { IntakeQuestions, TypePlateCapture } from "./IntakeAssist";
import { useIntakeAssist } from "./useIntakeAssist";
import type { TypePlateReading } from "../types";

type FieldErrors = Record<string, string>;

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function AddRepairForm() {
  const { t } = useTranslation();
  const {
    newRepair,
    setNewRepair,
    busyActions,
    createRepair,
    resetNewRepairForm,
    assignees,
    canAssignRepairs,
    isLoadingCustomerHistory,
    hasQueriedCustomerHistory,
    customerHistoryMatches,
    applyCustomerFromHistory,
    clearLinkedCustomer,
    formatCustomerFullName,
    formatRepairRef,
    formatStatus,
    lastCreatedRepair,
    setLastCreatedRepair,
    printLabel,
    openRepairDetail,
    setAdminTab,
    uiDesign,
  } = useAppContext();
  const metro = uiDesign === "metro";

  const [errors, setErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // -- AI intake helpers (type-plate photo, follow-up questions); hidden when not enabled --
  const applyTypePlate = useCallback(
    (reading: TypePlateReading) => {
      setNewRepair((prev) => ({
        ...prev,
        brand: reading.brand ?? prev.brand,
        model: reading.model ?? prev.model,
      }));
    },
    [setNewRepair],
  );
  const assist = useIntakeAssist(newRepair, applyTypePlate);
  const resetAssist = assist.reset;

  // A repair was created: the context has emptied the form, so empty the helpers too.
  const lastCreatedRepairId = lastCreatedRepair?.id;
  useEffect(() => {
    resetAssist();
  }, [lastCreatedRepairId, resetAssist]);

  const formHasContent =
    assist.hasContent ||
    Object.entries(newRepair).some(([key, value]) => key !== "createdDate" && String(value).trim().length > 0);

  const handleClearForm = useCallback(() => {
    resetNewRepairForm();
    resetAssist();
    setErrors({});
    setTouched({});
    setShowClearConfirm(false);
  }, [resetNewRepairForm, resetAssist]);

  const validate = useCallback(
    (field: string, value: string): string => {
      if (
        ["firstName", "lastName", "phone", "productType", "itemName", "problemDescription"].includes(field) &&
        !value.trim()
      ) {
        return t("fieldRequired");
      }
      if (field === "email" && value.trim() && !isValidEmail(value)) {
        return t("invalidEmail");
      }
      return "";
    },
    [t],
  );

  const handleBlur = useCallback(
    (field: string) => {
      setTouched((prev) => ({ ...prev, [field]: true }));
      const value = (newRepair as Record<string, string>)[field] ?? "";
      const error = validate(field, value);
      setErrors((prev) => ({ ...prev, [field]: error }));
    },
    [newRepair, validate],
  );

  const handleChange = useCallback(
    (field: string, value: string) => {
      setNewRepair((prev) => ({ ...prev, [field]: value }));
      if (touched[field]) {
        const error = validate(field, value);
        setErrors((prev) => ({ ...prev, [field]: error }));
      }
    },
    [setNewRepair, touched, validate],
  );

  const handleSubmit = useCallback((options?: { printLabel?: boolean }) => {
    const requiredFields = ["firstName", "lastName", "phone", "productType", "itemName", "problemDescription"];
    const newErrors: FieldErrors = {};
    const newTouched: Record<string, boolean> = {};
    for (const field of requiredFields) {
      newTouched[field] = true;
      const value = (newRepair as Record<string, string>)[field] ?? "";
      const error = validate(field, value);
      if (error) newErrors[field] = error;
    }
    // Also validate email if provided
    if (newRepair.email.trim()) {
      newTouched["email"] = true;
      const emailError = validate("email", newRepair.email);
      if (emailError) newErrors["email"] = emailError;
    }
    setTouched((prev) => ({ ...prev, ...newTouched }));
    setErrors((prev) => ({ ...prev, ...newErrors }));
    const firstInvalid = Object.keys(newErrors).find((field) => newErrors[field]);
    if (firstInvalid) {
      const el = document.querySelector<HTMLElement>(`[data-field="${firstInvalid}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus();
      return;
    }
    setTouched({});
    setErrors({});
    void createRepair({
      ...options,
      intakeAnswers: assist.buildIntakeAnswers(),
      typePlatePhoto: assist.typePlate.file,
    });
  }, [newRepair, validate, createRepair, assist]);

  // -- Fields of the item / repair part, arranged differently by the two screen designs --
  const fieldArticleType = (
    <FormField
      label={t("articleType")}
      required
      error={touched.productType ? errors.productType : undefined}
    >
      <select
        data-field="productType"
        value={newRepair.productType}
        onChange={(e) => handleChange("productType", e.target.value)}
        onBlur={() => handleBlur("productType")}
      >
        <option value="">-</option>
        {ARTICLE_TYPE_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {t(`articleTypeOption.${option}`)}
          </option>
        ))}
      </select>
    </FormField>
  );
  const fieldDate = (
    <FormField label={t("dateReceived")}>
      <input
        type="date"
        value={newRepair.createdDate}
        onChange={(e) => setNewRepair((prev) => ({ ...prev, createdDate: e.target.value }))}
      />
    </FormField>
  );
  const fieldItemName = (
    <FormField
      label={t("itemDescription")}
      required
      wide
      error={touched.itemName ? errors.itemName : undefined}
    >
      <input
        data-field="itemName"
        value={newRepair.itemName}
        onChange={(e) => handleChange("itemName", e.target.value)}
        onBlur={() => {
          handleBlur("itemName");
          void assist.requestQuestions();
        }}
      />
    </FormField>
  );
  const fieldTypePlate = assist.enabled && <TypePlateCapture assist={assist} />;
  const fieldBrandModel = (
    <div className="add-repair-grid intake-brand-row">
      <FormField label={t("brand")}>
        <input
          data-field="brand"
          value={newRepair.brand}
          maxLength={120}
          onChange={(e) => handleChange("brand", e.target.value)}
        />
      </FormField>
      <FormField label={t("model")}>
        <input
          data-field="model"
          value={newRepair.model}
          maxLength={160}
          onChange={(e) => handleChange("model", e.target.value)}
        />
      </FormField>
    </div>
  );
  const fieldProblem = (
    <FormField
      label={t("problem")}
      required
      wide
      error={touched.problemDescription ? errors.problemDescription : undefined}
    >
      <textarea
        data-field="problemDescription"
        rows={3}
        value={newRepair.problemDescription}
        onChange={(e) => handleChange("problemDescription", e.target.value)}
        onBlur={() => {
          handleBlur("problemDescription");
          void assist.requestQuestions();
        }}
      />
    </FormField>
  );
  const fieldAssigned = assignees.length > 0 && canAssignRepairs && (
      <FormField label={t("assigned")}>
        <select
          value={newRepair.assignedToUserId}
          onChange={(e) => setNewRepair((prev) => ({ ...prev, assignedToUserId: e.target.value }))}
        >
          <option value="">{t("unassigned")}</option>
          {assignees.map((u) => (
            <option key={u.id} value={u.id}>
              {u.fullName}
            </option>
          ))}
        </select>
      </FormField>
    );
  const fieldQuestions = assist.enabled && <IntakeQuestions assist={assist} />;

  return (
    <div className={`admin-tab-content${metro ? " metro-intake" : ""}`}>
      <h3>{t("addRepair")}</h3>
      {lastCreatedRepair && (
        <div className="add-repair-success" role="status">
          <div className="add-repair-success-text">
            <CheckCircle2 size={20} />
            <div>
              <strong>
                {t("repairCreatedHeadline", { ref: formatRepairRef(lastCreatedRepair) })}
              </strong>
              <div className="field-help">
                {formatCustomerFullName(lastCreatedRepair)}
                {lastCreatedRepair.itemName ? ` · ${lastCreatedRepair.itemName}` : ""}
              </div>
            </div>
          </div>
          <div className="add-repair-success-actions">
            <button
              type="button"
              disabled={busyActions.printLabel}
              onClick={() => void printLabel(lastCreatedRepair.id)}
            >
              <Printer size={14} /> {busyActions.printLabel ? t("loadingPrintLabel") : t("printLabel")}
            </button>
            <button
              type="button"
              onClick={() => {
                const id = lastCreatedRepair.id;
                setLastCreatedRepair(null);
                setAdminTab("none");
                openRepairDetail(id);
              }}
            >
              <ExternalLink size={14} /> {t("openRepair")}
            </button>
            <button type="button" className="btn-quiet" onClick={() => setLastCreatedRepair(null)}>
              {t("dismiss")}
            </button>
          </div>
        </div>
      )}
      <div className="add-repair-section metro-section-customer">
        <h4 className="add-repair-section-title">{t("sectionCustomerDetails")}</h4>
        <div className="add-repair-grid">
          <FormField
            label={t("customerFirstName")}
            required
            error={touched.firstName ? errors.firstName : undefined}
          >
            <input
              data-field="firstName"
              value={newRepair.firstName}
              onChange={(e) => handleChange("firstName", e.target.value)}
              onBlur={() => handleBlur("firstName")}
            />
          </FormField>
          <FormField
            label={t("customerLastName")}
            required
            error={touched.lastName ? errors.lastName : undefined}
          >
            <input
              data-field="lastName"
              value={newRepair.lastName}
              onChange={(e) => handleChange("lastName", e.target.value)}
              onBlur={() => handleBlur("lastName")}
            />
          </FormField>
          <FormField label={t("customerStreetAddress")} wide>
            <input
              value={newRepair.streetAddress}
              onChange={(e) => setNewRepair((prev) => ({ ...prev, streetAddress: e.target.value }))}
            />
          </FormField>
          <FormField label={t("customerCity")}>
            <input
              value={newRepair.city}
              onChange={(e) => setNewRepair((prev) => ({ ...prev, city: e.target.value }))}
            />
          </FormField>
          <FormField
            label={t("customerEmail")}
            error={touched.email ? errors.email : undefined}
          >
            <input
              type="email"
              value={newRepair.email}
              onChange={(e) => handleChange("email", e.target.value)}
              onBlur={() => handleBlur("email")}
            />
          </FormField>
          <FormField
            label={t("customerPhone")}
            required
            error={touched.phone ? errors.phone : undefined}
          >
            <input
              data-field="phone"
              value={newRepair.phone}
              onChange={(e) => handleChange("phone", e.target.value)}
              onBlur={() => handleBlur("phone")}
            />
          </FormField>
          {newRepair.customerId.trim() !== "" && (
            <div className="add-repair-clear-link">
              <button type="button" className="clear-linked-customer-btn" onClick={clearLinkedCustomer}>
                {t("clearLinkedCustomer")}
              </button>
            </div>
          )}
        </div>
        {(isLoadingCustomerHistory || hasQueriedCustomerHistory) && (
          <div className="detail-section add-repair-history">
            <h4>{t("customerHistoryTitle")}</h4>
            {isLoadingCustomerHistory ? (
              <p className="field-help">{t("loading")}</p>
            ) : (
              <>
                <p className="field-help">
                  {t("customerHistoryCount", { count: customerHistoryMatches.length })}
                </p>
                {customerHistoryMatches.length === 0 ? (
                  <p className="field-help">{t("customerHistoryNoMatches")}</p>
                ) : (
                  <>
                    <p className="field-help">{t("customerHistoryTapHint")}</p>
                    <ul className="customer-history-list">
                      {customerHistoryMatches.map((repair) => (
                        <li key={repair.id}>
                          <button
                            type="button"
                            className="customer-history-row"
                            onClick={() => applyCustomerFromHistory(repair)}
                          >
                            <span className="customer-history-name">
                              {formatCustomerFullName(repair)}
                            </span>
                            <span className="customer-history-meta">
                              {formatRepairRef(repair)} · {repair.itemName ?? t("noProduct")} ·{" "}
                              {formatStatus(repair.status, repair.notified)}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>
      {metro ? (
        <>
          <div className="add-repair-section metro-section-product">
            <h4 className="add-repair-section-title">{t("metroSectionProduct")}</h4>
            <div className="add-repair-grid">
              {fieldArticleType}
              {fieldItemName}
              {fieldTypePlate}
              {fieldBrandModel}
            </div>
          </div>
          <div className="add-repair-section metro-section-repair">
            <h4 className="add-repair-section-title">{t("sectionRepairDetails")}</h4>
            <div className="add-repair-grid">
              {fieldDate}
              {fieldProblem}
              {fieldAssigned}
              {fieldQuestions}
            </div>
          </div>
        </>
      ) : (
        <div className="add-repair-section">
          <h4 className="add-repair-section-title">{t("sectionRepairDetails")}</h4>
          <div className="add-repair-grid">
            {fieldArticleType}
            {fieldDate}
            {fieldItemName}
            {fieldTypePlate}
            {fieldBrandModel}
            {fieldProblem}
            {fieldAssigned}
            {fieldQuestions}
          </div>
        </div>
      )}
      <div className="add-repair-actions">
        <button
          type="button"
          className="add-repair-submit btn-primary"
          disabled={busyActions.createRepair || busyActions.printLabel}
          onClick={() => handleSubmit({ printLabel: true })}
        >
          {busyActions.createRepair ? <Spinner size={14} /> : <Printer size={14} />}{" "}
          {busyActions.createRepair ? t("loadingCreateRepair") : t("createRepairAndPrint")}
        </button>
        <button
          type="button"
          className="add-repair-submit"
          disabled={busyActions.createRepair}
          onClick={() => handleSubmit()}
        >
          <Plus size={14} /> {t("createRepair")}
        </button>
        <button
          type="button"
          className="btn-quiet add-repair-clear"
          disabled={!formHasContent}
          onClick={() => setShowClearConfirm(true)}
        >
          <Eraser size={14} /> {t("clearForm")}
        </button>
      </div>
      <Modal
        open={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        title={t("clearFormConfirmTitle")}
        actions={
          <>
            <button className="btn-danger" onClick={handleClearForm}>
              {t("clearForm")}
            </button>
            <button onClick={() => setShowClearConfirm(false)}>{t("cancel")}</button>
          </>
        }
      >
        <p>{t("clearFormConfirmMessage")}</p>
      </Modal>
    </div>
  );
}
