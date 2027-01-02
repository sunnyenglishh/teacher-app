import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ENV } from "../config/env.js";
import { ensureProgressAndReportsTables } from "../config/ensureTables.js";
import { getSupabase } from "../config/supabase.js";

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

function toIso(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function mapReportRow(d) {
  return {
    id: d.id,
    createdAt: toIso(d.created_at),
    category: d.category,
    message: d.message,
    teacher: d.teacher,
    lang: d.lang,
    questionId: d.question_id ?? null,
    screen: d.screen,
    appVersion: d.app_version,
    city: d.city ?? null,
    region: d.region ?? null,
    country: d.country ?? null,
    status: d.status,
  };
}

function sortReports(reports) {
  return reports.slice().sort((a, b) => {
    if (a.status !== b.status) return a.status === "open" ? -1 : 1;
    return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
  });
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

  _filterMemory({ status = "", category = "" } = {}) {
    const sFilter = String(status || "").trim().toLowerCase();
    const cFilter = String(category || "").trim().toLowerCase();
    return sortReports(
      this.reports.filter((r) => (!sFilter || r.status === sFilter) && (!cFilter || r.category === cFilter))
    );
  }

  async listAll({ status = "", category = "" } = {}) {
    const sFilter = String(status || "").trim().toLowerCase();
    const cFilter = String(category || "").trim().toLowerCase();
    const pool = await ensureProgressAndReportsTables();
    if (pool) {
      const params = [];
      const where = [];
      if (sFilter) {
        params.push(sFilter);
        where.push(`status = $${params.length}`);
      }
      if (cFilter) {
        params.push(cFilter);
        where.push(`category = $${params.length}`);
      }
      const sql = `select * from public.bug_reports${where.length ? ` where ${where.join(" and ")}` : ""}`;
      const { rows } = await pool.query(sql, params);
      return sortReports(rows.map(mapReportRow));
    }

    const sb = getSupabase();
    if (sb) {
      let query = sb.from("bug_reports").select("*");
      if (sFilter) query = query.eq("status", sFilter);
      if (cFilter) query = query.eq("category", cFilter);
      const { data } = await query;
      return sortReports((data || []).map(mapReportRow));
    }

    return this._filterMemory({ status, category });
  }

  async countOpen() {
    const pool = await ensureProgressAndReportsTables();
    if (pool) {
      const { rows } = await pool.query("select count(*)::int as total from public.bug_reports where status = 'open'");
      return rows[0]?.total ?? 0;
    }
    const sb = getSupabase();
    if (sb) {
      const { count } = await sb.from("bug_reports").select("id", { count: "exact", head: true }).eq("status", "open");
      return count ?? 0;
    }
    return this.reports.filter((r) => r.status === "open").length;
  }

  async createReport(payload = {}) {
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

    const pool = await ensureProgressAndReportsTables();
    if (pool) {
      await pool.query(
        `insert into public.bug_reports
           (id, created_at, category, message, teacher, lang, question_id, screen, app_version, city, region, country, status)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          record.id,
          record.createdAt,
          record.category,
          record.message,
          record.teacher,
          record.lang,
          record.questionId,
          record.screen,
          record.appVersion,
          record.city,
          record.region,
          record.country,
          record.status,
        ]
      );
      return { ok: true, report: record };
    }

    this.reports.unshift(record);
    if (this.reports.length > MAX_STORED_REPORTS) {
      this.reports = this.reports.slice(0, MAX_STORED_REPORTS);
    }
    this._write();

    const sb = getSupabase();
    if (sb) {
      const { error } = await sb.from("bug_reports").upsert({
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
      });
      if (error) {
        return { ok: false, error: "Could not save report." };
      }
    }

    return { ok: true, report: record };
  }

  async resolveReport(id, nextStatus = "resolved") {
    const cleanId = cleanText(id, 64);
    const status = cleanText(nextStatus || "resolved", 16).toLowerCase();
    if (!cleanId) {
      return { ok: false, status: 400, error: "Report id is required." };
    }
    if (!VALID_REPORT_STATUSES.has(status)) {
      return { ok: false, status: 400, error: "Status must be 'open' or 'resolved'." };
    }

    const pool = await ensureProgressAndReportsTables();
    if (pool) {
      const { rows } = await pool.query(
        "update public.bug_reports set status = $1 where id = $2 returning *",
        [status, cleanId]
      );
      if (!rows[0]) {
        return { ok: false, status: 404, error: `Bug report not found: ${cleanId}` };
      }
      return { ok: true, report: mapReportRow(rows[0]) };
    }

    const sb = getSupabase();
    if (sb) {
      const { data, error } = await sb
        .from("bug_reports")
        .update({ status })
        .eq("id", cleanId)
        .select("*")
        .maybeSingle();
      if (error) {
        return { ok: false, status: 500, error: "Could not update report." };
      }
      if (!data) {
        return { ok: false, status: 404, error: `Bug report not found: ${cleanId}` };
      }
      return { ok: true, report: mapReportRow(data) };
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
