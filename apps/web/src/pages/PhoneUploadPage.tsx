import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Camera, CheckCircle2 } from "lucide-react";
import "../theme.css";
import "../App.css";
import "../components/ui.css";
import { api } from "../api";
import { Spinner } from "../components/Spinner";
import { shrinkPhoto } from "../services/photo";
import type { TypePlateReading } from "../types";

type SessionInfo = { kind: "TYPE_PLATE" | "REPAIR_PHOTOS"; label: string };
type UploadResult = { reading?: TypePlateReading | null; readingStatus?: "none" | "done" | "failed" };

/**
 * The page a phone lands on after scanning the QR code shown on the laptop (/p/<token>).
 * No login: it can only take photos and send them for the purpose the code was made for.
 */
export function PhoneUploadPage({ token }: { token: string }) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [state, setState] = useState<"loading" | "invalid" | "ready" | "uploading" | "sent" | "failed">("loading");
  const [sentCount, setSentCount] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<UploadResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get<SessionInfo>(`/phone-upload/${token}`)
      .then((response) => {
        if (cancelled) return;
        setSession(response.data);
        setState("ready");
      })
      .catch(() => {
        if (!cancelled) setState("invalid");
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function send(original: File | undefined): Promise<void> {
    if (!original || !session) return;
    setState("uploading");
    setResult(null);
    const file = await shrinkPhoto(original, session.kind === "TYPE_PLATE" ? 1600 : 2000);
    setPreviewUrl(URL.createObjectURL(file));
    try {
      const formData = new FormData();
      formData.append("photo", file, file.name || "foto.jpg");
      const response = await api.post<UploadResult>(`/phone-upload/${token}/photo`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResult(response.data);
      setSentCount((count) => count + 1);
      setState("sent");
    } catch (error) {
      const code = (error as { response?: { status?: number } }).response?.status;
      setState(code === 404 ? "invalid" : "failed");
    }
  }

  const reading = result?.reading?.readable ? result.reading : null;
  const readText = reading ? [reading.brand, reading.model, reading.details].filter(Boolean).join(" · ") : "";
  const isTypePlate = session?.kind === "TYPE_PLATE";

  return (
    <main className="phone-upload">
      <h1>{t("phoneUploadTitle")}</h1>

      {state === "loading" && (
        <p className="phone-upload-status">
          <Spinner size={18} label={t("loading")} /> {t("loading")}
        </p>
      )}

      {state === "invalid" && <p className="phone-upload-box phone-upload-box-error">{t("phoneUploadInvalid")}</p>}

      {session && state !== "loading" && state !== "invalid" && (
        <>
          <p className="phone-upload-lead">
            {isTypePlate ? t("phoneUploadLeadTypePlate") : t("phoneUploadLeadPhotos")}
            {session.label && <strong className="phone-upload-label">{session.label}</strong>}
          </p>

          {previewUrl && <img className="phone-upload-preview" src={previewUrl} alt="" />}

          {state === "uploading" && (
            <p className="phone-upload-status" aria-live="polite">
              <Spinner size={18} label={t("phoneUploadSending")} /> {t("phoneUploadSending")}
            </p>
          )}

          {state === "sent" && (
            <div className="phone-upload-box phone-upload-box-success" role="status">
              <CheckCircle2 size={20} />
              <div>
                <strong>
                  {isTypePlate ? t("phoneUploadSentTypePlate") : t("phoneUploadSentPhotos", { count: sentCount })}
                </strong>
                {isTypePlate && readText && <div>{t("typePlateDone", { text: readText })}</div>}
                {isTypePlate && !readText && result?.readingStatus !== "none" && <div>{t("typePlateNothing")}</div>}
              </div>
            </div>
          )}

          {state === "failed" && (
            <p className="phone-upload-box phone-upload-box-error" role="alert">
              {t("phoneUploadFailed")}
            </p>
          )}

          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              void send(file);
            }}
          />
          <button
            type="button"
            className="phone-upload-btn"
            disabled={state === "uploading"}
            onClick={() => inputRef.current?.click()}
          >
            <Camera size={22} />{" "}
            {state === "sent" || state === "failed"
              ? isTypePlate
                ? t("phoneUploadRetake")
                : t("phoneUploadAnother")
              : t("phoneUploadTake")}
          </button>

          {state === "sent" && isTypePlate && <p className="phone-upload-hint">{t("phoneUploadCloseHint")}</p>}
        </>
      )}
    </main>
  );
}
