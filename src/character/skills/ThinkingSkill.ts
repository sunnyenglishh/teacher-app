import type { CharacterSkill, EmotionVector, SkillContext, SkillOutput } from "../core/types";

/**
 * Skill 09 — Thinking Behaviour
 * Expressive pondering pose: gentle head tilt, subtle brow knit/raise oscillation,
 * calm breathing pause, and smooth transition out into speaking.
 */
export class ThinkingSkill implements CharacterSkill {
  readonly id = "thinking";
  readonly priority = 36;

  update(ctx: SkillContext, emotion: EmotionVector): SkillOutput {
    if (emotion.dominant !== "thinking" && ctx.intent !== "thinking") return {};
    const t = ctx.time;
    const sway = Math.sin(t * 1.15);

    return {
      bones: {
        head: {
          rx: -0.05 + sway * 0.02,
          ry: 0.08 + sway * 0.04,
          rz: 0.07,
        },
        spine: { rx: -0.02, rz: sway * 0.015 },
      },
      morphs: {
        squint: 0.22 + Math.max(0, sway) * 0.12,
        confused: 0.28,
      },
    };
  }
}
