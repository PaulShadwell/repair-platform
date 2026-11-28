import { useRef, useState } from "react";
import { Camera, FolderOpen, MessageCircleQuestion, Smartphone, X } from "lucide-react";
import { Spinner } from "../components/Spinner";
import { PhoneCaptureModal } from "../components/PhoneCaptureModal";
import { useAppContext } from "../context/AppContext";
import type { IntakeAssist } from "./useIntakeAssist";

/** "Photograph the type plate" button with its status line. */
export function TypePlateCapture({ assist }: { assist: IntakeAssist }) {
  const { t, isMobile } = useAppContext();
  const inputRef = useRef<HTMLInputElement>(null);
  const [showPhoneCapture, setShowPhoneCapture] = useState(false);
  const { typePlate } = assist;
  const isReading = typePlate.status === "reading";
  const reading = typePlate.reading;
  const readText = reading ? [reading.brand, reading.model, reading.details].filter(Boolean).join(" · ") : "";

  return (
    <div className="intake-assist-block type-plate">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          void assist.readTypePlate(file);
        }}
      />
      <div className="type-plate-row">
        {isMobile ? (
          // On a phone the button opens the camera directly.
          <button type="button" className="type-plate-btn" disabled={isReading} onClick={() => inputRef.current?.click()}>
            {isReading ? <Spinner size={14} label={t("typePlateReading")} /> : <Camera size={16} />}{" "}
            {isReading ? t("typePlateReading") : typePlate.file ? t("typePlateRetake") : t("typePlateButton")}
          </button>
        ) : (
          // On a laptop: scan a QR code and use the phone as the camera, or pick a file.
          <>
            <button
              type="button"
              className="type-plate-btn"
              disabled={isReading}
              onClick={() => setShowPhoneCapture(true)}
            >
              {isReading ? <Spinner size={14} label={t("typePlateReading")} /> : <Smartphone size={16} />}{" "}
              {isReading ? t("typePlateReading") : typePlate.file ? t("typePlateRetake") : t("typePlatePhoneButton")}
            </button>
            <button type="button" className="btn-quiet" disabled={isReading} onClick={() => inputRef.current?.click()}>
              <FolderOpen size={14} /> {t("typePlateFileButton")}
            </button>
          </>
        )}
        {typePlate.file && !isReading && (
          <button type="button" className="btn-quiet" onClick={assist.removeTypePlate}>
            <X size={14} /> {t("typePlateRemove")}
          </button>
        )}
      </div>
      <p className="field-help" aria-live="polite">
        {typePlate.status === "idle" && t("typePlateHint")}
        {typePlate.status === "done" && t("typePlateDone", { text: readText })}
        {typePlate.status === "nothing" && t("typePlateNothing")}
        {typePlate.status === "failed" && t("typePlateFailed")}
        {typePlate.file && typePlate.status !== "reading" && ` ${t("typePlateSaved")}`}
      </p>
      <PhoneCaptureModal
        open={showPhoneCapture}
        onClose={() => setShowPhoneCapture(false)}
        kind="TYPE_PLATE"
        onTypePlatePhoto={assist.acceptPhonePhoto}
      />
    </div>
  );
}

/** Follow-up questions for the customer with an answer field each. */
export function IntakeQuestions({ assist }: { assist: IntakeAssist }) {
  const { t, i18n } = useAppContext();
  const lang: "de" | "en" = i18n.language?.startsWith("en") ? "en" : "de";

  if (!assist.isLoadingQuestions && assist.questions.length === 0) return null;

  return (
    <div className="intake-assist-block intake-questions" aria-live="polite">
      <div className="intake-questions-title">
        <MessageCircleQuestion size={16} /> {t("intakeQuestionsTitle")}
      </div>
      {assist.isLoadingQuestions ? (
        <p className="field-help">
          <Spinner size={12} label={t("intakeQuestionsLoading")} /> {t("intakeQuestionsLoading")}
        </p>
      ) : (
        <>
          <p className="field-help">{t("intakeQuestionsHint")}</p>
          {assist.questions.map((question, index) => (
            <label key={`${index}-${question.de}`} className="intake-question">
              <span>{question[lang] || question.de}</span>
              <input
                value={assist.answers[index] ?? ""}
                maxLength={500}
                placeholder={t("intakeAnswerPlaceholder")}
                onChange={(event) => assist.setAnswer(index, event.target.value)}
              />
            </label>
          ))}
        </>
      )}
    </div>
  );
}
