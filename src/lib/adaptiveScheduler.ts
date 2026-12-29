/**
 * Pure, deterministic, 100% on-device personalized learning scheduler (DPDP-safe, zero PII/cloud).
 * Schema matches compact localStorage profile `t3d:p1`.
 */

export type AgeBand = "3-4" | "5-6" | "7-8" | "9-10";

export interface SkillProgress {
  /** Difficulty level inside this skill (0 = easy, 1 = medium, 2 = hard). */
  lvl: 0 | 1 | 2;
  /** Leitner spaced-repetition box (0..4 => 1, 2, 4, 7, 14 days). */
  box: 0 | 1 | 2 | 3 | 4;
  /** Local day number when this skill is next due for review. */
  due: number;
  /** Last up to 30 first-try, unhinted outcomes ("1" = right, "0" = wrong). */
  r: string;
  /** Rolling window reset after each level change so old answers don't double-trigger. */
  win: string;
  /** Whether a level change already happened in the current session (max 1 per session). */
  changedThisSession?: boolean;
}

export interface DaySummary {
  q: number;
  first: number;
}

export interface ChildLearningProfile {
  v: 1;
  id: string;
  avatar: string;
  band: AgeBand;
  nickname?: string;
  /** Last 10 shown item IDs (avoid boring repeats). */
  recent: string[];
  /** Per-skill mastery/spacing state. */
  skills: Record<string, SkillProgress>;
  /** Rolling 30-day summaries keyed by local day number. */
  days: Record<string, DaySummary>;
  /** Number of consecutive wrong answers in the active session. */
  consecutiveWrong: number;
  /** Position inside the 5-question cycle (0..4). */
  cycleIdx: number;
}

export interface SchedulableItem {
  id: string;
  skillId: string;
  difficulty: 0 | 1 | 2;
  isReview?: boolean;
}

export interface AnswerEvent {
  itemId: string;
  skillId: string;
  firstTryUnhinted: boolean;
  wasDueReview: boolean;
}

export const REVIEW_INTERVAL_DAYS: readonly number[] = [1, 2, 4, 7, 14];
export const MAX_RECENT_ITEMS = 10;
export const MAX_RESULTS_HISTORY = 30;
export const MAX_DAYS_KEPT = 30;
export const MAX_PROFILES = 3;

export function getLocalDayNumber(date = new Date()): number {
  const localMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor(localMidnight.getTime() / 86_400_000);
}

export function createEmptyProfile(
  id: string,
  band: AgeBand,
  avatar = "lion",
  nickname?: string
): ChildLearningProfile {
  return {
    v: 1,
    id,
    avatar,
    band,
    nickname: nickname?.trim() ? nickname.trim().slice(0, 16) : undefined,
    recent: [],
    skills: {},
    days: {},
    consecutiveWrong: 0,
    cycleIdx: 0,
  };
}

export function startNewSession(state: ChildLearningProfile): ChildLearningProfile {
  const skills: Record<string, SkillProgress> = {};
  for (const [k, s] of Object.entries(state.skills)) {
    skills[k] = { ...s, changedThisSession: false };
  }
  return { ...state, skills, consecutiveWrong: 0 };
}

function getOrInitSkill(state: ChildLearningProfile, skillId: string): SkillProgress {
  const existing = state.skills[skillId];
  if (existing) return existing;
  return {
    lvl: state.band === "3-4" ? 0 : state.band === "5-6" ? 1 : 1,
    box: 0,
    due: 0,
    r: "",
    win: "",
    changedThisSession: false,
  };
}

/**
 * Pure transition: update skill mastery, Leitner box, level window, and 30-day summary.
 * Safe if the phone clock moves backwards (never produces negative intervals or corrupt keys).
 */
