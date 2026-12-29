export interface TeachState {
  a: number;
  b: number;
  tapped: number[];
}

export function createTeachState(a: number, b: number): TeachState {
  return {
    a: Math.max(0, Math.round(a)),
    b: Math.max(0, Math.round(b)),
    tapped: [],
  };
}

export function canUseCountTray(a?: number, b?: number): boolean {
  return (
    typeof a === "number" &&
    typeof b === "number" &&
    Number.isFinite(a) &&
    Number.isFinite(b) &&
    a >= 1 &&
    b >= 1 &&
    a + b <= 10
  );
}

/**
 * Pure deterministic tap transition for the in-scene 3D CountTray.
 * Idempotent for already-tapped apples and out-of-range indices.
 */
export function tapApple(state: TeachState, index: number): TeachState {
  const total = state.a + state.b;
  if (index < 0 || index >= total || state.tapped.includes(index)) {
    return state;
  }
  return {
    ...state,
    tapped: [...state.tapped, index],
  };
}

export function isTeachDone(state: TeachState): boolean {
  return state.a + state.b > 0 && state.tapped.length >= state.a + state.b;
}

export function getTeachBoardProgress(state: TeachState): {
  drawnA: number;
  drawnB: number;
  showPlus: boolean;
  activeStickIndex: number | null;
  totalCounted: number;
} {
  const totalCounted = state.tapped.length;
  const drawnA = Math.min(totalCounted, state.a);
  const drawnB = Math.max(0, totalCounted - state.a);
  return {
    drawnA,
    drawnB,
    showPlus: drawnB > 0,
    activeStickIndex: totalCounted > 0 ? totalCounted : null,
    totalCounted,
  };
}
