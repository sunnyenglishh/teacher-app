import type { CharacterSkill, SkillContext, SkillOutput } from "../core/types";

/**
 * Skill 08 — Listening Behaviour
 * Active when the teacher is waiting/listening to the child:
 * gentle lean-in, calm attentive smile, periodic acknowledgement nods.
 */
export class ListeningSkill implements CharacterSkill {
  readonly id = "listening";
  readonly priority = 34;

  update(ctx: SkillContext): SkillOutput {
    if (!ctx.isListening || ctx.isSpeaking) return {};
    const t = ctx.time;
    const ackWave = Math.max(0, Math.sin(t * 1.9 - 0.6) - 0.65) * 2.8;

    return {
      bones: {
        spine: { rx: 0.035 },
        head: { rx: ackWave * 0.075, rz: 0.035 * Math.sin(t * 0.6) },
      },
      morphs: {
        happy: 0.35 + ackWave * 0.15,
        brow_up: ackWave * 0.18,
      },
    };
  }
}
