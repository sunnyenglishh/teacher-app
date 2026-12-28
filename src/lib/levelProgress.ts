import type { DifficultyLevel, SubjectCategory } from "@/store/gameStore";

export type LevelSubject = Exclude<SubjectCategory, "all">;

export interface LevelDef {
  id: string; // Permanent stable ID (e.g. "w1-c1-l1") so restructuring never scrambles stars!
  difficulty: DifficultyLevel;
  levelNumber: number; // 1-based within the chapter/path (1..10)
  globalNumber: number; // 1..300 across the full 10-World journey
  worldNumber: number; // 1..10
  chapterNumber: number; // 1..3
  category: LevelSubject;
  questionCount: number;
  kind?: "normal" | "play_break" | "mela";
}

export interface WorldDef {
  worldNumber: number;
  difficulty: DifficultyLevel;
  ageHi: string;
  ageEn: string;
  titleHi: string;
  titleEn: string;
  hostHi: string;
  hostEn: string;
  chapters: number; // 3 chapters per world
  levelsPerChapter: number; // 10 levels per chapter
}

const ROTATION: readonly LevelSubject[] = ["math", "english", "hindi", "science", "colors"];

/**
 * Full 300-level World Architecture (10 Worlds x 3 Chapters x 10 Levels = 300 playable levels!).
 * - Worlds 1–3  (Easy,   ages 3–4):  90 levels (5 Qs/level)
 * - Worlds 4–6  (Medium, ages 5–6):  90 levels (7 Qs/level; colors 5 Qs)
 * - Worlds 7–10 (Hard,   ages 7–10): 120 levels (7 Qs/level; colors 6, english 5, hindi 4)
 * - Every chapter has Level 5 = "play_break" and Level 10 = "mela" (no-fail review).
 * - All 300 levels pull from verified Maya 2 audio-backed banks (zero silent buttons!).
 */
export const WORLDS: readonly WorldDef[] = [
  { worldNumber: 1, difficulty: "easy", ageHi: "3–4 साल", ageEn: "3–4 yrs", titleHi: "रंगों का बाग़", titleEn: "Color Garden", hostHi: "मीठी मैडम", hostEn: "Sweet Madam", chapters: 3, levelsPerChapter: 10 },
  { worldNumber: 2, difficulty: "easy", ageHi: "3–4 साल", ageEn: "3–4 yrs", titleHi: "अक्षरों की सैर", titleEn: "Letter Trail", hostHi: "मीठी मैडम", hostEn: "Sweet Madam", chapters: 3, levelsPerChapter: 10 },
  { worldNumber: 3, difficulty: "easy", ageHi: "3–4 साल", ageEn: "3–4 yrs", titleHi: "गिनती मेला", titleEn: "Counting Fair", hostHi: "गप्पू रोबोट", hostEn: "Gappu Robot", chapters: 3, levelsPerChapter: 10 },
  { worldNumber: 4, difficulty: "medium", ageHi: "5–6 साल", ageEn: "5–6 yrs", titleHi: "शब्द दुनिया", titleEn: "Word World", hostHi: "गप्पू रोबोट", hostEn: "Gappu Robot", chapters: 3, levelsPerChapter: 10 },
  { worldNumber: 5, difficulty: "medium", ageHi: "5–6 साल", ageEn: "5–6 yrs", titleHi: "जोड़-घटाव घाटी", titleEn: "Math Valley", hostHi: "जादू सर", hostEn: "Jadu Sir", chapters: 3, levelsPerChapter: 10 },
  { worldNumber: 6, difficulty: "medium", ageHi: "5–6 साल", ageEn: "5–6 yrs", titleHi: "प्रकृति पथ", titleEn: "Nature Path", hostHi: "जादू सर", hostEn: "Jadu Sir", chapters: 3, levelsPerChapter: 10 },
  { worldNumber: 7, difficulty: "hard", ageHi: "7–10 साल", ageEn: "7–10 yrs", titleHi: "भाषा शिखर", titleEn: "Language Peak", hostHi: "वैज्ञानिक अंकल", hostEn: "Scientist Uncle", chapters: 3, levelsPerChapter: 10 },
  { worldNumber: 8, difficulty: "hard", ageHi: "7–10 साल", ageEn: "7–10 yrs", titleHi: "गणित गुरु", titleEn: "Math Master", hostHi: "आर्यभट्ट जी", hostEn: "Aryabhata Ji", chapters: 3, levelsPerChapter: 10 },
  { worldNumber: 9, difficulty: "hard", ageHi: "7–10 साल", ageEn: "7–10 yrs", titleHi: "विज्ञान नगर", titleEn: "Science City", hostHi: "वैज्ञानिक अंकल", hostEn: "Scientist Uncle", chapters: 3, levelsPerChapter: 10 },
  { worldNumber: 10, difficulty: "hard", ageHi: "7–10 साल", ageEn: "7–10 yrs", titleHi: "सुपर मेला", titleEn: "Super Mela", hostHi: "आर्यभट्ट जी", hostEn: "Aryabhata Ji", chapters: 3, levelsPerChapter: 10 },
];

