import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const BACKEND_ROOT = path.resolve(__dirname, "..", "..");
export const APP_ROOT = path.resolve(BACKEND_ROOT, "..");

export const ENV = {
  PORT: Number(process.env.BACKEND_PORT || process.env.PORT || 4000),
  HOST: process.env.HOST || "0.0.0.0",
  CORS_ORIGIN: process.env.CORS_ORIGIN || "*",
  SUPABASE_URL: process.env.SUPABASE_URL || "",
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  DATABASE_URL: process.env.DATABASE_URL || "",
  ADMIN_USER: process.env.ADMIN_USER || "admin",
  ADMIN_PASS: process.env.ADMIN_PASS || "",
  DATA_DIR: path.resolve(process.env.DATA_DIR || path.join(APP_ROOT, "data")),
  PUBLIC_DIR: path.resolve(process.env.PUBLIC_DIR || path.join(APP_ROOT, "public")),
  STORAGE_FILE: path.resolve(
    process.env.STORAGE_FILE || path.join(BACKEND_ROOT, "storage", "progress_db.json")
  ),
  DIALOGUE_PACKS_FILE: path.resolve(
    process.env.DIALOGUE_PACKS_FILE || path.join(BACKEND_ROOT, "storage", "dialogue_packs.json")
  ),
  BUG_REPORTS_FILE: path.resolve(
    process.env.BUG_REPORTS_FILE || path.join(BACKEND_ROOT, "storage", "bug_reports.json")
  ),
};