export function recordAnswer(
  state: ChildLearningProfile,
  event: AnswerEvent,
  todayDay: number
): ChildLearningProfile {
  const prevSkill = getOrInitSkill(state, event.skillId);
  const bit = event.firstTryUnhinted ? "1" : "0";
  const nextR = (prevSkill.r + bit).slice(-MAX_RESULTS_HISTORY);
  let nextWin = (prevSkill.win + bit).slice(-5);
  let nextLvl = prevSkill.lvl;
  let nextBox = prevSkill.box;
  let nextDue = prevSkill.due;
  let changedThisSession = Boolean(prevSkill.changedThisSession);

  // Spaced repetition box movement on due reviews (safe against backward clock!)
  if (event.wasDueReview) {
    if (event.firstTryUnhinted) {
      nextBox = Math.min(4, prevSkill.box + 1) as 0 | 1 | 2 | 3 | 4;
    } else {
      nextBox = Math.max(0, prevSkill.box - 2) as 0 | 1 | 2 | 3 | 4;
    }
    const interval = REVIEW_INTERVAL_DAYS[nextBox];
    nextDue = Math.max(todayDay + interval, todayDay + 1);
  } else if (!event.firstTryUnhinted) {
    // Missed regular question -> schedule for gentle review tomorrow
    nextBox = Math.max(0, prevSkill.box - 1) as 0 | 1 | 2 | 3 | 4;
    nextDue = todayDay + 1;
  } else if (prevSkill.due === 0) {
    nextDue = todayDay + REVIEW_INTERVAL_DAYS[nextBox];
  }

  // Adaptive level rule: max 1 level change per session; reset window after change!
  if (!changedThisSession) {
    const last5 = nextWin.slice(-5);
    const last3 = nextWin.slice(-3);
    const rightIn5 = last5.split("").filter((c) => c === "1").length;
    const wrongIn3 = last3.split("").filter((c) => c === "0").length;

    if (last5.length === 5 && rightIn5 >= 4 && nextLvl < 2) {
      nextLvl = (nextLvl + 1) as 0 | 1 | 2;
      nextWin = "";
      changedThisSession = true;
    } else if (last3.length === 3 && wrongIn3 >= 2 && nextLvl > 0) {
      nextLvl = (nextLvl - 1) as 0 | 1 | 2;
      nextWin = "";
      changedThisSession = true;
    }
  }

  // Update recent items (max 10)
  const nextRecent = [...state.recent.filter((id) => id !== event.itemId), event.itemId].slice(
    -MAX_RECENT_ITEMS
  );

  // Update 30-day summary (tolerant to clock jumping backwards)
  const dayKey = String(todayDay);
  const prevDay = state.days[dayKey] ?? { q: 0, first: 0 };
  const nextDays: Record<string, DaySummary> = {
    ...state.days,
    [dayKey]: {
      q: prevDay.q + 1,
      first: prevDay.first + (event.firstTryUnhinted ? 1 : 0),
    },
  };
  const sortedKeys = Object.keys(nextDays)
    .map(Number)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  while (sortedKeys.length > MAX_DAYS_KEPT) {
    const oldest = sortedKeys.shift();
    if (oldest !== undefined) delete nextDays[String(oldest)];
  }

  return {
    ...state,
    recent: nextRecent,
    skills: {
      ...state.skills,
      [event.skillId]: {
        lvl: nextLvl,
        box: nextBox,
        due: nextDue,
        r: nextR,
        win: nextWin,
        changedThisSession,
      },
    },
    days: nextDays,
    consecutiveWrong: event.firstTryUnhinted ? 0 : state.consecutiveWrong + 1,
    cycleIdx: (state.cycleIdx + 1) % 5,
  };
}

export interface NextPickResult {
  item: SchedulableItem | null;
  reason: "rescue_easy" | "due_review" | "current_skill" | "easy_boost" | "fallback";
}

/**
 * Pure selector: picks the next question cleanly without repeating recent items.
 * Block of 5: [0]=due review, [1,2,3]=current skill, [4]=easy confidence boost.
 * Rescue override: 2 wrong in a row -> serve an easy win next!
 */
