import { Router } from "express";
import { z } from "zod";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { prisma } from "../prisma.js";
import { requireAuth } from "../middleware/auth.js";
import type { AuthenticatedRequest } from "../types.js";
import { isAdmin } from "../services/rbac.js";
import { config } from "../config.js";

export const brandingRouter = Router();

const BRANDING_KEYS = ["appName", "logoKey"] as const;
const LOGO_DIR = path.join(config.photoStorageDir, "_branding");
const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const DEFAULT_APP_NAME = "Repair Platform";
// Bundled fallback used for the site icons while no custom logo is set (src/routes or dist/routes -> ../../assets)
const DEFAULT_LOGO_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../assets/default-logo.png",
);

// ---- Site icons (favicon, home-screen icon, web app manifest) ----
// Rendered from the admin's logo so browser tab, bookmarks and "Add to Home Screen" match the branding.
const ICON_SIZES = [32, 180, 192, 512] as const;
const ICON_BACKGROUND = "#ffffff";
const iconCache = new Map<string, Buffer>();

type LogoSource = { filePath: string; version: string };

async function resolveLogoSource(): Promise<LogoSource> {
  const row = await prisma.siteSetting.findUnique({ where: { key: "logoKey" } });
  if (row) {
    const filePath = path.join(LOGO_DIR, row.value);
    try {
      const stat = await fs.stat(filePath);
      return { filePath, version: String(Math.round(stat.mtimeMs)) };
    } catch { /* fall through to the default logo */ }
  }
  return { filePath: DEFAULT_LOGO_PATH, version: "default" };
}

async function drawIcon(filePath: string, size: number, maskable: boolean): Promise<Buffer> {
  const image = await loadImage(await fs.readFile(filePath));
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = ICON_BACKGROUND;
  ctx.fillRect(0, 0, size, size);
  // Maskable icons get cropped to a circle/squircle by Android, so keep the logo inside the safe zone.
  const box = size * (maskable ? 0.66 : 0.9);
  const scale = Math.min(box / image.width, box / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  ctx.drawImage(image, (size - w) / 2, (size - h) / 2, w, h);
  return canvas.toBuffer("image/png");
}

async function renderIcon(size: number, maskable: boolean): Promise<Buffer> {
  const source = await resolveLogoSource();
  const cacheKey = `${source.version}:${size}:${maskable ? "m" : "a"}`;
  const cached = iconCache.get(cacheKey);
  if (cached) return cached;
  let png: Buffer;
  try {
    png = await drawIcon(source.filePath, size, maskable);
  } catch {
    // Unreadable custom logo (e.g. an SVG without dimensions): fall back to the bundled one
    png = await drawIcon(DEFAULT_LOGO_PATH, size, maskable);
  }
  iconCache.set(cacheKey, png);
  return png;
}

brandingRouter.get("/", async (_req, res) => {
  const rows = await prisma.siteSetting.findMany({
    where: { key: { in: [...BRANDING_KEYS] } },
  });
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;
  res.json(map);
});

brandingRouter.get("/logo", async (_req, res) => {
  const row = await prisma.siteSetting.findUnique({ where: { key: "logoKey" } });
  if (!row) {
    res.status(404).json({ message: "No custom logo" });
    return;
  }
  const filePath = path.join(LOGO_DIR, row.value);
  try {
    await fs.access(filePath);
  } catch {
    res.status(404).json({ message: "Logo file missing" });
    return;
  }
  const ext = path.extname(row.value).toLowerCase();
  const mime =
    ext === ".svg" ? "image/svg+xml" :
    ext === ".png" ? "image/png" :
    ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" :
    ext === ".webp" ? "image/webp" :
    ext === ".gif" ? "image/gif" :
    "application/octet-stream";
  res.setHeader("Content-Type", mime);
  res.setHeader("Cache-Control", "public, max-age=3600");
  const data = await fs.readFile(filePath);
  res.send(data);
});

// e.g. /icon/32.png, /icon/180.png, /icon/maskable-512.png
brandingRouter.get("/icon/:file", async (req, res) => {
  const match = /^(maskable-)?(\d+)\.png$/.exec(String(req.params.file));
  const size = match ? Number(match[2]) : NaN;
  if (!match || !(ICON_SIZES as readonly number[]).includes(size)) {
    res.status(404).json({ message: "Unknown icon" });
    return;
  }
  const png = await renderIcon(size, Boolean(match[1]));
  res.setHeader("Content-Type", "image/png");
  // Short cache: a new logo shows up within minutes; the manifest also versions its icon URLs
  res.setHeader("Cache-Control", "public, max-age=300");
  res.send(png);
});

brandingRouter.get("/manifest.webmanifest", async (_req, res) => {
  const nameRow = await prisma.siteSetting.findUnique({ where: { key: "appName" } });
  const name = nameRow?.value?.trim() || DEFAULT_APP_NAME;
  const { version } = await resolveLogoSource();
  const icon = (file: string) => `/api/branding/icon/${file}?v=${version}`;
  res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache");
  res.json({
    name,
    short_name: name,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: ICON_BACKGROUND,
    theme_color: ICON_BACKGROUND,
    icons: [
      { src: icon("192.png"), sizes: "192x192", type: "image/png", purpose: "any" },
      { src: icon("512.png"), sizes: "512x512", type: "image/png", purpose: "any" },
      { src: icon("maskable-512.png"), sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  });
});

const updateSchema = z.object({
  appName: z.string().min(1).max(100).optional(),
});

brandingRouter.put("/", requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!isAdmin(req.user!.roles)) {
    res.status(403).json({ message: "Forbidden" });
    return;
  }
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid payload" });
    return;
  }
  const updates: { key: string; value: string }[] = [];
  if (parsed.data.appName !== undefined) {
    updates.push({ key: "appName", value: parsed.data.appName });
  }
  for (const u of updates) {
    await prisma.siteSetting.upsert({
      where: { key: u.key },
      create: { key: u.key, value: u.value },
      update: { value: u.value },
    });
  }
  const rows = await prisma.siteSetting.findMany({
    where: { key: { in: [...BRANDING_KEYS] } },
  });
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;
  res.json(map);
});

