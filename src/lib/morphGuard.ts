export type SafeTintTeacher = "scientist" | "aryabhata" | "danda_sir" | "meethi_madam" | "gappu_robot" | "guddi" | "sheru";
export type SafeTintMood = "normal" | "wrong";

export interface SafeFaceTint {
  colorHex: string;
  intensity: number;
}

/** Max cap for negative/stern morph weights (0.65 * 0.75 ~= 0.49, capped at 0.50). */
export const WRONG_EXPRESSION_CAP = 0.5;

/** Max cap for mouth/viseme morph targets to prevent jaw/lip stretching. */
export const VISEME_CAP = 0.9;

const CLAMPED_NEGATIVE_KEYS = ["angry", "brow", "squint", "frown", "eyeroll", "sad"];

/**
 * Returns a gentle, kid-friendly face tint (never scary tomato-red!).
 * - Any mood other than 'wrong' returns pure white at 0 intensity.
 * - On 'wrong': soft blush for meethi_madam / aryabhata; mild comic tint for danda_sir / scientist.
 */
export function getSafeFaceTint(
  teacher: SafeTintTeacher | string,
  mood: SafeTintMood | string
): SafeFaceTint {
  if (mood !== "wrong") {
    return { colorHex: "#ffffff", intensity: 0 };
  }
  if (teacher === "meethi_madam" || teacher === "aryabhata" || teacher === "guddi") {
    return { colorHex: "#ffe4dc", intensity: 0.12 };
  }
  return { colorHex: "#ffd8cc", intensity: 0.18 };
}

/**
 * Clamps morph weights so angry/brow/squint/frown/eyeroll/sad never pinch glasses or clip brows.
 */
export function clampExpressionMorph(name: string, value: number): number {
  const lower = name.toLowerCase();
  const isNegative = CLAMPED_NEGATIVE_KEYS.some((k) => lower.includes(k));
  const clamped = Math.max(0, Math.min(1, value));
  return isNegative ? Math.min(WRONG_EXPRESSION_CAP, clamped) : clamped;
}

/**
 * Clamps mouth/viseme morph weights to [0, 0.9] and snaps tiny residuals (< 0.005) to 0.
 */
export function clampVisemeMorph(value: number): number {
  if (!Number.isFinite(value) || value < 0.005) return 0;
  return Math.min(VISEME_CAP, value);
}
