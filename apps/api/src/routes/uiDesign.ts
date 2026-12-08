import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { requireAuth } from "../middleware/auth.js";
import type { AuthenticatedRequest } from "../types.js";
import { isAdmin } from "../services/rbac.js";

// "Try the new design" switch.
//  - Café level (SiteSetting "uiDesignMode"): off | optin | default | forced
//      off     -> everybody sees the classic design, no switch shown
//      optin   -> classic by default, each user may switch to the new design
//      default -> new design by default, each user may switch back
//      forced  -> new design for everybody, no switch shown
//  - User level (User.uiDesign): "metro" | "classic" | null (follow the café default)
// Kept in its own route (not in /auth/me) so a problem here can never block a login.

export const uiDesignRouter = Router();

const MODE_KEY = "uiDesignMode";
const MODES = ["off", "optin", "default", "forced"] as const;
type Mode = (typeof MODES)[number];

async function readMode(): Promise<Mode> {
  const row = await prisma.siteSetting.findUnique({ where: { key: MODE_KEY } });
  return (MODES as readonly string[]).includes(row?.value ?? "") ? (row!.value as Mode) : "off";
}

uiDesignRouter.use(requireAuth);

uiDesignRouter.get("/", async (req: AuthenticatedRequest, res) => {
  const [mode, user] = await Promise.all([
    readMode(),
    prisma.user.findUnique({ where: { id: req.user!.id }, select: { uiDesign: true } }),
  ]);
  const preference = user?.uiDesign === "metro" || user?.uiDesign === "classic" ? user.uiDesign : null;
  res.json({ mode, preference });
});

const preferenceSchema = z.object({ design: z.enum(["metro", "classic"]) });

uiDesignRouter.put("/preference", async (req: AuthenticatedRequest, res) => {
  const parsed = preferenceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid payload" });
    return;
  }
  await prisma.user.update({ where: { id: req.user!.id }, data: { uiDesign: parsed.data.design } });
  res.json({ mode: await readMode(), preference: parsed.data.design });
});

const modeSchema = z.object({ mode: z.enum(MODES) });

uiDesignRouter.put("/mode", async (req: AuthenticatedRequest, res) => {
  if (!isAdmin(req.user!.roles)) {
    res.status(403).json({ message: "Forbidden" });
    return;
  }
  const parsed = modeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid payload" });
    return;
  }
  await prisma.siteSetting.upsert({
    where: { key: MODE_KEY },
    create: { key: MODE_KEY, value: parsed.data.mode },
    update: { value: parsed.data.mode },
  });
  const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { uiDesign: true } });
  const preference = user?.uiDesign === "metro" || user?.uiDesign === "classic" ? user.uiDesign : null;
  res.json({ mode: parsed.data.mode, preference });
});
