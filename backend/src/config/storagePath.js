import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const LOCAL_STORAGE_DIR = path.join(BACKEND_ROOT, "storage");
const TMP_STORAGE_DIR = path.join(os.tmpdir(), "teacher-app-backend-storage");

function dirIsWritable(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, `.write_probe_${process.pid}`);
    fs.writeFileSync(probe, "ok");
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

/**
 * JSON stores default to backend/storage locally.
 * On Vercel (or any read-only checkout) that folder cannot be written, so fall back to /tmp.
 * Explicit STORAGE_FILE / DIALOGUE_PACKS_FILE / BUG_REPORTS_FILE still win.
 */
export function resolveJsonStorePath(envValue, fileName) {
  if (envValue) return path.resolve(envValue);
  if (process.env.VERCEL || !dirIsWritable(LOCAL_STORAGE_DIR)) {
    try {
      fs.mkdirSync(TMP_STORAGE_DIR, { recursive: true });
    } catch {
      // Import must not throw; stores also skip failed writes.
    }
    return path.join(TMP_STORAGE_DIR, fileName);
  }
  return path.join(LOCAL_STORAGE_DIR, fileName);
}
