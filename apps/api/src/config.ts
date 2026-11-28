import dotenv from "dotenv";
import path from "node:path";

dotenv.config();

export const config = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? "development",
  databaseUrl: process.env.DATABASE_URL ?? "",
  jwtSecret: process.env.JWT_SECRET ?? "change-this-in-production",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "30d",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  photoStorageDir: path.resolve(process.env.PHOTO_STORAGE_DIR ?? "./storage/photos"),
  publicBaseUrl: process.env.PUBLIC_BASE_URL ?? "http://localhost:5173",
  printSpoolDir: path.resolve(process.env.PRINT_SPOOL_DIR ?? "./storage/print-spool"),
  defaultPrinterMode: process.env.DEFAULT_PRINTER_MODE ?? "spool",
  systemPrinterName: process.env.SYSTEM_PRINTER_NAME ?? "",
  printRelayUrl: process.env.PRINT_RELAY_URL ?? "",
  printRelayToken: process.env.PRINT_RELAY_TOKEN ?? "",
  printRelayTimeoutMs: Number(process.env.PRINT_RELAY_TIMEOUT_MS ?? 10000),
  smtpHost: process.env.SMTP_HOST ?? "",
  smtpPort: Number(process.env.SMTP_PORT ?? 587),
  smtpSecure: String(process.env.SMTP_SECURE ?? "false").toLowerCase() === "true",
  smtpUser: process.env.SMTP_USER ?? "",
  smtpPass: process.env.SMTP_PASS ?? "",
  smtpFrom: process.env.SMTP_FROM ?? "",
  anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? "",
  translationModel: process.env.TRANSLATION_MODEL ?? "claude-haiku-5-5",
  translationTimeoutMs: Number(process.env.TRANSLATION_TIMEOUT_MS ?? 15000),
  // AI repair research (web search). Off unless RESEARCH_ENABLED=true and ANTHROPIC_API_KEY is set.
  researchEnabled: String(process.env.RESEARCH_ENABLED ?? "false").toLowerCase() === "true",
  researchModel: process.env.RESEARCH_MODEL ?? "claude-sonnet-5-5",
  researchWebSearchTool: process.env.RESEARCH_WEB_SEARCH_TOOL ?? "web_search_20250305",
  researchMaxSearches: Number(process.env.RESEARCH_MAX_SEARCHES ?? 5),
  researchTimeoutMs: Number(process.env.RESEARCH_TIMEOUT_MS ?? 240000),
  researchConcurrency: Number(process.env.RESEARCH_CONCURRENCY ?? 2),
  // Intake helpers at the counter (type-plate photo reading, follow-up questions). On when research is on.
  intakeAssistModel: process.env.INTAKE_ASSIST_MODEL ?? "claude-haiku-5-5",
  intakeAssistTimeoutMs: Number(process.env.INTAKE_ASSIST_TIMEOUT_MS ?? 20000),
};
