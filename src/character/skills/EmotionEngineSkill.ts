import * as THREE from "three";
import { WRONG_EXPRESSION_CAP } from "@/lib/morphGuard";
import type { EmotionName, EmotionVector, SkillContext } from "../core/types";

const EMOTION_TARGETS: Record<EmotionName, { valence: number; arousal: number; intensity: number }> = {
  neutral: { valence: 0.2, arousal: 0.25, intensity: 0.45 },
  happy: { valence: 0.85, arousal: 0.65, intensity: 0.9 },
  excited: { valence: 0.95, arousal: 0.95, intensity: 1.0 },
  confident: { valence: 0.7, arousal: 0.55, intensity: 0.8 },
  curious: { valence: 0.45, arousal: 0.55, intensity: 0.7 },
  surprised: { valence: 0.15, arousal: 0.92, intensity: 0.95 },
  thinking: { valence: 0.1, arousal: 0.35, intensity: 0.65 },
  confused: { valence: -0.2, arousal: 0.48, intensity: WRONG_EXPRESSION_CAP },
  concerned: { valence: -0.45, arousal: 0.52, intensity: WRONG_EXPRESSION_CAP },
  sad: { valence: -0.75, arousal: 0.22, intensity: WRONG_EXPRESSION_CAP },
  angry: { valence: -0.82, arousal: 0.72, intensity: WRONG_EXPRESSION_CAP },
};

/**
 * Skill 10 — Emotion Engine
 * Continuous valence/arousal model with frame-rate-independent damping so
 * emotional transitions glide smoothly rather than snapping abruptly.
 */
export class EmotionEngineSkill {
  private current: EmotionVector = {
    valence: 0.6,
    arousal: 0.45,
    intensity: 0.7,
    dominant: "happy",
  };

  update(ctx: SkillContext): EmotionVector {
    let desired: EmotionName = ctx.emotion;

    if (ctx.clip === "celebrate" || ctx.clip === "happy_jump") {
      desired = "excited";
    } else if (ctx.clip === "sneeze") {
      desired = "surprised";
    } else if (ctx.intent === "greeting" && ctx.emotion === "neutral") {
      desired = "happy";
    } else if (ctx.intent === "question" && ctx.emotion === "neutral") {
      desired = "curious";
    } else if (ctx.charFx === "dizzy" || ctx.charFx === "fall") {
      desired = "surprised";
    }

    const target = EMOTION_TARGETS[desired] ?? EMOTION_TARGETS.neutral;
    const dt = Math.min(Math.max(ctx.delta, 0.001), 0.1);
    const lambda = 4.2;

    this.current.valence = THREE.MathUtils.damp(this.current.valence, target.valence, lambda, dt);
    this.current.arousal = THREE.MathUtils.damp(this.current.arousal, target.arousal, lambda, dt);
    this.current.intensity = THREE.MathUtils.damp(this.current.intensity, target.intensity, lambda, dt);
    this.current.dominant = desired;

    return {
      valence: this.current.valence,
      arousal: this.current.arousal,
      intensity: this.current.intensity,
      dominant: this.current.dominant,
    };
  }

  reset(): void {
    this.current = { valence: 0.6, arousal: 0.45, intensity: 0.7, dominant: "happy" };
  }
}
