import type { CharacterSkill, EmotionVector, SkillContext, SkillOutput } from "../core/types";

/**
 * Skill 06 — Breathing
 * Organic multi-harmonic chest, spine, and shoulder breathing cycle.
 * Adapts cadence & depth to arousal (excited/angry breathes faster & deeper)
 * and softens subtly during calm listening/idle.
 */
export class BreathingSkill implements CharacterSkill {
  readonly id = "breathing";
  readonly priority = 10;

  update(ctx: SkillContext, emotion: EmotionVector): SkillOutput {
    const t = ctx.time;
    const baseHz = ctx.profile.personality.breathRateHz;
    const arousalBoost = 1 + emotion.arousal * 0.45 + (ctx.isSpeaking ? 0.15 : 0);
    const omega = Math.PI * 2 * baseHz * arousalBoost;

    // Asymmetric inhale/exhale curve (feels organic, never robotic pure sine!)
    const raw = Math.sin(t * omega);
    const secondary = Math.sin(t * omega * 0.5 + 0.9) * 0.18;
    const breath = raw * 0.85 + secondary;
    const motionScale = ctx.reducedMotion ? 0.35 : 1.0;
    const depth = (ctx.isSpeaking ? 1.15 : 1.0) * (1 + emotion.arousal * 0.35) * motionScale;

    return {
      bones: {
        spine: {
          rx: breath * 0.018 * depth,
          py: Math.max(0, breath) * 0.006 * depth,
        },
        chest: {
          rx: breath * 0.024 * depth,
        },
        shoulderL: { rz: breath * 0.022 * depth },
        shoulderR: { rz: -breath * 0.022 * depth },
      },
      rootOffset: {
        py: Math.max(0, breath) * 0.004 * depth,
      },
    };
  }
}
