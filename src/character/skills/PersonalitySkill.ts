import type { CharacterProfile, SkillOutput } from "../core/types";

/**
 * Skill 11 — Personality Engine
 * Applies consistent, character-specific energy, warmth, posture, and gesture
 * modulation from declarative CharacterProfile configs so Scientist Uncle,
 * Aryabhata Ji, and Danda Sir each move unmistakably differently.
 */
export class PersonalitySkill {
  applyModulation(output: SkillOutput, profile: CharacterProfile): SkillOutput {
    const p = profile.personality;
    const energyScale = 0.72 + p.energy * 0.42;

    if (output.bones?.head) {
      output.bones.head.rx = (output.bones.head.rx ?? 0) * energyScale;
      output.bones.head.ry = (output.bones.head.ry ?? 0) * energyScale;
    }

    if (profile.id === "danda_sir") {
      // Commanding upright posture with proud slightly lifted chin
      if (output.bones?.spine) {
        output.bones.spine.rx = (output.bones.spine.rx ?? 0) - 0.032;
      }
      if (output.bones?.head) {
        output.bones.head.rx = (output.bones.head.rx ?? 0) - 0.02;
      }
    } else if (profile.id === "scientist") {
      // Curious playful micro-tilt while explaining science & math
      if (output.bones?.head) {
        output.bones.head.rz = (output.bones.head.rz ?? 0) + 0.022;
      }
    } else if (profile.id === "aryabhata") {
      // Calm balanced sage posture with gentle grounded warmth
      if (output.bones?.armL) {
        output.bones.armL.rx = (output.bones.armL.rx ?? 0) * 0.85;
      }
      if (output.bones?.armR) {
        output.bones.armR.rx = (output.bones.armR.rx ?? 0) * 0.85;
      }
    }

    // Warm teachers carry a subtle friendly baseline micro-smile
    if (output.morphs && p.warmth > 0.85 && !output.morphs.angry) {
      const bonus = profile.id === "aryabhata" ? 0.12 : 0.08;
      output.morphs.happy = Math.min(1, (output.morphs.happy ?? 0) + bonus);
    }

    return output;
  }
}
