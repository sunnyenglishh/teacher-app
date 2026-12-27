import { useFrame } from "@react-three/fiber";
import type { Mesh } from "three";
import { audioTimeline } from "./audioTimeline";

// Shape keys on `head` are named after the Rhubarb shapes.
const MOUTH = ["A", "B", "C", "D", "E", "F", "G", "H", "X"];

/**
 * Frame-rate-independent lip-sync hook driven strictly by audioTimeline.cueNow().
 * Writes ONLY mouth targets (A..H, X), leaving eyelids (useBlink) and mood keys untouched.
 */
export function useLipSync(mesh: Mesh | null) {
  useFrame((_, rawDelta) => {
    const weights = mesh?.morphTargetInfluences;
    const dict = mesh?.morphTargetDictionary;
    if (!weights || !dict) return;

    const delta = Math.min(rawDelta, 0.05); // no jump after tab switch
    const shape = audioTimeline.cueNow();
    const blend = 1 - Math.exp(-delta * 25); // identical feel at 30, 60, or 120 fps

    for (const name of MOUTH) {
      const i = dict[name];
      if (i === undefined) continue;
      // Keep neutral rest shape X at 0.0 so jaw/lips stay relaxed when silent
      const target = name === shape && name !== "X" ? 0.9 : 0;
      weights[i] += (target - weights[i]) * blend;
    }
  });
}
