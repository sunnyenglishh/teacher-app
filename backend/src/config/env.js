import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveJsonStorePath } from "./storagePath.js";

import { parseAllowedOrigins } from "../middleware/security.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const BACKEND_ROOT = path.resolve(__dirname, "..", "..");
export const APP_ROOT = path.resolve(BACKEND_ROOT, "..");

export const ENV = {
  PORT: Number(process.env.BACKEND_PORT || process.env.PORT || 4000),
  HOST: process.env.HOST || "0.0.0.0",
  ALLOWED_ORIGINS: parseAllowedOrigins(process.env.CORS_ORIGINS || process.env.CORS_ORIGIN || ""),
  MAX_BODY_BYTES: Number(process.env.MAX_BODY_BYTES || 100_000),
  REQUEST_TIMEOUT_MS: Number(process.env.REQUEST_TIMEOUT_MS || 15_000),
  SUPABASE_URL: process.env.SUPABASE_URL || "",
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  DATABASE_URL: process.env.DATABASE_URL || "",
  ADMIN_USER: process.env.ADMIN_USER || "",
  ADMIN_PASS: process.env.ADMIN_PASS || "",
  DATA_DIR: path.resolve(process.env.DATA_DIR || path.join(APP_ROOT, "data")),
  PUBLIC_DIR: path.resolve(process.env.PUBLIC_DIR || path.join(APP_ROOT, "public")),
  STORAGE_FILE: resolveJsonStorePath(process.env.STORAGE_FILE, "progress_db.json"),
  DIALOGUE_PACKS_FILE: resolveJsonStorePath(process.env.DIALOGUE_PACKS_FILE, "dialogue_packs.json"),
  BUG_REPORTS_FILE: resolveJsonStorePath(process.env.BUG_REPORTS_FILE, "bug_reports.json"),
};
