import type { CharacterSkill, EmotionVector, SkillContext, SkillOutput } from "../core/types";

/**
 * Skill 05 — Head Movement
 * Context-aware agree nods, disagree shakes, curious tilts, speech-prosody micro-nods,
 * and gentle neck coupling so the teacher feels genuinely conversational.
 */
export class HeadMovementSkill implements CharacterSkill {
  readonly id = "head_movement";
  readonly priority = 38;

  update(ctx: SkillContext, emotion: EmotionVector): SkillOutput {
    const t = ctx.time;
    const amp = ctx.profile.personality.headNodAmplitude;

    let rx = Math.sin(t * 0.95) * 0.02 * amp;
    let ry = Math.sin(t * 0.58) * 0.032 * amp;
    let rz = Math.sin(t * 0.72 + 1.1) * 0.018 * amp;

    // Speech rhythm micro-nods scaled by lip-sync energy
    if (ctx.isSpeaking) {
      const energy = ctx.lipSync.weight;
      rx += (Math.sin(t * 5.2) * 0.045 + 0.02) * (0.4 + energy * 0.6) * amp;
      ry += Math.sin(t * 2.1) * 0.04 * amp;
      rz += Math.cos(t * 2.6) * 0.025 * amp;
    }

    // Intent-driven head choreography
    if (ctx.intent === "greeting" || ctx.intent === "praise" || ctx.intent === "agree") {
      // Warm affirmative nod!
      rx += Math.sin(t * 6.4) * 0.08 * amp;
    } else if (ctx.intent === "wrong_comedy") {
      // Playful head shake
      ry += Math.sin(t * 9.5) * 0.11 * amp;
    } else if (ctx.intent === "question" || emotion.dominant === "curious" || emotion.dominant === "confused") {
      // Expressive curious head tilt
      rz += 0.11 * amp;
    } else if (ctx.intent === "thinking") {
      rx -= 0.08;
      ry += 0.12;
      rz += 0.06;
    } else if (ctx.intent === "count") {
      // Track counting progress smoothly from left to right
      ry += 0.22 - ctx.countProgress * 0.44;
      rx -= 0.04;
    } else if (ctx.intent === "listening") {
      // Subtle attentive acknowledgement nod every ~3s
      const nodPulse = Math.max(0, Math.sin(t * 2.1) - 0.55) * 2.2;
      rx += nodPulse * 0.09 * amp;
      rz += Math.sin(t * 0.8) * 0.035;
    }

    return {
      bones: {
        // Split cleanly if rig has a dedicated neck bone; otherwise Head handles it smoothly
        neck: { rx: rx * 0.35, ry: ry * 0.35, rz: rz * 0.3 },
        head: { rx, ry, rz },
      },
    };
  }
}
