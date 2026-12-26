import type { CharacterSkill, SkillContext, SkillOutput } from "../core/types";

/**
 * Skill 04 — Eye Movement
 * Natural random + occasional double blinks with eyes ALWAYS locked directly
 * toward the viewer / camera.
 */
export class EyeMovementSkill implements CharacterSkill {
  readonly id = "eye_movement";
  readonly priority = 40;

  private blinkCountdown = 2.0;
  private blinkPhase = 0; // >0 while actively blinking
  private pendingDoubleBlink = false;

  update(ctx: SkillContext): SkillOutput {
    const dt = ctx.delta;
    const [bMin, bMax] = ctx.profile.personality.blinkIntervalSec;

    // 1. Natural blink scheduler (with occasional lifelike double-blink!)
    let blinkWeight = 0;
    if (this.blinkPhase > 0) {
      this.blinkPhase -= dt;
      blinkWeight = this.blinkPhase > 0 ? 1.0 : 0.0;
      if (this.blinkPhase <= 0 && this.pendingDoubleBlink) {
        this.pendingDoubleBlink = false;
        this.blinkCountdown = 0.14;
      }
    } else {
      this.blinkCountdown -= dt;
      if (this.blinkCountdown <= 0) {
        this.blinkPhase = 0.16;
        blinkWeight = 1.0;
        const doDouble = Math.random() < 0.18;
        this.pendingDoubleBlink = doDouble;
        this.blinkCountdown = doDouble
          ? 0.28
          : bMin + Math.random() * (bMax - bMin);
      }
    }

    // 2. Always keep eyes locked directly toward the viewer / camera
    return {
      morphs: {
        blink: blinkWeight,
        look_left: 0,
        look_right: 0,
        look_up: 0,
        look_down: 0,
      },
      bones: {
        eyeL: { ry: 0, rx: 0 },
        eyeR: { ry: 0, rx: 0 },
      },
    };
  }

  reset(): void {
    this.blinkCountdown = 1.8;
    this.blinkPhase = 0;
    this.pendingDoubleBlink = false;
  }
}
