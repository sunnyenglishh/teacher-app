import * as THREE from "three";
import { BoneMapper } from "../core/boneMapper";
import { MorphArbiter } from "../core/morphArbiter";
import { detectConversationIntent } from "../core/intentDetector";
import type {
  BoneOffset,
  CanonicalBone,
  CharacterProfile,
  CharacterSkill,
  EmotionVector,
  MorphChannel,
  SkillContext,
  SkillOutput,
} from "../core/types";
import { BreathingSkill } from "../skills/BreathingSkill";
import { BodyLanguageSkill } from "../skills/BodyLanguageSkill";
import { IdleBehaviourSkill } from "../skills/IdleBehaviourSkill";
import { HandGesturesSkill } from "../skills/HandGesturesSkill";
import { ListeningSkill } from "../skills/ListeningSkill";
import { ThinkingSkill } from "../skills/ThinkingSkill";
import { HeadMovementSkill } from "../skills/HeadMovementSkill";
import { EyeMovementSkill } from "../skills/EyeMovementSkill";
import { FacialExpressionsSkill } from "../skills/FacialExpressionsSkill";
import { LipSyncSkill } from "../skills/LipSyncSkill";
import { EmotionEngineSkill } from "../skills/EmotionEngineSkill";
import { PersonalitySkill } from "../skills/PersonalitySkill";
import { SecondaryMotionSkill } from "../skills/SecondaryMotionSkill";

export interface OrchestratorFrameResult {
  rootOffset: Required<BoneOffset>;
  skinTintStrength: number;
  emotion: EmotionVector;
  intent: SkillContext["intent"];
}

/**
 * Skill 13 — Animation Orchestrator
 * Coordinates all 12 independent skills simultaneously via a deterministic
 * priority stack:
 *   1. Breathing & Idle (base organic motion)
 *   2. Body Language (posture, weight shift, comedy FX)
 *   3. Hand Gestures (speech-synced arms/forearms/prop tracking)
 *   4. Listening & Thinking behaviour
 *   5. Head & Eye Movement (attention, saccades, double blink)
 *   6. Facial Expressions & Emotion Engine (brows/eyelids, zero mouth conflict)
 *   7. Lip Sync (highest priority — exclusive mouth & jaw control)
 *
 * Applies bone offsets cleanly on top of the active THREE.AnimationMixer pose
 * and arbitrates morph targets with exponential damping and zero GC churn.
 */
export class AnimationOrchestrator {
  readonly boneMapper = new BoneMapper();
  readonly morphArbiter = new MorphArbiter();

  private readonly emotionEngine = new EmotionEngineSkill();
  private readonly personalitySkill = new PersonalitySkill();
  private readonly skills: CharacterSkill[];

  // Reusable scratch buffers to avoid per-frame allocations
  private readonly mergedBones: Partial<Record<CanonicalBone, BoneOffset>> = {};
  private readonly mergedMorphs: Partial<Record<MorphChannel, number>> = {};
  private readonly rootOffset: Required<BoneOffset> = {
    rx: 0,
    ry: 0,
    rz: 0,
    px: 0,
    py: 0,
    pz: 0,
  };

  constructor() {
    this.skills = [
      new BreathingSkill(),           // p=10
      new IdleBehaviourSkill(),       // p=12
      new BodyLanguageSkill(),        // p=20
      new HandGesturesSkill(),        // p=30
      new ListeningSkill(),           // p=34
      new ThinkingSkill(),            // p=36
      new HeadMovementSkill(),        // p=38
      new EyeMovementSkill(),         // p=40
      new SecondaryMotionSkill(),     // p=44 (spring physics & inertia)
      new FacialExpressionsSkill(),   // p=50
      new LipSyncSkill(),             // p=60 (highest)
    ].sort((a, b) => a.priority - b.priority);
  }

  bind(root: THREE.Object3D, profile: CharacterProfile): {
    boneCaps: ReturnType<BoneMapper["getCapabilities"]>;
    morphKeys: string[];
  } {
    this.boneMapper.bind(root, profile);
    const morphKeys = this.morphArbiter.bind(root);
    this.reset();
    return {
      boneCaps: this.boneMapper.getCapabilities(),
      morphKeys,
    };
  }

  reset(): void {
    this.emotionEngine.reset();
    for (const s of this.skills) {
      s.reset?.();
    }
  }

