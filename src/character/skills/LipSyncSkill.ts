import { clampVisemeMorph } from "@/lib/morphGuard";
import type { CharacterSkill, MorphChannel, SkillContext, SkillOutput } from "../core/types";

const CUE_TO_CHANNEL: Record<string, MorphChannel> = {
  A: "viseme_A",
  B: "viseme_B",
  C: "viseme_C",
  D: "viseme_D",
  E: "viseme_E",
  F: "viseme_F",
  G: "viseme_G",
  H: "viseme_H",
  X: "viseme_X",
};

/**
 * Skill 01 — Advanced Lip Sync
 * Supports Hindi/English Rhubarb A..H/X cues, real-time 3-band FFT formant fallback,
 * optional jaw-bone rotation coupling, and strict mouth closure on silence.
 */
export class LipSyncSkill implements CharacterSkill {
  readonly id = "lip_sync";
  readonly priority = 60; // Highest — owns mouth & jaw

  private silenceTimer = 0;

  update(ctx: SkillContext): SkillOutput {
    const lip = ctx.lipSync;
    if (!lip.isSpeaking || lip.cue === "X" || lip.weight < 0.02) {
      this.silenceTimer += ctx.delta;
      return {
        morphs: {
          viseme_A: 0,
          viseme_B: 0,
          viseme_C: 0,
          viseme_D: 0,
          viseme_E: 0,
          viseme_F: 0,
          viseme_G: 0,
          viseme_H: 0,
          viseme_X: 1.0,
        },
        bones: { jaw: { rx: 0 } },
      };
    }

    this.silenceTimer = 0;
    const w = clampVisemeMorph(lip.weight);
    const channel = CUE_TO_CHANNEL[lip.cue] ?? "viseme_D";

    // Subtle jaw opening proportional to vowel openness (bilabials A/X stay closed!)
    const jawFactor =
      lip.cue === "D" ? 0.22 :
      lip.cue === "C" ? 0.14 :
      lip.cue === "E" ? 0.12 :
      lip.cue === "H" ? 0.11 :
      lip.cue === "B" ? 0.07 :
      lip.cue === "F" ? 0.06 :
      lip.cue === "G" ? 0.05 : 0.0;

    return {
      morphs: { [channel]: w },
      bones: { jaw: { rx: jawFactor * w } },
    };
  }

  getSilenceDuration(): number {
    return this.silenceTimer;
  }

  reset(): void {
    this.silenceTimer = 0;
  }
}
