/**
 * Short-lived "use your phone as the camera" sessions.
 *
 * A logged-in user (usually at a POS laptop) opens a session and gets a random token that is
 * shown as a QR code. Whoever scans it can upload photos for exactly that purpose for a few
 * minutes, without logging in on the phone:
 *
 * - TYPE_PLATE: one photo for the intake form of a repair that does not exist yet. The photo
 *   (and what the AI read from it) waits here until the laptop collects it.
 * - REPAIR_PHOTOS: photos that are stored straight on an existing repair.
 *
 * Sessions live in memory only (one API process per café): a restart simply means scanning a
 * fresh code. Nothing but the upload is possible with a token, and it reveals no customer data.
 */
import { randomBytes, randomUUID } from "node:crypto";
import type { TypePlateReading } from "./intakeAssist.js";

export const PHONE_SESSION_TTL_MS = 15 * 60 * 1000;
const MAX_SESSIONS = 100;
const MAX_UPLOADS_PER_SESSION = 15;
const MAX_ATTEMPTS_PER_SESSION = 40;

export type PhoneSessionKind = "TYPE_PLATE" | "REPAIR_PHOTOS";

export type PhoneSession = {
  id: string;
  token: string;
  kind: PhoneSessionKind;
  userId: string;
  repairId: string | null;
  label: string;
  expiresAt: number;
  /** Photos fully received and processed. The laptop watches this number. */
  uploadCount: number;
  attempts: number;
  // TYPE_PLATE only
  photo: { buffer: Buffer; mimeType: string } | null;
  reading: TypePlateReading | null;
  readingStatus: "none" | "done" | "failed";
};

const byId = new Map<string, PhoneSession>();
const byToken = new Map<string, PhoneSession>();

function remove(session: PhoneSession): void {
  byId.delete(session.id);
  byToken.delete(session.token);
}

function sweep(): void {
  const now = Date.now();
  for (const session of byId.values()) {
    if (session.expiresAt <= now) remove(session);
  }
  // Hard cap: drop the oldest sessions first (Map keeps insertion order).
  while (byId.size >= MAX_SESSIONS) {
    const oldest = byId.values().next().value;
    if (!oldest) break;
    remove(oldest);
  }
}

export function createPhoneSession(options: {
  kind: PhoneSessionKind;
  userId: string;
  repairId?: string | null;
  label?: string;
}): PhoneSession {
  sweep();
  const session: PhoneSession = {
    id: randomUUID(),
    token: randomBytes(24).toString("base64url"),
    kind: options.kind,
    userId: options.userId,
    repairId: options.repairId ?? null,
    label: (options.label ?? "").slice(0, 120),
    expiresAt: Date.now() + PHONE_SESSION_TTL_MS,
    uploadCount: 0,
    attempts: 0,
    photo: null,
    reading: null,
    readingStatus: "none",
  };
  byId.set(session.id, session);
  byToken.set(session.token, session);
  return session;
}

function alive(session: PhoneSession | undefined): PhoneSession | null {
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    remove(session);
    return null;
  }
  return session;
}

/** For the logged-in owner (laptop side). */
export function getPhoneSessionForUser(id: string, userId: string): PhoneSession | null {
  const session = alive(byId.get(id));
  return session && session.userId === userId ? session : null;
}

/** For the phone: the token from the QR code is the only credential. */
export function getPhoneSessionByToken(token: string): PhoneSession | null {
  return alive(byToken.get(token));
}

/** Counts an upload attempt and says whether it may go ahead. */
export function registerUploadAttempt(session: PhoneSession): boolean {
  session.attempts += 1;
  return session.uploadCount < MAX_UPLOADS_PER_SESSION && session.attempts <= MAX_ATTEMPTS_PER_SESSION;
}

export function closePhoneSession(id: string, userId: string): void {
  const session = byId.get(id);
  if (session && session.userId === userId) remove(session);
}