brandingRouter.post("/logo", requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!isAdmin(req.user!.roles)) {
    res.status(403).json({ message: "Forbidden" });
    return;
  }

  const contentType = req.headers["content-type"] ?? "";
  if (!contentType.startsWith("image/")) {
    res.status(400).json({ message: "Content-Type must be an image/*" });
    return;
  }

  const chunks: Buffer[] = [];
  let totalSize = 0;

  for await (const chunk of req) {
    totalSize += (chunk as Buffer).length;
    if (totalSize > MAX_LOGO_BYTES) {
      res.status(413).json({ message: "Logo too large (max 2 MB)" });
      return;
    }
    chunks.push(chunk as Buffer);
  }

  const buffer = Buffer.concat(chunks);
  if (buffer.length === 0) {
    res.status(400).json({ message: "Empty body" });
    return;
  }

  const extMap: Record<string, string> = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/svg+xml": ".svg",
    "image/webp": ".webp",
    "image/gif": ".gif",
  };
  const ext = extMap[contentType] ?? ".png";
  const filename = `logo${ext}`;

  await fs.mkdir(LOGO_DIR, { recursive: true });

  const prev = await prisma.siteSetting.findUnique({ where: { key: "logoKey" } });
  if (prev) {
    try {
      await fs.unlink(path.join(LOGO_DIR, prev.value));
    } catch { /* ignore */ }
  }

  await fs.writeFile(path.join(LOGO_DIR, filename), buffer);
  iconCache.clear();

  await prisma.siteSetting.upsert({
    where: { key: "logoKey" },
    create: { key: "logoKey", value: filename },
    update: { value: filename },
  });

  res.json({ logoKey: filename });
});

brandingRouter.delete("/logo", requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!isAdmin(req.user!.roles)) {
    res.status(403).json({ message: "Forbidden" });
    return;
  }
  const row = await prisma.siteSetting.findUnique({ where: { key: "logoKey" } });
  if (row) {
    try {
      await fs.unlink(path.join(LOGO_DIR, row.value));
    } catch { /* ignore */ }
    await prisma.siteSetting.delete({ where: { key: "logoKey" } });
  }
  iconCache.clear();
  res.json({ ok: true });
});
