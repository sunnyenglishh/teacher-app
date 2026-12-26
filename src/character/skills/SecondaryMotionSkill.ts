import type { CharacterSkill, EmotionVector, SkillContext, SkillOutput } from "../core/types";

interface SpringState {
  x: number;
  v: number;
}

const stepSpring = (
  state: SpringState,
  target: number,
  omega: number,
  dt: number,
  limitRad: number
): number => {
  const diff = state.x - target;
  const exp = Math.exp(-omega * dt);
  const temp = (state.v + omega * diff) * dt;
  state.v = (state.v - omega * temp) * exp;
  state.x = Math.max(-limitRad, Math.min(limitRad, target + (diff + temp) * exp));
  return state.x;
};

/**
 * Secondary Motion Skill (SpringBone-compatible solver with delta clamping & angle limits).
 * - Automatically drives gentle spring inertia follow-through on existing 7-bone rigs
 *   (subtle lag on head/spine when speaking energy or emotions shift).
 * - Ready to drive hair/cloth/ear SpringBone chains automatically when upgraded rigs expose them.
 */
export class SecondaryMotionSkill implements CharacterSkill {
  readonly id = "secondary_motion";
  readonly priority = 44;

  private headRollSpring: SpringState = { x: 0, v: 0 };
  private headPitchSpring: SpringState = { x: 0, v: 0 };
  private spineSwaySpring: SpringState = { x: 0, v: 0 };
  private prevArousal = 0.25;
  private prevSpeaking = false;

  update(ctx: SkillContext, emotion: EmotionVector): SkillOutput {
    if (ctx.reducedMotion) return {};

    const dt = Math.min(Math.max(ctx.delta, 0.001), 0.05);
    const arousalImpulse = (emotion.arousal - this.prevArousal) * 0.45;
    const speakStartKick = ctx.isSpeaking && !this.prevSpeaking ? 0.032 : 0;

    this.prevArousal = emotion.arousal;
    this.prevSpeaking = ctx.isSpeaking;

    // Gentle inertia target from pointer gaze lag + speech energy impulse
    const targetRoll = (ctx.pointerGaze?.x ?? 0) * -0.024;
    const targetPitch = speakStartKick + Math.max(-0.04, Math.min(0.04, arousalImpulse));
    const targetSpine = Math.sin(ctx.time * 0.85) * 0.008 * (0.6 + emotion.arousal);

    const roll = stepSpring(this.headRollSpring, targetRoll, 7.5, dt, 0.14);
    const pitch = stepSpring(this.headPitchSpring, targetPitch, 9.0, dt, 0.14);
    const spine = stepSpring(this.spineSwaySpring, targetSpine, 6.0, dt, 0.08);

    return {
      bones: {
        head: { rz: roll, rx: pitch },
        spine: { rz: spine },
      },
    };
  }

  reset(): void {
    this.headRollSpring = { x: 0, v: 0 };
    this.headPitchSpring = { x: 0, v: 0 };
    this.spineSwaySpring = { x: 0, v: 0 };
    this.prevArousal = 0.25;
    this.prevSpeaking = false;
  }
}
