"use client";

import dynamic from "next/dynamic";
import {
  BLENDER_CLIP_MAP,
  CHARACTER_STATE_META,
  type CharacterState,
  type VisualDemo,
} from "@/types/teacher";

const Classroom3D = dynamic(
  () => import("@/components/Classroom3D").then((m) => m.Classroom3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[270px] sm:min-h-[340px] w-full items-center justify-center rounded-2xl bg-amber-100 text-sm font-semibold text-amber-900">
        🎓 3D क्लासरूम लोड हो रहा है...
      </div>
    ),
  }
);

interface TeacherStageProps {
  state: CharacterState;
  dialogue: string;
  isSpeaking: boolean;
  isMuted: boolean;
  visualDemo: VisualDemo;
  showDemoProps: boolean;
  onReplayVoice: () => void;
  onToggleMute: () => void;
}

export function TeacherStage({
  state,
  dialogue,
  isSpeaking,
  isMuted,
  visualDemo,
  showDemoProps,
  onReplayVoice,
  onToggleMute,
}: TeacherStageProps) {
  const meta = CHARACTER_STATE_META[state];
  const blenderClip = BLENDER_CLIP_MAP[state];

  return (
    <section
      aria-label="3D टीचर क्लासरूम"
      className="relative flex flex-col rounded-3xl border border-amber-200/80 bg-white p-3 sm:p-4 shadow-md overflow-hidden"
    >
      {/* 3D Interactive Stage */}
      <div className="relative flex-1 min-h-[270px] sm:min-h-[360px]">
        <Classroom3D
          state={state}
          isSpeaking={isSpeaking}
          visualDemo={visualDemo}
          showDemoProps={showDemoProps}
        />

        {/* Floating Top HUD */}
        <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold shadow-xs backdrop-blur-xs ${meta.badgeClass}`}
            >
              {meta.labelHi}
            </span>
            <span
              title="Blender .glb Animation Clip"
              className="hidden xl:inline-flex rounded-full bg-black/55 text-white px-2.5 py-1 text-[10px] font-mono backdrop-blur-xs"
            >
              GLB: {blenderClip}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={onReplayVoice}
              className="rounded-full bg-white/95 hover:bg-white border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-800 shadow-xs transition active:scale-95 cursor-pointer"
            >
              🔊 सुनें
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className={`rounded-full border px-2.5 py-1 text-xs font-bold shadow-xs transition active:scale-95 cursor-pointer ${
                isMuted
                  ? "bg-slate-800 text-white border-slate-700"
                  : "bg-white/95 hover:bg-white text-slate-800 border-slate-200"
              }`}
            >
              {isMuted ? "🔇" : "🎙️"}
            </button>
          </div>
        </div>
      </div>

      {/* Compact Speech Bubble */}
      <div className="mt-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5">
        <div className="flex items-center justify-between text-[11px] font-bold text-amber-800 mb-0.5">
          <span>🧑‍🏫 टीचर जी:</span>
          {isSpeaking && (
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-ping" />
              बोल रहे हैं...
            </span>
          )}
        </div>
        <p className="text-sm sm:text-[15px] leading-snug text-slate-900 font-semibold">
          {dialogue}
        </p>
      </div>
    </section>
  );
}
