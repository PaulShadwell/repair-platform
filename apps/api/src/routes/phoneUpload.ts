/**
 * Public endpoints for the phone that scanned a QR code (see services/phoneSessions.ts).
 * No login: the random, short-lived token in the URL is the credential, and all it allows is
 * uploading photos for the purpose the logged-in user opened the session for.
 */
import path from "node:path";
import { Router } from "express";
import multer from "multer";
import prismaClientPackage from "@prisma/client";
import { prisma } from "../prisma.js";
import { storePhoto } from "../services/storage.js";
import { isIntakeAssistEnabled, readTypePlate } from "../services/intakeAssist.js";
import { getPhoneSessionByToken, registerUploadAttempt } from "../services/phoneSessions.js";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const AI_IMAGE_LIMIT_BYTES = 5 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});

export const phoneUploadRouter = Router();

phoneUploadRouter.get("/:token", (req, res) => {
  const session = getPhoneSessionByToken(String(req.params.token));
  if (!session) {
    res.status(404).json({ message: "This code is no longer valid" });
    return;
  }
  res.json({ kind: session.kind, label: session.label, expiresAt: new Date(session.expiresAt).toISOString() });
});

phoneUploadRouter.post("/:token/photo", upload.single("photo"), async (req, res) => {
  const session = getPhoneSessionByToken(String(req.params.token));
  if (!session) {
    res.status(404).json({ message: "This code is no longer valid" });
    return;
  }
  const file = req.file;
  if (!file || !ALLOWED_TYPES.has(file.mimetype)) {
    res.status(400).json({ message: "A JPEG, PNG or WebP photo is required" });
    return;
  }
  if (!registerUploadAttempt(session)) {
    res.status(429).json({ message: "Too many photos for this code" });
    return;
  }

  if (session.kind === "TYPE_PLATE") {
    let reading: typeof session.reading = null;
    let readingStatus: typeof session.readingStatus = "none";
    if (isIntakeAssistEnabled() && file.size <= AI_IMAGE_LIMIT_BYTES) {
      try {
        reading = await readTypePlate(file.buffer, file.mimetype);
        readingStatus = "done";
      } catch (error) {
        console.warn(`[phone-upload] type plate: ${(error as Error).message}`);
        readingStatus = "failed";
      }
    }
    // Publish photo and reading together, so the laptop never collects a photo that is still being read.
    session.photo = { buffer: file.buffer, mimeType: file.mimetype };
    session.reading = reading;
    session.readingStatus = readingStatus;
    session.uploadCount += 1;
    res.status(201).json({ kind: session.kind, reading: session.reading, readingStatus: session.readingStatus });
    return;
  }

  // REPAIR_PHOTOS: store straight on the repair, in the name of the user who opened the session.
  const repair = session.repairId
    ? await prisma.repair.findUnique({ where: { id: session.repairId }, select: { id: true } })
    : null;
  if (!repair) {
    res.status(404).json({ message: "Repair not found" });
    return;
  }
  const extension = path.extname(file.originalname).replace(".", "") || "jpg";
  const stored = await storePhoto(file.buffer, extension);
  const photo = await prisma.repairPhoto.create({
    data: {
      repairId: repair.id,
      storageKey: stored.storageKey,
      originalFileName: file.originalname || "phone-photo.jpg",
      mimeType: file.mimetype,
      checksum: stored.checksum,
      createdByUserId: session.userId,
    },
  });
  await prisma.repairChangeHistory.create({
    data: {
      repairId: repair.id,
      changedById: session.userId,
      changeType: "PHOTO_ADD",
      changedFields: ["photos"],
      nextData: {
        addedPhotoIds: [photo.id],
        addedFileNames: [photo.originalFileName],
        via: "phone",
      } as prismaClientPackage.Prisma.InputJsonValue,
    },
  });
  session.uploadCount += 1;
  res.status(201).json({ kind: session.kind, uploadCount: session.uploadCount });
});
