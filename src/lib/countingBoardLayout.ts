import type { TallyState } from "@/store/gameStore";

/**
 * Single source of truth for 3D board tally stick world positions on Meethi Madam's classroom board.
 * Board green surface sits at z = -1.475; sticks mount cleanly at z = -1.40 so the pointer tip
 * physically touches each stick without clipping through the board.
 * Teacher stands on the left (x = -0.84) so x in [-0.14, +1.28] is 100% uncovered.
 */
export const BOARD_STICK_Z = -1.40;
export const ROW_A_Y = 2.08;
export const ROW_B_Y = 1.54;
export const BOARD_LEFT_X = 0.16;
export const BOARD_MAX_SPAN = 1.12;

export interface StickLayoutItem {
  index: number; // 1-based global count (1..a+b)
  group: "a" | "b";
  x: number;
  y: number;
  z: number;
}

export function computeTallyBoardLayout(tally: TallyState): StickLayoutItem[] {
  const items: StickLayoutItem[] = [];
  const aCount = Math.max(0, tally.a);
  const bCount = Math.max(0, tally.b);

  const stepA = aCount > 1 ? Math.min(0.24, BOARD_MAX_SPAN / (aCount - 1)) : 0.24;
  for (let i = 0; i < Math.min(tally.drawnA, aCount); i++) {
    items.push({
      index: i + 1,
      group: "a",
      x: BOARD_LEFT_X + i * stepA,
      y: ROW_A_Y,
      z: BOARD_STICK_Z,
    });
  }

  const stepB = bCount > 1 ? Math.min(0.24, BOARD_MAX_SPAN / (bCount - 1)) : 0.24;
  for (let j = 0; j < Math.min(tally.drawnB, bCount); j++) {
    items.push({
      index: aCount + j + 1,
      group: "b",
      x: BOARD_LEFT_X + j * stepB,
      y: ROW_B_Y,
      z: BOARD_STICK_Z,
    });
  }

  return items;
}

export function getActiveStickWorldPos(tally: TallyState): [number, number, number] | null {
  const k = tally.activeStickIndex;
  if (!tally.visible || !k || k < 1) return null;
  const items = computeTallyBoardLayout(tally);
  const hit = items.find((item) => item.index === k);
  if (!hit) return null;
  // Aim pointer tip right at the front-center of the glowing stick
  return [hit.x, hit.y, hit.z + 0.03];
}
