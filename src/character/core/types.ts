export type CharacterId = "scientist" | "aryabhata" | "danda_sir" | "meethi_madam" | "gappu_robot" | "guddi" | "sheru";

export type BaseClipName =
  | "idle"
  | "talking"
  | "happy_jump"
  | "angry"
  | "counting"
  | "facepalm"
  | "celebrate"
  | "sneeze";

export type EmotionName =
  | "neutral"
  | "happy"
  | "sad"
  | "surprised"
  | "confused"
  | "curious"
  | "excited"
  | "confident"
  | "concerned"
  | "angry"
  | "thinking";

export type GestureName =
  | "none"
  | "wave"
  | "explain"
  | "open_palm"
  | "point_board"
  | "point_prop"
  | "count"
  | "shrug"
  | "celebrate"
  | "nod_yes"
  | "shake_no";

export type ConversationIntent =
  | "idle"
  | "greeting"
  | "explain"
  | "question"
  | "count"
  | "agree"
  | "praise"
  | "wrong_comedy"
  | "thinking"
  | "listening"
  | "farewell"
  | "sneeze";

export type CanonicalBone =
  | "root"
  | "hips"
  | "spine"
  | "chest"
  | "neck"
  | "head"
  | "jaw"
  | "eyeL"
  | "eyeR"
  | "shoulderL"
  | "shoulderR"
  | "armL"
  | "armR"
  | "forearmL"
  | "forearmR"
  | "handL"
  | "handR"
  | "legL"
  | "legR";

export type RhubarbCue = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "X";

export type VisemeName = "closed" | "aa" | "ee" | "oo" | "uu" | "m" | "ff";

export interface LipSyncSample {
  cue: RhubarbCue;
  viseme: VisemeName;
  weight: number; // 0..1
  isSpeaking: boolean;
  source: "rhubarb" | "analyser" | "idle";
}

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface BoneOffset {
  rx?: number;
  ry?: number;
  rz?: number;
  px?: number;
  py?: number;
  pz?: number;
}

export type MorphChannel =
  | "viseme_A"
  | "viseme_B"
  | "viseme_C"
  | "viseme_D"
  | "viseme_E"
  | "viseme_F"
  | "viseme_G"
  | "viseme_H"
  | "viseme_X"
  | "blink"
  | "look_left"
  | "look_right"
  | "look_up"
  | "look_down"
  | "happy"
  | "angry"
  | "surprised"
  | "sad"
  | "confused"
  | "brow_up"
  | "brow_down"
  | "squint";

export interface SkillOutput {
  bones?: Partial<Record<CanonicalBone, BoneOffset>>;
  rootOffset?: Partial<BoneOffset>;
  morphs?: Partial<Record<MorphChannel, number>>;
  skinTintStrength?: number; // 0..1 towards angry tint
}

export interface PersonalityTraits {
  warmth: number; // 0..1
  energy: number; // 0..1
  strictness: number; // 0..1
  humor: number; // 0..1
  breathRateHz: number; // e.g. 0.24 Hz
  blinkIntervalSec: [number, number]; // [min, max]
  saccadeIntervalSec: [number, number];
  gestureAmplitude: number; // 0.5..1.5
  headNodAmplitude: number; // 0.5..1.5
  idleVariationSec: [number, number];
}

export interface CharacterProfile {
  id: CharacterId;
  displayName: string;
  originalModelUrl: string;
  enhancedModelUrl?: string;
  baseSkinRgb: [number, number, number];
  angrySkinRgb: [number, number, number];
  boneMap: Partial<Record<CanonicalBone, string[]>>;
  morphMap: Record<MorphChannel, string[]>;
  personality: PersonalityTraits;
  noseHitboxOffset: [number, number, number];
  cameraBaseY: number;
  cameraBaseZ: number;
}

export interface SkillContext {
  time: number; // elapsed seconds
  delta: number; // clamped delta seconds
  profile: CharacterProfile;
  clip: BaseClipName;
  emotion: EmotionName;
  intent: ConversationIntent;
  isSpeaking: boolean;
  isListening: boolean;
  lipSync: LipSyncSample;
  rareEvent: "none" | "flask_boom" | "chair_tip";
  charFx: "none" | "dizzy" | "fall" | "steam" | "hop";
  hasActiveProp: boolean;
  countProgress: number; // 0..1 while counting
  subtitle: string;
  pointerGaze?: { x: number; y: number }; // optional normalized -1..1
  reducedMotion?: boolean; // accessibility: tones down idle sway & secondary motion
}

export interface EmotionVector {
  valence: number; // -1 (negative) .. +1 (positive)
  arousal: number; // 0 (calm) .. +1 (high energy)
  intensity: number; // 0..1
  dominant: EmotionName;
}

export interface CharacterSkill {
  readonly id: string;
  readonly priority: number;
  update(ctx: SkillContext, emotion: EmotionVector): SkillOutput;
  reset?(): void;
}