export const TOTAL_LEVELS = WORLDS.reduce((acc, w) => acc + w.chapters * w.levelsPerChapter, 0); // 300

function getQuestionCount(difficulty: DifficultyLevel, category: LevelSubject): number {
  if (difficulty === "easy") return 5;
  if (difficulty === "medium") return category === "colors" ? 5 : 7;
  // Hard bank safe caps so zero intra-round repeats ever occur
  if (category === "colors") return 6;
  if (category === "english") return 5;
  if (category === "hindi") return 4;
  return 7;
}

export function getWorldDef(worldNumber: number): WorldDef {
  return WORLDS.find((w) => w.worldNumber === worldNumber) ?? WORLDS[0];
}

export function getDefaultWorldForDifficulty(difficulty: DifficultyLevel): number {
  if (difficulty === "medium") return 4;
  if (difficulty === "hard") return 7;
  return 1;
}

/**
 * Generates the exact 10 levels for one World + Chapter (renders max 10 DOM nodes!).
 */
export function getChapterLevels(worldNumber: number, chapterNumber: number): LevelDef[] {
  const world = getWorldDef(worldNumber);
  const safeCh = Math.max(1, Math.min(world.chapters, chapterNumber));
  const baseGlobal = (world.worldNumber - 1) * 30 + (safeCh - 1) * 10;

  return Array.from({ length: world.levelsPerChapter }, (_, idx) => {
    const levelNumber = idx + 1;
    const category = ROTATION[idx % ROTATION.length];
    const kind: LevelDef["kind"] =
      levelNumber === 10 ? "mela" : levelNumber === 5 ? "play_break" : "normal";
    return {
      id: `w${world.worldNumber}-c${safeCh}-l${levelNumber}`,
      difficulty: world.difficulty,
      levelNumber,
      globalNumber: baseGlobal + levelNumber,
      worldNumber: world.worldNumber,
      chapterNumber: safeCh,
      category,
      questionCount: getQuestionCount(world.difficulty, category),
      kind,
    };
  });
}

export function getNextLevel(current: LevelDef): LevelDef | null {
  if (current.levelNumber < 10) {
    return getChapterLevels(current.worldNumber, current.chapterNumber)[current.levelNumber] ?? null;
  }
  if (current.chapterNumber < 3) {
    return getChapterLevels(current.worldNumber, current.chapterNumber + 1)[0] ?? null;
  }
  if (current.worldNumber < WORLDS.length) {
    return getChapterLevels(current.worldNumber + 1, 1)[0] ?? null;
  }
  return null;
}

/** Backwards-compatible legacy helper used by older saves/code paths. */
export function getLevelPath(difficulty: DifficultyLevel): LevelDef[] {
  const worldNum = getDefaultWorldForDifficulty(difficulty);
  return getChapterLevels(worldNum, 1);
}

export function getLevelDef(difficulty: DifficultyLevel, levelNumber: number): LevelDef | null {
  const worldNum = getDefaultWorldForDifficulty(difficulty);
  const idx = Math.max(1, Math.min(TOTAL_LEVELS, levelNumber));
  // If called with global 1..300 or legacy 1..10:
  if (idx <= 10) {
    return getChapterLevels(worldNum, 1).find((l) => l.levelNumber === idx) ?? null;
  }
  const w = Math.floor((idx - 1) / 30) + 1;
  const rem = (idx - 1) % 30;
  const c = Math.floor(rem / 10) + 1;
  const l = (rem % 10) + 1;
  return getChapterLevels(w, c).find((x) => x.levelNumber === l) ?? null;
}

/** Stars by first-try accuracy: all correct = 3, >= 60% = 2, otherwise 1. */
export function computeLevelStars(score: number, total: number): 1 | 2 | 3 {
  if (total <= 0) return 1;
  if (score >= total) return 3;
  if (score / total >= 0.6) return 2;
  return 1;
}

export interface WorldLevelProgress {
  bestStarsById: Record<string, number>; // permanent key e.g. "w1-c1-l1" -> 1..3
  completedIds: Record<string, true>;
  braveTryCount?: number; // tracks replays of <3-star levels (effort badge!)
}

const WORLDS_STORAGE_KEY = "teacher_app_worlds_v1";
const LEGACY_LEVEL_STORAGE_KEY = "teacher_app_levels_v1";

