import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ENV } from "../config/env.js";
import { getSupabaseClient } from "../config/supabase.js";

export const VALID_REPORT_CATEGORIES = new Set(["audio", "3d", "question", "slate", "other"]);
export const VALID_REPORT_STATUSES = new Set(["open", "resolved"]);
const VALID_LANGS = new Set(["hi", "en"]);
const MAX_STORED_REPORTS = 1000;

function cleanText(val, maxLen) {
  if (val === null || val === undefined) return "";
  return String(val)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLen);
}

function makeReportId() {
  const rand = crypto.randomBytes(3).toString("hex");
  return `br_${Date.now().toString(36)}_${rand}`;
}

export class BugReportStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.reports = this._loadOrInit();
  }

  _loadOrInit() {
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, "utf-8"));
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {
      // Fall through to safe initialization
    }
    try {
      this._writeData([]);
    } catch {
      // Read-only host: keep an empty in-memory list instead of crashing import.
    }
    return [];
  }

  _writeData(data) {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf-8");
    fs.renameSync(tmp, this.filePath);
  }

  _write() {
    try {
      this._writeData(this.reports);
    } catch {
      // Keep the in-memory list if the JSON file cannot be written.
    }
  }

  listAll({ status = "", category = "" } = {}) {
    const sFilter = String(status || "").trim().toLowerCase();
    const cFilter = String(category || "").trim().toLowerCase();
    return this.reports
      .filter((r) => (!sFilter || r.status === sFilter) && (!cFilter || r.category === cFilter))
      .slice()
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === "open" ? -1 : 1;
        return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
      });
  }

  countOpen() {
    return this.reports.filter((r) => r.status === "open").length;
  }

  createReport(payload = {}) {
    const category = cleanText(payload.category, 20).toLowerCase();
    if (!VALID_REPORT_CATEGORIES.has(category)) {
      return {
        ok: false,
        error: "Invalid category. Must be one of: audio, 3d, question, slate, other.",
      };
    }

    const message = cleanText(payload.message, 500);
    if (message.length < 2) {
      return {
        ok: false,
        error: "Message is required (2-500 characters).",
      };
    }

    const rawLang = cleanText(payload.lang, 8).toLowerCase();
    const lang = VALID_LANGS.has(rawLang) ? rawLang : "hi";
    const teacher = cleanText(payload.teacher, 40) || "unknown";
    const questionIdRaw = cleanText(payload.questionId, 40);
    const questionId = questionIdRaw || null;
    const screen = cleanText(payload.screen, 40) || "unknown";
    const appVersion = cleanText(payload.appVersion, 32) || "0.1.0";

    const city = cleanText(payload.city, 64) || null;
    const region = cleanText(payload.region, 32) || null;
    const country = cleanText(payload.country, 16) || null;

    const record = {
      id: makeReportId(),
      createdAt: new Date().toISOString(),
      category,
      message,
      teacher,
      lang,
      questionId,
      screen,
      appVersion,
      city,
      region,
      country,
      status: "open",
    };

    this.reports.unshift(record);
    if (this.reports.length > MAX_STORED_REPORTS) {
      this.reports = this.reports.slice(0, MAX_STORED_REPORTS);
    }
    this._write();

    // Best-effort sync to Supabase PostgreSQL so mobile & web reports share one DB
    const sb = getSupabaseClient();
    if (sb) {
      sb.from("bug_reports")
        .upsert({
          id: record.id,
          created_at: record.createdAt,
          category: record.category,
          message: record.message,
          teacher: record.teacher,
          lang: record.lang,
          question_id: record.questionId,
          screen: record.screen,
          app_version: record.appVersion,
          city: record.city,
          region: record.region,
          country: record.country,
          status: record.status,
        })
        .then(() => {})
        .catch(() => {});
    }

    return { ok: true, report: record };
  }

  resolveReport(id, nextStatus = "resolved") {
    const cleanId = cleanText(id, 64);
    const status = cleanText(nextStatus || "resolved", 16).toLowerCase();
    if (!cleanId) {
      return { ok: false, status: 400, error: "Report id is required." };
    }
    if (!VALID_REPORT_STATUSES.has(status)) {
      return { ok: false, status: 400, error: "Status must be 'open' or 'resolved'." };
    }
    const target = this.reports.find((r) => r.id === cleanId);
    if (!target) {
      return { ok: false, status: 404, error: `Bug report not found: ${cleanId}` };
    }
    target.status = status;
    this._write();
    return { ok: true, report: target };
  }
}

export const bugReportStore = new BugReportStore(ENV.BUG_REPORTS_FILE);
