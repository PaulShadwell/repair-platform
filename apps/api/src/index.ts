import fs from "node:fs/promises";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { config } from "./config.js";
import { prisma } from "./prisma.js";
import { errorHandler } from "./middleware/error.js";
import { authRouter } from "./routes/auth.js";
import { repairsRouter } from "./routes/repairs.js";
import { usersRouter } from "./routes/users.js";
import { printersRouter } from "./routes/printers.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { printAgentRouter } from "./routes/printAgent.js";
import { profileRouter } from "./routes/profile.js";
import { customersRouter } from "./routes/customers.js";
import { brandingRouter } from "./routes/branding.js";
import { suppliersRouter } from "./routes/suppliers.js";
import { inventoryRouter } from "./routes/inventory.js";
import { repairMaterialsRouter } from "./routes/repairMaterials.js";
import { feedbackRouter } from "./routes/feedback.js";
import { analyticsRouter } from "./routes/analytics.js";
import { phoneUploadRouter } from "./routes/phoneUpload.js";
import { uiDesignRouter } from "./routes/uiDesign.js";
import { ensureStoragePaths } from "./services/storage.js";
import { failInterruptedResearch } from "./services/research.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: "5mb" }));
app.use(morgan("dev"));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", authRouter);
app.use("/api/repairs", repairsRouter);
app.use("/api/users", usersRouter);
app.use("/api/printers", printersRouter);
app.use("/api/print-agent", printAgentRouter);
app.use("/api/profile", profileRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/customers", customersRouter);
app.use("/api/branding", brandingRouter);
app.use("/api/suppliers", suppliersRouter);
app.use("/api/inventory", inventoryRouter);
app.use("/api/repairs/:repairId/materials", repairMaterialsRouter);
app.use("/api/feedback", feedbackRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/phone-upload", phoneUploadRouter);
app.use("/api/ui-design", uiDesignRouter);
app.use(errorHandler);

async function ensureBootstrapData(): Promise<void> {
  await prisma.role.upsert({ where: { key: "ADMIN" }, update: {}, create: { key: "ADMIN" } });
  await prisma.role.upsert({ where: { key: "POS_USER" }, update: {}, create: { key: "POS_USER" } });
  await prisma.role.upsert({ where: { key: "SUPERVISOR" }, update: {}, create: { key: "SUPERVISOR" } });
  await prisma.role.upsert({ where: { key: "REPAIRER" }, update: {}, create: { key: "REPAIRER" } });
  await fs.mkdir(config.photoStorageDir, { recursive: true });
  await fs.mkdir(config.printSpoolDir, { recursive: true });
}

async function main(): Promise<void> {
  await ensureStoragePaths();
  await ensureBootstrapData();
  await failInterruptedResearch();
  app.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`API listening on http://localhost:${config.port}`);
  });
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error(error);
  process.exit(1);
});
