import fs from "node:fs";
import path from "node:path";
import { ENV } from "../config/env.js";
import { getSupabase } from "../config/supabase.js";

/**
 * Dual-mode Progress Repository:
 * - Uses Supabase PostgreSQL (`public.child_progress`) when SUPABASE_URL + key are set.
 * - Falls back cleanly to local JSON (`backend/storage/progress_db.json`) for offline dev.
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
    const sb = getSupabase();
    if (sb) {
      const { data } = await sb
        .from("child_progress")
        .select("*")
        .eq("child_id", childId)
        .maybeSingle();
      if (data) {
        return {
          childId: data.child_id,
          totalAnswered: data.total_answered ?? 0,
          totalCorrect: data.total_correct ?? 0,
          bestStreak: data.best_streak ?? 0,
          daysPlayed: data.days_played ?? [],
          byCategory: data.by_category ?? {},
          stickers: data.stickers ?? [],
          updatedAt: data.updated_at ?? null,
        };
      }
      return this._empty(childId);
    }
    return this.db.children[childId] ?? this._empty(childId);
  }

  async recordAttempt(childId, { category, correct, streak = 0, sticker = null }) {
    const rec = await this.getChild(childId);
    const today = new Date().toISOString().slice(0, 10);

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
    rec.updatedAt = new Date().toISOString();

    const sb = getSupabase();
    if (sb) {
      await sb.from("child_progress").upsert(
        {
          child_id: rec.childId,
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

    this.db.children[childId] = rec;
    this._write();
    return rec;
  }

  async listAllChildren(limit = 50) {
    const sb = getSupabase();
    if (sb) {
      const { data } = await sb
        .from("child_progress")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(limit);
      return (data || []).map((d) => ({
        childId: d.child_id,
        totalAnswered: d.total_answered ?? 0,
        totalCorrect: d.total_correct ?? 0,
        bestStreak: d.best_streak ?? 0,
        daysPlayed: d.days_played ?? [],
        byCategory: d.by_category ?? {},
        stickers: d.stickers ?? [],
        updatedAt: d.updated_at ?? null,
      }));
    }
    return Object.values(this.db.children)
      .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")))
      .slice(0, limit);
  }
}

export const progressStore = new ProgressStore(ENV.STORAGE_FILE);
