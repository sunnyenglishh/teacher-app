import type { DifficultyLevel, SubjectCategory } from "@/store/gameStore";

export type LevelSubject = Exclude<SubjectCategory, "all">;

export interface LevelDef {
  difficulty: DifficultyLevel;
  levelNumber: number; // 1-based
  category: LevelSubject;
  questionCount: number;
}

const ROTATION: readonly LevelSubject[] = ["math", "english", "hindi", "science", "colors"];

/**
 * Deterministic level paths across all 3 difficulties — ZERO repeated questions!
 * - Easy:   10 levels x 5 Qs = 10/subject (all pools >= 10 unique).
 * - Medium: 10 levels (colors uses 5 Qs since only 10 unique exist; others 7 Qs, pools >= 15 unique).
 * - Hard:    8 levels (english=5, hindi=4, colors=6, math=7, science=7 so zero repeats across all pools!).
 */
export function getLevelPath(difficulty: DifficultyLevel): LevelDef[] {
  if (difficulty === "easy") {
    return Array.from({ length: 10 }, (_, idx) => ({
      difficulty,
      levelNumber: idx + 1,
      category: ROTATION[idx % ROTATION.length],
      questionCount: 5,
    }));
  }
  if (difficulty === "medium") {
    return Array.from({ length: 10 }, (_, idx) => {
      const category = ROTATION[idx % ROTATION.length];
      return {
        difficulty,
        levelNumber: idx + 1,
        category,
        questionCount: category === "colors" ? 5 : 7,
      };
    });
  }
  // Hard: 8 levels (math, english, hindi, science, colors, math, english, hindi)
  return Array.from({ length: 8 }, (_, idx) => {
    const category = ROTATION[idx % ROTATION.length];
    const questionCount =
      category === "colors"
        ? 6
        : category === "english"
          ? 5
          : category === "hindi"
            ? 4
            : 7;
    return {
      difficulty,
      levelNumber: idx + 1,
      category,
      questionCount,
    };
  });
}

export function getLevelDef(difficulty: DifficultyLevel, levelNumber: number): LevelDef | null {
  const path = getLevelPath(difficulty);
  return path.find((l) => l.levelNumber === levelNumber) ?? null;
}

/** Stars by first-try accuracy: all correct = 3, >= 60% = 2, otherwise 1. */
export function computeLevelStars(score: number, total: number): 1 | 2 | 3 {
  if (total <= 0) return 1;
  if (score >= total) return 3;
  if (score / total >= 0.6) return 2;
  return 1;
}

export interface DifficultyLevelProgress {
  unlockedUpTo: number; // 1-based highest unlocked level number
  bestStars: Record<string, number>; // key = String(levelNumber), value = 1..3
}

export type AllLevelProgress = Record<DifficultyLevel, DifficultyLevelProgress>;

const LEVEL_STORAGE_KEY = "teacher_app_levels_v1";

function createDefaultProgress(): AllLevelProgress {
  return {
    easy: { unlockedUpTo: 1, bestStars: {} },
    medium: { unlockedUpTo: 1, bestStars: {} },
    hard: { unlockedUpTo: 1, bestStars: {} },
  };
}

function sanitizeDiffProgress(raw: unknown, maxLevels: number): DifficultyLevelProgress {
  const fallback: DifficultyLevelProgress = { unlockedUpTo: 1, bestStars: {} };
  if (!raw || typeof raw !== "object") return fallback;
  const obj = raw as { unlockedUpTo?: unknown; bestStars?: unknown };
  const unlocked =
    typeof obj.unlockedUpTo === "number" && Number.isFinite(obj.unlockedUpTo)
      ? Math.max(1, Math.min(maxLevels, Math.floor(obj.unlockedUpTo)))
      : 1;
  const bestStars: Record<string, number> = {};
  if (obj.bestStars && typeof obj.bestStars === "object") {
    for (const [k, v] of Object.entries(obj.bestStars as Record<string, unknown>)) {
      const n = Number(k);
      if (
        Number.isInteger(n) &&
        n >= 1 &&
        n <= maxLevels &&
        typeof v === "number" &&
        Number.isFinite(v)
      ) {
        bestStars[String(n)] = Math.max(1, Math.min(3, Math.floor(v)));
      }
    }
  }
  return { unlockedUpTo: unlocked, bestStars };
}

export function loadLevelProgress(): AllLevelProgress {
  if (typeof window === "undefined") return createDefaultProgress();
  try {
    const raw = window.localStorage.getItem(LEVEL_STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<Record<DifficultyLevel, unknown>>;
    return {
      easy: sanitizeDiffProgress(parsed.easy, getLevelPath("easy").length),
      medium: sanitizeDiffProgress(parsed.medium, getLevelPath("medium").length),
      hard: sanitizeDiffProgress(parsed.hard, getLevelPath("hard").length),
    };
  } catch {
    // Missing or corrupt JSON — recover safely without crashing
    return createDefaultProgress();
  }
}

export function saveLevelCompletion(
  difficulty: DifficultyLevel,
  levelNumber: number,
  earnedStars: 1 | 2 | 3
): AllLevelProgress {
  const all = loadLevelProgress();
  const maxLevels = getLevelPath(difficulty).length;
  const cur = all[difficulty];
  const key = String(levelNumber);
  const prevBest = cur.bestStars[key] ?? 0;
  const nextBest = Math.max(prevBest, earnedStars);
  const nextUnlocked = Math.max(cur.unlockedUpTo, Math.min(maxLevels, levelNumber + 1));
  all[difficulty] = {
    unlockedUpTo: nextUnlocked,
    bestStars: { ...cur.bestStars, [key]: nextBest },
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LEVEL_STORAGE_KEY, JSON.stringify(all));
    } catch {
      // Ignore quota errors
    }
  }
  return all;
}
