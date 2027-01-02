import fs from "node:fs";
import path from "node:path";
import { ENV } from "../config/env.js";
import { ensureProgressAndReportsTables } from "../config/ensureTables.js";
import { getSupabase } from "../config/supabase.js";

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function asObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function toIso(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function mapProgressRow(d) {
  return {
    childId: d.child_id,
    displayName: d.display_name || null,
    city: d.city || null,
    region: d.region || null,
    country: d.country || null,
    platform: d.platform || null,
    firstSeenAt: toIso(d.first_seen_at),
    lastSeenAt: toIso(d.last_seen_at || d.updated_at),
    totalAnswered: d.total_answered ?? 0,
    totalCorrect: d.total_correct ?? 0,
    bestStreak: d.best_streak ?? 0,
    daysPlayed: asArray(d.days_played),
    byCategory: asObject(d.by_category),
    stickers: asArray(d.stickers),
    updatedAt: toIso(d.updated_at),
  };
}

/**
 * Progress repository:
 * - Uses Postgres via DATABASE_URL when set (same pool as questions).
 * - Uses Supabase JS when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set.
 * - Falls back to local JSON for offline dev.
 */
class ProgressStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.db = this._read();
  }

  _read() {
    try {
      if (!fs.existsSync(this.filePath)) return { children: {} };
      return JSON.parse(fs.readFileSync(this.filePath, "utf-8"));
    } catch {
      return { children: {} };
    }
  }

  _write() {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const tmp = `${this.filePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2), "utf-8");
      fs.renameSync(tmp, this.filePath);
    } catch {
      // Keep the in-memory record if the JSON file cannot be written.
    }
  }

  _empty(childId) {
    return {
      childId,
      displayName: null,
      city: null,
      region: null,
      country: null,
      platform: null,
      firstSeenAt: null,
      lastSeenAt: null,
      totalAnswered: 0,
      totalCorrect: 0,
      bestStreak: 0,
      daysPlayed: [],
      byCategory: {},
      stickers: [],
      updatedAt: null,
    };
  }

  async getChild(childId) {
    const pool = await ensureProgressAndReportsTables();
    if (pool) {
      const { rows } = await pool.query("select * from public.child_progress where child_id = $1", [childId]);
      if (rows[0]) return mapProgressRow(rows[0]);
      return this._empty(childId);
    }

    const sb = getSupabase();
    if (sb) {
      const { data } = await sb
        .from("child_progress")
        .select("*")
        .eq("child_id", childId)
        .maybeSingle();
      if (data) return mapProgressRow(data);
      return this._empty(childId);
    }
    return this.db.children[childId] ?? this._empty(childId);
  }

  async _persistRecord(rec) {
    const pool = await ensureProgressAndReportsTables();
    if (pool) {
      await pool.query(
        `insert into public.child_progress
           (child_id, display_name, city, region, country, platform, first_seen_at, last_seen_at,
            total_answered, total_correct, best_streak, days_played, by_category, stickers, updated_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14::jsonb,$15)
         on conflict (child_id) do update set
           display_name = coalesce(excluded.display_name, public.child_progress.display_name),
           city = coalesce(excluded.city, public.child_progress.city),
           region = coalesce(excluded.region, public.child_progress.region),
           country = coalesce(excluded.country, public.child_progress.country),
           platform = coalesce(excluded.platform, public.child_progress.platform),
           last_seen_at = excluded.last_seen_at,
           total_answered = excluded.total_answered,
           total_correct = excluded.total_correct,
           best_streak = excluded.best_streak,
           days_played = excluded.days_played,
           by_category = excluded.by_category,
           stickers = excluded.stickers,
           updated_at = excluded.updated_at`,
        [
          rec.childId,
          rec.displayName ?? null,
          rec.city ?? null,
          rec.region ?? null,
          rec.country ?? null,
          rec.platform ?? null,
          rec.firstSeenAt || rec.updatedAt,
          rec.lastSeenAt || rec.updatedAt,
          rec.totalAnswered,
          rec.totalCorrect,
          rec.bestStreak,
          JSON.stringify(rec.daysPlayed),
          JSON.stringify(rec.byCategory),
          JSON.stringify(rec.stickers),
          rec.updatedAt,
        ]
      );
      return rec;
    }

    const sb = getSupabase();
    if (sb) {
      await sb.from("child_progress").upsert(
        {
          child_id: rec.childId,
          display_name: rec.displayName ?? null,
          city: rec.city ?? null,
          region: rec.region ?? null,
          country: rec.country ?? null,
          platform: rec.platform ?? null,
          first_seen_at: rec.firstSeenAt || rec.updatedAt,
          last_seen_at: rec.lastSeenAt || rec.updatedAt,
          total_answered: rec.totalAnswered,
          total_correct: rec.totalCorrect,
          best_streak: rec.bestStreak,
          days_played: rec.daysPlayed,
          by_category: rec.byCategory,
          stickers: rec.stickers,
          updated_at: rec.updatedAt,
        },
        { onConflict: "child_id" }
      );
      return rec;
    }

    this.db.children[rec.childId] = rec;
    this._write();
    return rec;
  }

  async touchChild(childId, { displayName = null, city = null, region = null, country = null, platform = null } = {}) {
    const rec = await this.getChild(childId);
    const now = new Date().toISOString();
    if (displayName) rec.displayName = displayName;
    if (city) rec.city = city;
    if (region) rec.region = region;
    if (country) rec.country = country;
    if (platform) rec.platform = platform;
    if (!rec.firstSeenAt) rec.firstSeenAt = now;
    rec.lastSeenAt = now;
    rec.updatedAt = now;
    return this._persistRecord(rec);
  }

  async recordAttempt(
    childId,
    { category, correct, streak = 0, sticker = null, displayName = null, city = null, region = null, country = null, platform = null }
  ) {
    const rec = await this.getChild(childId);
    const now = new Date().toISOString();
    const today = now.slice(0, 10);

    if (displayName) rec.displayName = displayName;
    if (city) rec.city = city;
    if (region) rec.region = region;
    if (country) rec.country = country;
    if (platform) rec.platform = platform;
    if (!rec.firstSeenAt) rec.firstSeenAt = now;
    rec.lastSeenAt = now;

    rec.totalAnswered += 1;
    if (correct) rec.totalCorrect += 1;
    if (streak > rec.bestStreak) rec.bestStreak = streak;
    if (!rec.daysPlayed.includes(today)) rec.daysPlayed.push(today);

    const cat = category || "general";
    if (!rec.byCategory[cat]) rec.byCategory[cat] = { answered: 0, correct: 0 };
    rec.byCategory[cat].answered += 1;
    if (correct) rec.byCategory[cat].correct += 1;

    if (sticker && !rec.stickers.includes(sticker)) {
      rec.stickers.push(sticker);
    }
    rec.updatedAt = now;

    return this._persistRecord(rec);
  }

  async listAllChildren(limit = 200) {
    const pool = await ensureProgressAndReportsTables();
    if (pool) {
      const { rows } = await pool.query(
        "select * from public.child_progress order by updated_at desc nulls last limit $1",
        [limit]
      );
      return rows.map(mapProgressRow);
    }

    const sb = getSupabase();
    if (sb) {
      const { data } = await sb
        .from("child_progress")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(limit);
      return (data || []).map(mapProgressRow);
    }
    return Object.values(this.db.children)
      .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")))
      .slice(0, limit);
  }
}

export const progressStore = new ProgressStore(ENV.STORAGE_FILE);
