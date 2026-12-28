/**
 * Local-only Spaced Repetition ("Friendly Review") queue.
 * - Zero PII, zero network calls, zero negative UI shown to the child.
 * - Missed questions gently return 2 rounds later; mastered (first-try correct) items clear out.
 */

export interface ReviewItem {
  id: number;
  category: string;
  difficulty: string;
  dueAfterRounds: number;
}

const REVIEW_STORAGE_KEY = "teacher_app_review_v1";
const MAX_REVIEW_ITEMS = 40;

function readReviewItems(): ReviewItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(REVIEW_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is ReviewItem =>
        Boolean(x) &&
        typeof x.id === "number" &&
        Number.isFinite(x.id) &&
        typeof x.category === "string" &&
        typeof x.difficulty === "string" &&
        typeof x.dueAfterRounds === "number"
    );
  } catch {
    return [];
  }
}

function writeReviewItems(items: ReviewItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      REVIEW_STORAGE_KEY,
      JSON.stringify(items.slice(-MAX_REVIEW_ITEMS))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function recordMissedQuestion(
  id: number,
  category: string,
  difficulty: string
): void {
  const items = readReviewItems().filter((x) => x.id !== id);
  items.push({ id, category, difficulty, dueAfterRounds: 2 });
  writeReviewItems(items);
}

export function recordMasteredQuestion(id: number): void {
  const items = readReviewItems();
  const next = items.filter((x) => x.id !== id);
  if (next.length !== items.length) writeReviewItems(next);
}

export function tickReviewRound(): void {
  const items = readReviewItems();
  if (items.length === 0) return;
  const next = items.map((x) => ({
    ...x,
    dueAfterRounds: Math.max(0, x.dueAfterRounds - 1),
  }));
  writeReviewItems(next);
}

export function getDueReviewIds(
  category: string,
  difficulty: string,
  limit = 1
): number[] {
  if (limit <= 0) return [];
  return readReviewItems()
    .filter(
      (x) =>
        x.dueAfterRounds <= 0 &&
        x.difficulty === difficulty &&
        (category === "all" || x.category === category)
    )
    .slice(0, limit)
    .map((x) => x.id);
}
