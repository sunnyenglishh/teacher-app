export type CharacterState =
  | "idle"
  | "explaining"
  | "happy"
  | "angry"
  | "teaching"
  | "celebrating";

export interface VisualDemo {
  type: "balloons-add" | "alphabet" | "color" | "balloons-count";
  boardTitle: string;
  boardLine1: string;
  boardLine2: string;
  groupA?: number;
  groupB?: number;
  balloonColorA?: string;
  balloonColorB?: string;
  highlightColor?: string;
}

export interface McqQuestion {
  id: number;
  subject: string;
  emoji: string;
  question: string;
  options: string[];
  correctIndex: number;
  introLine: string;
  happyLine: string;
  angryLine: string;
  teachingLine: string;
  explanation: string;
  visualDemo: VisualDemo;
}

/**
 * Blender (.glb) Animation Clip mapping for React Three Fiber integration.
 * Place your custom rigged Blender character at /public/models/teacher.glb
 * with these clip names to switch seamlessly from the built-in 3D character.
 */
export const BLENDER_CLIP_MAP: Record<CharacterState, string> = {
  idle: "Idle",
  explaining: "Talking",
  happy: "Happy",
  angry: "Angry",
  teaching: "PointingBoard",
  celebrating: "Celebrate",
};

export const CHARACTER_STATE_META: Record<
  CharacterState,
  { labelHi: string; badgeClass: string }
> = {
  idle: {
    labelHi: "क्लास में खड़े हैं",
    badgeClass: "bg-slate-800/80 text-white border-white/20",
  },
  explaining: {
    labelHi: "सवाल पूछ रहे हैं",
    badgeClass: "bg-blue-600/90 text-white border-blue-300/40",
  },
  happy: {
    labelHi: "वाह! बहुत खुश हैं 🎉",
    badgeClass: "bg-emerald-600/90 text-white border-emerald-300/40",
  },
  angry: {
    labelHi: "गुस्सा! पास आ रहे हैं 😠",
    badgeClass: "bg-rose-600/90 text-white border-rose-300/40",
  },
  teaching: {
    labelHi: "ब्लैकबोर्ड पर समझा रहे हैं 🎈",
    badgeClass: "bg-amber-500/95 text-slate-950 border-amber-200/60",
  },
  celebrating: {
    labelHi: "शाबाश! चैंपियन 🏆",
    badgeClass: "bg-purple-600/90 text-white border-purple-300/40",
  },
};
