import type { CharacterSkill, SkillContext, SkillOutput } from "../core/types";

type IdleMicroAction = "none" | "tilt_curious" | "happy_sigh" | "shoulder_relax";

/**
 * Skill 12 — Idle Behaviour
 * Non-repetitive idle activity scheduler during silence so the teacher
 * NEVER looks frozen or stuck in a mechanical 2-second loop.
 */
export class IdleBehaviourSkill implements CharacterSkill {
  readonly id = "idle_behaviour";
  readonly priority = 12;

  private nextEventIn = 3.2;
  private activeAction: IdleMicroAction = "none";
  private actionRemaining = 0;

  update(ctx: SkillContext): SkillOutput {
    if (ctx.isSpeaking || ctx.clip !== "idle" || ctx.charFx !== "none") {
      return {};
    }

    const dt = ctx.delta;
    const [iMin, iMax] = ctx.profile.personality.idleVariationSec;

    if (this.actionRemaining > 0) {
      this.actionRemaining -= dt;
      if (this.actionRemaining <= 0) {
        this.activeAction = "none";
      }
    } else {
      this.nextEventIn -= dt;
      if (this.nextEventIn <= 0) {
        const pool: IdleMicroAction[] = [
          "tilt_curious",
          "happy_sigh",
          "shoulder_relax",
        ];
        const idx = Math.floor((Math.sin(ctx.time * 12.9898) * 43758.5453) % 1 * pool.length);
        this.activeAction = pool[Math.abs(idx) % pool.length];
        this.actionRemaining = 1.2 + Math.random() * 1.1;
        this.nextEventIn = iMin + Math.random() * (iMax - iMin);
      }
    }

    const motionScale = ctx.reducedMotion ? 0.25 : 1.0;
    const t = ctx.time;
    // Continuous low-amplitude multi-octave harmonic noise (never looks frozen or loop-repetitive)
    const nYaw =
      (Math.sin(t * 0.43) * 0.55 + Math.sin(t * 1.11 + 1.7) * 0.3 + Math.sin(t * 2.37 + 0.4) * 0.15) *
      0.032 *
      motionScale;
    const nPitch =
      (Math.sin(t * 0.37 + 0.8) * 0.6 + Math.sin(t * 0.93 + 2.1) * 0.4) *
      0.02 *
      motionScale;
    const nRoll =
      (Math.sin(t * 0.29 + 2.4) * 0.65 + Math.sin(t * 0.81 + 0.3) * 0.35) *
      0.022 *
      motionScale;

    const envelope =
      Math.sin(Math.min(1, Math.max(0, this.actionRemaining)) * Math.PI * 0.5) * motionScale;

    switch (this.activeAction) {
      case "tilt_curious":
        return {
          bones: { head: { ry: nYaw, rx: nPitch, rz: nRoll + 0.09 * envelope } },
          morphs: { brow_up: 0.35 * envelope },
        };
      case "happy_sigh":
        return {
          bones: {
            spine: { rx: 0.03 * envelope },
            head: { ry: nYaw, rx: nPitch, rz: nRoll },
            shoulderL: { rz: 0.04 * envelope },
            shoulderR: { rz: -0.04 * envelope },
          },
          morphs: { happy: 0.42 * envelope },
        };
      case "shoulder_relax":
        return {
          bones: {
            head: { ry: nYaw, rx: nPitch, rz: nRoll },
            shoulderL: { rz: -0.05 * envelope },
            shoulderR: { rz: 0.05 * envelope },
          },
        };
      default:
        return {
          bones: { head: { ry: nYaw, rx: nPitch, rz: nRoll } },
        };
    }
  }

  reset(): void {
    this.nextEventIn = 3.0;
    this.activeAction = "none";
    this.actionRemaining = 0;
  }
}