  update(rawCtx: Omit<SkillContext, "intent"> & { intent?: SkillContext["intent"] }): OrchestratorFrameResult {
    const intent =
      rawCtx.intent ??
      detectConversationIntent({
        clip: rawCtx.clip,
        emotion: rawCtx.emotion,
        subtitle: rawCtx.subtitle,
        isSpeaking: rawCtx.isSpeaking,
        isListening: rawCtx.isListening,
      });

    const clampedDelta = Math.min(Math.max(rawCtx.delta, 0.001), 0.05);
    const ctx: SkillContext = { ...rawCtx, delta: clampedDelta, intent };
    const emotion = this.emotionEngine.update(ctx);

    // Clear reusable accumulators
    for (const k in this.mergedBones) delete this.mergedBones[k as CanonicalBone];
    for (const k in this.mergedMorphs) delete this.mergedMorphs[k as MorphChannel];
    this.rootOffset.rx = 0;
    this.rootOffset.ry = 0;
    this.rootOffset.rz = 0;
    this.rootOffset.px = 0;
    this.rootOffset.py = 0;
    this.rootOffset.pz = 0;
    let skinTintStrength = 0;

    // Run every skill in strict priority order (additive for bones, max-blend for morphs)
    for (let i = 0; i < this.skills.length; i++) {
      const out: SkillOutput = this.skills[i].update(ctx, emotion);

      if (out.bones) {
        for (const bKey in out.bones) {
          const bone = bKey as CanonicalBone;
          const add = out.bones[bone];
          if (!add) continue;
          const prev = this.mergedBones[bone];
          if (!prev) {
            this.mergedBones[bone] = {
              rx: add.rx ?? 0,
              ry: add.ry ?? 0,
              rz: add.rz ?? 0,
              px: add.px ?? 0,
              py: add.py ?? 0,
              pz: add.pz ?? 0,
            };
          } else {
            prev.rx = (prev.rx ?? 0) + (add.rx ?? 0);
            prev.ry = (prev.ry ?? 0) + (add.ry ?? 0);
            prev.rz = (prev.rz ?? 0) + (add.rz ?? 0);
            prev.px = (prev.px ?? 0) + (add.px ?? 0);
            prev.py = (prev.py ?? 0) + (add.py ?? 0);
            prev.pz = (prev.pz ?? 0) + (add.pz ?? 0);
          }
        }
      }

      if (out.rootOffset) {
        this.rootOffset.rx += out.rootOffset.rx ?? 0;
        this.rootOffset.ry += out.rootOffset.ry ?? 0;
        this.rootOffset.rz += out.rootOffset.rz ?? 0;
        this.rootOffset.px += out.rootOffset.px ?? 0;
        this.rootOffset.py += out.rootOffset.py ?? 0;
        this.rootOffset.pz += out.rootOffset.pz ?? 0;
      }

      if (out.morphs) {
        for (const mKey in out.morphs) {
          const ch = mKey as MorphChannel;
          const val = out.morphs[ch];
          if (val === undefined) continue;
          const prev = this.mergedMorphs[ch] ?? 0;
          if (val > prev) this.mergedMorphs[ch] = val;
        }
      }

      if (out.skinTintStrength && out.skinTintStrength > skinTintStrength) {
        skinTintStrength = out.skinTintStrength;
      }
    }

    // Apply Personality modulation (Skill 11)
    this.personalitySkill.applyModulation(
      { bones: this.mergedBones, morphs: this.mergedMorphs },
      ctx.profile
    );

    // Gently attenuate root sway when reduced-motion accessibility mode is enabled
    if (ctx.reducedMotion) {
      this.rootOffset.rx *= 0.25;
      this.rootOffset.ry *= 0.25;
      this.rootOffset.rz *= 0.25;
      this.rootOffset.px *= 0.25;
      this.rootOffset.py *= 0.35;
      this.rootOffset.pz *= 0.25;
    }

    // Push resolved procedural pose onto bones & morphs
    this.boneMapper.applyAdditiveOffsets(this.mergedBones);
    this.morphArbiter.apply(this.mergedMorphs, ctx.profile, ctx.delta, ctx.isSpeaking);

    return {
      rootOffset: this.rootOffset,
      skinTintStrength,
      emotion,
      intent,
    };
  }
}