export function nextQuestion(
  state: ChildLearningProfile,
  pool: readonly SchedulableItem[],
  todayDay: number,
  random: () => number = Math.random
): NextPickResult {
  if (pool.length === 0) return { item: null, reason: "fallback" };

  const recentSet = new Set(state.recent);
  const pickFrom = (candidates: readonly SchedulableItem[]): SchedulableItem | null => {
    if (candidates.length === 0) return null;
    const fresh = candidates.filter((it) => !recentSet.has(it.id));
    const list = fresh.length > 0 ? fresh : candidates;
    const idx = Math.floor(Math.max(0, Math.min(0.999999, random())) * list.length);
    return list[idx] ?? list[0] ?? null;
  };

  // Rescue override after 2 consecutive wrongs -> easy confidence win!
  if (state.consecutiveWrong >= 2) {
    const easy = pickFrom(pool.filter((it) => it.difficulty === 0));
    if (easy) return { item: easy, reason: "rescue_easy" };
  }

  const slot = state.cycleIdx % 5;

  // Slot 0: due review (if any skill has due > 0 && due <= todayDay)
  // Note: if phone clock moved far backwards, `todayDay < due`, so no false storm!
  if (slot === 0) {
    const dueSkills = new Set(
      Object.entries(state.skills)
        .filter(([, s]) => s.due > 0 && s.due <= todayDay)
        .map(([k]) => k)
    );
    if (dueSkills.size > 0) {
      const reviewPick = pickFrom(pool.filter((it) => dueSkills.has(it.skillId)));
      if (reviewPick) return { item: reviewPick, reason: "due_review" };
    }
  }

  // Slot 4: easy confidence boost
  if (slot === 4) {
    const easy = pickFrom(pool.filter((it) => it.difficulty === 0));
    if (easy) return { item: easy, reason: "easy_boost" };
  }

  // Default: current-skill level match (prefers matching skill's adaptive lvl)
  const levelMatched = pool.filter((it) => {
    const sk = state.skills[it.skillId];
    const targetLvl = sk ? sk.lvl : state.band === "3-4" ? 0 : 1;
    return it.difficulty === targetLvl;
  });
  const currentPick = pickFrom(levelMatched);
  if (currentPick) return { item: currentPick, reason: "current_skill" };

  return { item: pickFrom(pool), reason: "fallback" };
}

/**
 * Mastery percentage for a skill (returns null below 10 attempts — never label too early!).
 */
export function getSkillMasteryPct(skill: SkillProgress | undefined): number | null {
  if (!skill || skill.r.length < 10) return null;
  const right = skill.r.split("").filter((c) => c === "1").length;
  return Math.round((right / skill.r.length) * 100);
}

/** Safe localStorage helpers (always wrapped in try/catch for budget Android webviews). */
export function loadChildProfile(id = "p1", defaultBand: AgeBand = "5-6"): ChildLearningProfile {
  if (typeof window === "undefined") return createEmptyProfile(id, defaultBand);
  try {
    const raw = window.localStorage.getItem(`t3d:${id}`);
    if (!raw) return createEmptyProfile(id, defaultBand);
    const parsed = JSON.parse(raw) as Partial<ChildLearningProfile>;
    if (parsed && parsed.v === 1 && parsed.id && parsed.skills && Array.isArray(parsed.recent)) {
      return {
        v: 1,
        id: parsed.id,
        avatar: typeof parsed.avatar === "string" ? parsed.avatar : "lion",
        band: parsed.band ?? defaultBand,
        nickname: parsed.nickname,
        recent: parsed.recent.slice(-MAX_RECENT_ITEMS),
        skills: parsed.skills,
        days: parsed.days ?? {},
        consecutiveWrong: typeof parsed.consecutiveWrong === "number" ? parsed.consecutiveWrong : 0,
        cycleIdx: typeof parsed.cycleIdx === "number" ? parsed.cycleIdx % 5 : 0,
      };
    }
  } catch {
    // Corrupted storage -> fresh safe profile
  }
  return createEmptyProfile(id, defaultBand);
}

export function saveChildProfile(profile: ChildLearningProfile): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`t3d:${profile.id}`, JSON.stringify(profile));
  } catch {
    // Quota full / private mode
  }
}