function createDefaultWorldProgress(): WorldLevelProgress {
  return { bestStarsById: {}, completedIds: {} };
}

/**
 * Loads permanent ID-based 300-level progress and safely migrates legacy v1 stars (non-destructive!).
 */
export function loadWorldProgress(): WorldLevelProgress {
  if (typeof window === "undefined") return createDefaultWorldProgress();
  try {
    const raw = window.localStorage.getItem(WORLDS_STORAGE_KEY);
    const result: WorldLevelProgress = createDefaultWorldProgress();

    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WorldLevelProgress>;
      if (parsed.bestStarsById && typeof parsed.bestStarsById === "object") {
        for (const [k, v] of Object.entries(parsed.bestStarsById)) {
          if (typeof v === "number" && Number.isFinite(v) && v >= 1) {
            result.bestStarsById[k] = Math.max(1, Math.min(3, Math.floor(v)));
            result.completedIds[k] = true;
          }
        }
      }
      if (parsed.completedIds && typeof parsed.completedIds === "object") {
        for (const [k, v] of Object.entries(parsed.completedIds)) {
          if (v === true) result.completedIds[k] = true;
        }
      }
      if (typeof parsed.braveTryCount === "number" && Number.isFinite(parsed.braveTryCount)) {
        result.braveTryCount = Math.max(0, Math.floor(parsed.braveTryCount));
      }
    }

    // One-way non-destructive import of any legacy Phase 3 stars (never deletes old key!)
    const legacyRaw = window.localStorage.getItem(LEGACY_LEVEL_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Partial<
        Record<DifficultyLevel, { bestStars?: Record<string, number> }>
      >;
      for (const diff of ["easy", "medium", "hard"] as const) {
        const worldNum = getDefaultWorldForDifficulty(diff);
        const starsObj = legacy[diff]?.bestStars;
        if (!starsObj || typeof starsObj !== "object") continue;
        for (const [numKey, s] of Object.entries(starsObj)) {
          const n = Number(numKey);
          if (Number.isInteger(n) && n >= 1 && n <= 10 && typeof s === "number" && s >= 1) {
            const id = `w${worldNum}-c1-l${n}`;
            const clamped = Math.max(1, Math.min(3, Math.floor(s)));
            if ((result.bestStarsById[id] ?? 0) < clamped) {
              result.bestStarsById[id] = clamped;
            }
            result.completedIds[id] = true;
          }
        }
      }
    }

    return result;
  } catch {
    return createDefaultWorldProgress();
  }
}

export function isLevelUnlocked(level: LevelDef, progress: WorldLevelProgress): boolean {
  // First level of every World (l1, ch1) is open so parents/older kids can pick their starting world!
  if (level.chapterNumber === 1 && level.levelNumber === 1) return true;
  if (level.levelNumber > 1) {
    const prevId = `w${level.worldNumber}-c${level.chapterNumber}-l${level.levelNumber - 1}`;
    return Boolean(progress.completedIds[prevId]);
  }
  const prevChLastId = `w${level.worldNumber}-c${level.chapterNumber - 1}-l10`;
  return Boolean(progress.completedIds[prevChLastId]);
}

export function saveWorldLevelCompletion(
  level: LevelDef,
  earnedStars: 1 | 2 | 3
): WorldLevelProgress {
  const cur = loadWorldProgress();
  const prevBest = cur.bestStarsById[level.id] ?? 0;
  // Reward effort: replaying and finishing any already-played <3-star level counts!
  if (prevBest > 0 && prevBest < 3) {
    cur.braveTryCount = (cur.braveTryCount ?? 0) + 1;
  }
  cur.bestStarsById[level.id] = Math.max(prevBest, earnedStars);
  cur.completedIds[level.id] = true;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(WORLDS_STORAGE_KEY, JSON.stringify(cur));
    } catch {
      // Ignore quota errors
    }
  }
  return cur;
}

/** Backwards-compatible wrapper for callers passing difficulty + levelNumber. */
export function saveLevelCompletion(
  difficulty: DifficultyLevel,
  levelNumber: number,
  earnedStars: 1 | 2 | 3,
  explicitLevel?: LevelDef | null
): void {
  const target = explicitLevel ?? getLevelDef(difficulty, levelNumber);
  if (target) saveWorldLevelCompletion(target, earnedStars);
}

export function getWorldStarCount(worldNumber: number, progress: WorldLevelProgress): number {
  let sum = 0;
  const prefix = `w${worldNumber}-`;
  for (const [k, v] of Object.entries(progress.bestStarsById)) {
    if (k.startsWith(prefix)) sum += v;
  }
  return sum;
}

export function getTotalStarsEarned(progress: WorldLevelProgress): number {
  return Object.values(progress.bestStarsById).reduce((acc, s) => acc + s, 0);
}
