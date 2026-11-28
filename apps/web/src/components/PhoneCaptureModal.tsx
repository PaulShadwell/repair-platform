import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import QRCode from "qrcode";
import { CheckCircle2 } from "lucide-react";
import { Modal } from "./Modal";
import { Spinner } from "./Spinner";
import { api } from "../api";
import type { TypePlateReading } from "../types";

const POLL_INTERVAL_MS = 2000;

type SessionStatus = {
  uploadCount: number;
  hasPhoto: boolean;
  reading: TypePlateReading | null;
  readingStatus: "none" | "done" | "failed";
};

type PhoneCaptureModalProps = {
  open: boolean;
  onClose: () => void;
  /** TYPE_PLATE: one photo for the intake form. REPAIR_PHOTOS: photos saved straight on a repair. */
  kind: "TYPE_PLATE" | "REPAIR_PHOTOS";
  repairId?: string;
  onTypePlatePhoto?: (file: File, reading: TypePlateReading | null, readingStatus: SessionStatus["readingStatus"]) => void;
  onPhotosAdded?: () => void;
};

/**
 * Shows a QR code that turns the volunteer's own phone into the camera for this laptop.
 * The phone needs no login: the code is valid for a few minutes and only allows this upload.
 */
export function PhoneCaptureModal({ open, onClose, kind, repairId, onTypePlatePhoto, onPhotosAdded }: PhoneCaptureModalProps) {
  const { t } = useTranslation();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [phoneUrl, setPhoneUrl] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "expired" | "error">("loading");
  const [received, setReceived] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const callbacks = useRef({ onClose, onTypePlatePhoto, onPhotosAdded });
  callbacks.current = { onClose, onTypePlatePhoto, onPhotosAdded };

  const isLocalhost = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);

  // Open a session and draw the QR code whenever the dialog opens (or a new code is requested).
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let createdId: string | null = null;
    setState("loading");
    setSessionId(null);
    setQrDataUrl(null);
    setReceived(0);

    async function start(): Promise<void> {
      try {
        const response = await api.post<{ id: string; token: string }>("/repairs/phone-session", { kind, repairId });
        createdId = response.data.id;
        if (cancelled) {
          void api.delete(`/repairs/phone-session/${createdId}`).catch(() => undefined);
          return;
        }
        const url = `${window.location.origin}/p/${response.data.token}`;
        const dataUrl = await QRCode.toDataURL(url, { width: 280, margin: 1, errorCorrectionLevel: "M" });
        if (cancelled) return;
        setSessionId(createdId);
        setQrDataUrl(dataUrl);
        setPhoneUrl(url);
        setState("ready");
      } catch {
        if (!cancelled) setState("error");
      }
    }
    void start();

    return () => {
      cancelled = true;
      if (createdId) void api.delete(`/repairs/phone-session/${createdId}`).catch(() => undefined);
    };
  }, [open, kind, repairId, attempt]);

  // Wait for the phone.
  useEffect(() => {
    if (!open || !sessionId || state !== "ready") return;
    let cancelled = false;
    let busy = false;
    let seen = 0;

    async function poll(): Promise<void> {
      if (busy) return;
      busy = true;
      try {
        const response = await api.get<SessionStatus>(`/repairs/phone-session/${sessionId}`);
        if (cancelled) return;
        const status = response.data;
        if (status.uploadCount <= seen) return;
        seen = status.uploadCount;
        setReceived(seen);
        if (kind === "REPAIR_PHOTOS") {
          callbacks.current.onPhotosAdded?.();
          return;
        }
        if (!status.hasPhoto) return;
        const photo = await api.get<Blob>(`/repairs/phone-session/${sessionId}/photo`, { responseType: "blob" });
        if (cancelled) return;
        const file = new File([photo.data], "typenschild.jpg", { type: photo.data.type || "image/jpeg" });
        callbacks.current.onTypePlatePhoto?.(file, status.reading, status.readingStatus);
        callbacks.current.onClose();
      } catch (error) {
        const code = (error as { response?: { status?: number } }).response?.status;
        if (!cancelled && code === 404) setState("expired");
      } finally {
        busy = false;
      }
    }

    const timer = window.setInterval(() => void poll(), POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [open, sessionId, state, kind]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("phoneCaptureTitle")}
      className="phone-capture-modal"
      closeOnOverlayClick={false}
      actions={<button onClick={onClose}>{kind === "REPAIR_PHOTOS" && received > 0 ? t("phoneCaptureDone") : t("cancel")}</button>}
    >
      {state === "loading" && (
        <p className="phone-capture-status">
          <Spinner size={16} label={t("loading")} /> {t("loading")}
        </p>
      )}
      {state === "error" && <p className="message error">{t("phoneCaptureError")}</p>}
      {state === "expired" && (
        <>
          <p>{t("phoneCaptureExpired")}</p>
          <button type="button" onClick={() => setAttempt((value) => value + 1)}>
            {t("phoneCaptureNewCode")}
          </button>
        </>
      )}
      {state === "ready" && qrDataUrl && (
        <>
          <ol className="phone-capture-steps">
            <li>{t("phoneCaptureStep1")}</li>
            <li>{kind === "TYPE_PLATE" ? t("phoneCaptureStep2TypePlate") : t("phoneCaptureStep2Photos")}</li>
          </ol>
          <img className="phone-capture-qr" src={qrDataUrl} alt={t("phoneCaptureQrAlt")} width={280} height={280} />
          <p className="phone-capture-status" aria-live="polite">
            {received > 0 ? (
              <>
                <CheckCircle2 size={16} /> {t("phoneCaptureReceived", { count: received })}
              </>
            ) : (
              <>
                <Spinner size={14} label={t("phoneCaptureWaiting")} /> {t("phoneCaptureWaiting")}
              </>
            )}
          </p>
          {isLocalhost && (
            <p className="field-help">
              {t("phoneCaptureLocalhost")}{" "}
              {phoneUrl && (
                <a href={phoneUrl} target="_blank" rel="noopener noreferrer">
                  {t("phoneCaptureOpenHere")}
                </a>
              )}
            </p>
          )}
        </>
      )}
    </Modal>
  );
}
