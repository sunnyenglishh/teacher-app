import type { CharacterSkill, EmotionVector, SkillContext, SkillOutput } from "../core/types";

/**
 * Skill 07 — Body Language
 * Natural weight shifting, posture, torso rotation, and comedic physical reactions
 * (fall, dizzy, steam tremble, playful hop, chair_tip wobble, angry lean-in).
 */
export class BodyLanguageSkill implements CharacterSkill {
  readonly id = "body_language";
  readonly priority = 20;

  update(ctx: SkillContext, emotion: EmotionVector): SkillOutput {
    const t = ctx.time;

    // Gentle organic weight shift between feet when calm
    let targetX = Math.sin(t * 0.42) * 0.025 + Math.sin(t * 0.19 + 1.4) * 0.015;
    let targetY = 0;
    let targetZ = 0;
    let rotX = 0;
    let rotY = Math.sin(t * 0.35) * 0.03;
    let rotZ = Math.sin(t * 0.42) * 0.015;

    if (ctx.clip === "angry") {
      targetZ = 0.65;
      rotX += 0.06;
    } else if (ctx.clip === "counting") {
      targetZ = -0.1;
      targetX = -0.55 + ctx.countProgress * 0.55;
      rotY = 0.25 - ctx.countProgress * 0.45;
    }

    if (ctx.charFx === "fall") {
      targetX = -0.12;
      targetY = -0.14 + Math.abs(Math.sin(t * 7)) * 0.05;
      rotZ = -0.78 + Math.sin(t * 8) * 0.08;
    } else if (ctx.charFx === "hop") {
      targetY = Math.abs(Math.sin(t * 10)) * 0.22;
    } else if (ctx.charFx === "steam") {
      targetX += Math.sin(t * 36) * 0.04;
    } else if (ctx.charFx === "dizzy") {
      rotY = Math.sin(t * 3.8) * 0.42;
      rotX = Math.cos(t * 6.5) * 0.14;
      rotZ = Math.sin(t * 6.5) * 0.26;
    } else if (ctx.rareEvent === "chair_tip") {
      rotZ = Math.sin(t * 14) * 0.28;
    } else if (emotion.dominant === "excited") {
      targetY += Math.abs(Math.sin(t * 5.2)) * 0.02;
    }

    return {
      rootOffset: {
        px: targetX,
        py: targetY,
        pz: targetZ,
        rx: rotX,
        ry: rotY,
        rz: rotZ,
      },
      bones: {
        hips: { rz: Math.sin(t * 0.42) * 0.018 },
        spine: {
          ry: ctx.isSpeaking ? Math.sin(t * 1.1) * 0.035 : Math.sin(t * 0.45) * 0.02,
          rx: ctx.isListening ? 0.04 : 0, // slight lean-in when listening!
        },
      },
    };
  }
}
