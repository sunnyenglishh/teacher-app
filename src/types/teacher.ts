export type CharacterState =
  | "idle"
  | "explaining"
  | "happy"
  | "angry"
  | "upset"
  | "celebrating";

export interface McqQuestion {
  id: number;
  subject: string;
  question: string;
  options: string[];
  correctIndex: number;
  introLine: string;
  happyLine: string;
  angryLine: string;
  upsetLine: string;
  explanation: string;
}

/**
 * Blender (.glb) Animation Clip mapping for React Three Fiber integration.
 * Export your Blender armature with these action names to plug in seamlessly.
 */
export const BLENDER_CLIP_MAP: Record<CharacterState, string> = {
  idle: "Idle",
  explaining: "Talking",
  happy: "Happy",
  angry: "Angry",
  upset: "Upset",
  celebrating: "Celebrate",
};

export const CHARACTER_STATE_META: Record<
  CharacterState,
  { labelHi: string; badgeClass: string; stageGlow: string }
> = {
  idle: {
    labelHi: "इंतज़ार कर रहे हैं",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    stageGlow: "from-sky-50 via-white to-indigo-50",
  },
  explaining: {
    labelHi: "समझा रहे हैं",
    badgeClass: "bg-blue-100 text-blue-800 border-blue-200",
    stageGlow: "from-blue-50 via-white to-cyan-50",
  },
  happy: {
    labelHi: "बहुत खुश हैं!",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    stageGlow: "from-emerald-50 via-white to-teal-50",
  },
  angry: {
    labelHi: "गुस्सा हो गए!",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
    stageGlow: "from-rose-100 via-orange-50 to-red-50",
  },
  upset: {
    labelHi: "नाराज़ हो गए...",
    badgeClass: "bg-amber-100 text-amber-900 border-amber-200",
    stageGlow: "from-amber-50 via-slate-50 to-indigo-50",
  },
  celebrating: {
    labelHi: "शाबाश! क्विज़ पूरा",
    badgeClass: "bg-purple-100 text-purple-800 border-purple-200",
    stageGlow: "from-purple-50 via-pink-50 to-amber-50",
  },
};
