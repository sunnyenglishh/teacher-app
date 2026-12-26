import type { CharacterSkill, SkillContext, SkillOutput } from "../core/types";

/**
 * Skill 02 — Hand Gestures
 * Speech-rhythm-synchronized procedural arm/forearm/hand gestures layered cleanly
 * over base animation clips (greeting wave, explain open-palm, point toward prop/board,
 * gentle shrug, counting sweep) without mechanical repetition.
 */
export class HandGesturesSkill implements CharacterSkill {
  readonly id = "hand_gestures";
  readonly priority = 30;

  update(ctx: SkillContext): SkillOutput {
    const t = ctx.time;
    const amp = ctx.profile.personality.gestureAmplitude;
    const energy = ctx.isSpeaking ? 0.35 + ctx.lipSync.weight * 0.65 : 0.2;

    // Avoid fighting full-body reaction clips (fall, sneeze, happy_jump, celebrate, facepalm)
    if (
      ctx.clip === "sneeze" ||
      ctx.clip === "happy_jump" ||
      ctx.clip === "celebrate" ||
      ctx.clip === "facepalm" ||
      ctx.charFx === "fall"
    ) {
      return {};
    }

    const armL = { rx: 0, ry: 0, rz: 0 };
    const armR = { rx: 0, ry: 0, rz: 0 };
    const forearmR = { rx: 0, ry: 0, rz: 0 };
    const forearmL = { rx: 0, ry: 0, rz: 0 };

    if (ctx.intent === "greeting") {
      // Friendly wave gesture
      armR.rx = -0.35 * amp;
      armR.rz = -0.25 + Math.sin(t * 7.5) * 0.16 * amp;
      forearmR.rz = Math.sin(t * 7.5) * 0.28 * amp;
    } else if (ctx.intent === "count") {
      // Right hand/pointer tracks the blackboard tally left -> right!
      armR.rx = -0.22 * amp;
      armR.rz = -0.18 + ctx.countProgress * 0.34;
      armL.rx = Math.sin(t * 3.0) * 0.05;
    } else if (ctx.intent === "explain" || ctx.intent === "question") {
      // Non-repetitive dual-harmonic explaining gestures synced with speech energy
      const waveA = Math.sin(t * 2.7) * 0.12 + Math.sin(t * 4.3 + 0.8) * 0.06;
      const waveB = Math.cos(t * 2.1 + 1.2) * 0.10 + Math.sin(t * 3.6) * 0.05;
      armR.rx = waveA * energy * amp;
      armR.rz = -Math.abs(waveB) * 0.14 * energy * amp;
      armL.rx = waveB * energy * amp * 0.75;
      armL.rz = Math.abs(waveA) * 0.12 * energy * amp;
      forearmR.rx = -Math.abs(waveA) * 0.25 * energy * amp;
      forearmL.rx = -Math.abs(waveB) * 0.2 * energy * amp;
      // Subtle aim toward active 3D side prop on right
      if (ctx.hasActiveProp) {
        armR.rz -= 0.16;
      }
    } else if (ctx.intent === "thinking") {
      armR.rx = -0.18;
      armL.rx = -0.06;
    } else if (ctx.intent === "wrong_comedy") {
      // Dramatic playful shrug/shake
      armR.rz = Math.sin(t * 9.0) * 0.1 * amp;
      armL.rz = -Math.sin(t * 9.0) * 0.1 * amp;
    }

    return {
      bones: { armL, armR, forearmL, forearmR },
    };
  }
}
