import type { CharacterSkill, EmotionVector, MorphChannel, SkillContext, SkillOutput } from "../core/types";

/**
 * Skill 03 — Facial Expressions
 * Maps 11 rich emotions + micro-expressions cleanly to brows/eyelids/cheeks
 * while guaranteeing zero conflict with lip-sync mouth morphs.
 */
export class FacialExpressionsSkill implements CharacterSkill {
  readonly id = "facial_expressions";
  readonly priority = 50;

  update(ctx: SkillContext, emotion: EmotionVector): SkillOutput {
    const morphs: Partial<Record<MorphChannel, number>> = {};
    const inten = Math.max(0.25, Math.min(1.0, emotion.intensity));
    // Subtle lifelike brow micro-variation during speech
    const speechPulse = ctx.isSpeaking ? 0.08 + Math.max(0, Math.sin(ctx.time * 4.2)) * 0.14 : 0;

    let skinTintStrength = 0;

    switch (emotion.dominant) {
      case "happy":
      case "excited":
      case "confident":
        morphs.happy = Math.min(1, inten * (emotion.dominant === "excited" ? 1.0 : 0.85));
        morphs.brow_up = speechPulse * 0.8;
        break;
      case "angry":
        morphs.angry = Math.min(1, inten);
        morphs.brow_down = Math.min(1, inten * 0.9);
        morphs.squint = Math.min(1, inten * 0.65);
        skinTintStrength = Math.min(1, inten * 0.9);
        break;
      case "surprised":
        morphs.surprised = Math.min(1, inten);
        morphs.brow_up = Math.min(1, inten);
        break;
      case "sad":
      case "concerned":
        morphs.sad = Math.min(1, inten * 0.85);
        morphs.brow_up = Math.min(1, inten * 0.35);
        break;
      case "confused":
      case "curious":
        morphs.confused = Math.min(1, inten * 0.85);
        morphs.brow_up = Math.min(1, 0.35 + speechPulse);
        break;
      case "thinking":
        morphs.squint = 0.28;
        morphs.brow_up = 0.18 + Math.sin(ctx.time * 1.4) * 0.08;
        break;
      default:
        // Gentle friendly baseline warmth based on teacher personality!
        morphs.happy = ctx.profile.personality.warmth * 0.25 + speechPulse * 0.4;
        break;
    }

    // Subtle natural micro-expression asymmetry / organic drift (5-12%, never static mask!)
    if (!ctx.reducedMotion && emotion.dominant !== "angry") {
      const asym = 1 + Math.sin(ctx.time * 0.73) * 0.065;
      if (morphs.happy !== undefined) {
        morphs.happy = Math.min(1, morphs.happy * asym);
      }
      if (morphs.brow_up !== undefined) {
        morphs.brow_up = Math.min(1, morphs.brow_up * (1 + Math.sin(ctx.time * 1.15 + 0.9) * 0.09));
      }
    }

    // Subtle speaking brow accent for expressive cartoon delivery
    if (ctx.isSpeaking && emotion.dominant !== "angry") {
      morphs.brow_up = Math.min(1, (morphs.brow_up ?? 0) + speechPulse * 0.65);
    }

    return { morphs, skinTintStrength };
  }
}
