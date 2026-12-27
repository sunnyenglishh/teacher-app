import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Mesh } from "three";

const CLOSE = 0.1;
const HOLD = 0.035;
const OPEN = 0.165;

const ease = (x: number) => x * x * (3 - 2 * x);

function weight(t: number): number {
  if (t < 0 || t > CLOSE + HOLD + OPEN) return 0;
  if (t < CLOSE) return ease(t / CLOSE);
  if (t < CLOSE + HOLD) return 1;
  return 1 - ease((t - CLOSE - HOLD) / OPEN);
}

/**
 * Natural eased eyelid blink with 15% occasional double-blink.
 * Writes ONLY the blink morph target, leaving lip-sync viseme weights untouched.
 * Defaults to lowercase "blink" (matching our Blender GLBs) and falls back to "Blink".
 */
export function useBlink(mesh: Mesh | null, morphName = "blink") {
  const clock = useRef({ t: 0, next: 1.5 });

  useFrame((_, delta) => {
    const dict = mesh?.morphTargetDictionary;
    const influences = mesh?.morphTargetInfluences;
    if (!dict || !influences) return;

    const index = dict[morphName] ?? dict["Blink"] ?? dict["blink"];
    if (index === undefined) return;

    const c = clock.current;
    c.t += Math.min(delta, 0.05); // prevent jump after tab switch
    const since = c.t - c.next;
    influences[index] = weight(since);

    if (since > CLOSE + HOLD + OPEN) {
      const isDouble = Math.random() < 0.15;
      c.next = c.t + (isDouble ? 0.08 : 2.5 + Math.random() * 3);
    }
  });
}
