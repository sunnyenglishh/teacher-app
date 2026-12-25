"use client";

import {
  BLENDER_CLIP_MAP,
  CHARACTER_STATE_META,
  type CharacterState,
} from "@/types/teacher";

interface TeacherStageProps {
  state: CharacterState;
  dialogue: string;
  isSpeaking: boolean;
  isMuted: boolean;
  onReplayVoice: () => void;
  onToggleMute: () => void;
}

/**
 * Pluggable Teacher Character Stage.
 * Currently renders a lightweight state-driven cartoon avatar.
 * When your Blender (.glb) character is ready, swap the <svg> block below
 * with a React Three Fiber <Canvas> using BLENDER_CLIP_MAP[state].
 */
export function TeacherStage({
  state,
  dialogue,
  isSpeaking,
  isMuted,
  onReplayVoice,
  onToggleMute,
}: TeacherStageProps) {
  const meta = CHARACTER_STATE_META[state];
  const blenderClip = BLENDER_CLIP_MAP[state];

  const animationClass =
    state === "angry"
      ? "animate-teacher-shake"
      : state === "happy" || state === "celebrating"
        ? "animate-teacher-bounce"
        : state === "upset"
          ? "animate-teacher-slump"
          : "animate-teacher-float";

  const isTalking = isSpeaking || state === "explaining";

  return (
    <section
      aria-label="एनिमेटेड टीचर"
      className={`relative flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-gradient-to-br ${meta.stageGlow} p-4 sm:p-6 shadow-sm transition-colors duration-300`}
    >
      {/* Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                state === "angry"
                  ? "bg-rose-500 animate-ping"
                  : state === "happy" || state === "celebrating"
                    ? "bg-emerald-500"
                    : state === "upset"
                      ? "bg-amber-500"
                      : "bg-blue-500"
              }`}
            />
            {meta.labelHi}
          </span>
          <span
            title="Blender .glb animation clip name"
            className="hidden sm:inline-flex rounded-full bg-white/80 border border-slate-200 px-2.5 py-1 text-[11px] font-mono text-slate-500"
          >
            3D Clip: {blenderClip}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onReplayVoice}
            className="inline-flex items-center gap-1 rounded-full bg-white/90 hover:bg-white border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition active:scale-95 cursor-pointer"
          >
            🔊 सुनें
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? "आवाज़ चालू करें" : "आवाज़ बंद करें"}
            className={`inline-flex items-center rounded-full border px-2.5 py-1.5 text-xs font-medium shadow-xs transition active:scale-95 cursor-pointer ${
              isMuted
                ? "bg-slate-200 text-slate-600 border-slate-300"
                : "bg-white/90 hover:bg-white text-slate-700 border-slate-200"
            }`}
          >
            {isMuted ? "🔇 म्यूट" : "🎙️ ऑन"}
          </button>
        </div>
      </div>

      {/* Character Avatar Stage (Swap this div for React Three Fiber <Canvas> later) */}
      <div className="my-3 sm:my-5 flex flex-col items-center justify-center">
        <div
          className={`relative flex h-40 w-40 sm:h-52 sm:w-52 items-center justify-center ${animationClass}`}
        >
          {/* Angry steam puffs */}
          {state === "angry" && (
            <>
              <span className="absolute -top-1 left-4 text-2xl animate-bounce">
                💢
              </span>
              <span className="absolute top-2 right-3 text-xl animate-pulse">
                😤
              </span>
            </>
          )}
          {/* Happy / Celebrating sparkles */}
          {(state === "happy" || state === "celebrating") && (
            <>
              <span className="absolute -top-1 left-5 text-2xl animate-bounce">
                ✨
              </span>
              <span className="absolute top-2 right-4 text-2xl animate-pulse">
                {state === "celebrating" ? "🎉" : "⭐"}
              </span>
            </>
          )}
          {/* Upset cloud */}
          {state === "upset" && (
            <span className="absolute -top-1 right-6 text-2xl opacity-80">
              💧
            </span>
          )}

          <svg
            viewBox="0 0 220 220"
            className="h-full w-full drop-shadow-md"
            role="img"
            aria-label={`टीचर का भाव: ${meta.labelHi}`}
          >
            {/* Background halo */}
            <circle
              cx="110"
              cy="115"
              r="88"
              fill={
                state === "angry"
                  ? "#ffe4e6"
                  : state === "happy" || state === "celebrating"
                    ? "#d1fae5"
                    : state === "upset"
                      ? "#fef3c7"
                      : "#e0f2fe"
              }
            />

            {/* Shoulders & Coat */}
            <path
              d="M42 204 C48 164, 74 152, 110 152 C146 152, 172 164, 178 204 Z"
              fill="#1e293b"
            />
            {/* Shirt & Tie */}
            <path d="M94 152 L110 184 L126 152 Z" fill="#ffffff" />
            <path d="M106 158 L114 158 L112 184 L110 190 L108 184 Z" fill="#ef4444" />

            {/* Neck */}
            <rect x="98" y="134" width="24" height="22" rx="10" fill="#f6c6a0" />

            {/* Ears */}
            <circle cx="58" cy="100" r="11" fill="#f3be94" />
            <circle cx="162" cy="100" r="11" fill="#f3be94" />

            {/* Face */}
            <rect
              x="62"
              y="46"
              width="96"
              height="98"
              rx="44"
              fill={state === "angry" ? "#fca5a5" : "#fbd0ac"}
              className="transition-colors duration-300"
            />

            {/* Hair */}
            <path
              d="M60 84 C60 44, 86 30, 114 32 C146 34, 162 52, 160 84 C150 66, 134 58, 110 58 C88 58, 70 66, 60 84 Z"
              fill="#1e293b"
            />

            {/* Glasses */}
            <g stroke="#334155" strokeWidth="3.5" fill="rgba(255,255,255,0.28)">
              <rect x="72" y="84" width="32" height="22" rx="8" />
              <rect x="116" y="84" width="32" height="22" rx="8" />
              <line x1="104" y1="94" x2="116" y2="94" />
            </g>

            {/* Eyes */}
            <g className="animate-teacher-blink origin-center">
              {state === "happy" || state === "celebrating" ? (
                <>
                  <path
                    d="M80 96 Q88 88 96 96"
                    stroke="#0f172a"
                    strokeWidth="3.5"
                    fill="none"
                    strokeLinecap="round"
                  />
                  <path
                    d="M124 96 Q132 88 140 96"
                    stroke="#0f172a"
                    strokeWidth="3.5"
                    fill="none"
                    strokeLinecap="round"
                  />
                </>
              ) : (
                <>
                  <circle cx="88" cy="95" r="4.5" fill="#0f172a" />
                  <circle cx="132" cy="95" r="4.5" fill="#0f172a" />
                  <circle cx="89.5" cy="93.5" r="1.5" fill="#ffffff" />
                  <circle cx="133.5" cy="93.5" r="1.5" fill="#ffffff" />
                </>
              )}
            </g>

            {/* Eyebrows based on emotion */}
            {state === "angry" ? (
              <>
                <line
                  x1="74"
                  y1="74"
                  x2="100"
                  y2="82"
                  stroke="#0f172a"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <line
                  x1="146"
                  y1="74"
                  x2="120"
                  y2="82"
                  stroke="#0f172a"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
              </>
            ) : state === "upset" ? (
              <>
                <line
                  x1="74"
                  y1="81"
                  x2="100"
                  y2="75"
                  stroke="#0f172a"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <line
                  x1="146"
                  y1="81"
                  x2="120"
                  y2="75"
                  stroke="#0f172a"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </>
            ) : (
              <>
                <path
                  d="M75 78 Q88 73 100 78"
                  stroke="#0f172a"
                  strokeWidth="3.5"
                  fill="none"
                  strokeLinecap="round"
                />
                <path
                  d="M120 78 Q132 73 145 78"
                  stroke="#0f172a"
                  strokeWidth="3.5"
                  fill="none"
                  strokeLinecap="round"
                />
              </>
            )}

            {/* Mouth based on emotion & speech */}
            {state === "angry" ? (
              <path
                d="M92 126 Q110 114 128 126"
                stroke="#7f1d1d"
                strokeWidth="4"
                fill="none"
                strokeLinecap="round"
              />
            ) : state === "upset" ? (
              <path
                d="M95 127 Q110 119 125 127"
                stroke="#475569"
                strokeWidth="3.5"
                fill="none"
                strokeLinecap="round"
              />
            ) : state === "happy" || state === "celebrating" ? (
              <path
                d="M90 118 Q110 138 130 118 Z"
                fill="#be123c"
                stroke="#881337"
                strokeWidth="2"
              />
            ) : isTalking ? (
              <ellipse
                cx="110"
                cy="122"
                rx="11"
                ry="8"
                fill="#9f1239"
                className="animate-teacher-talk origin-center"
              />
            ) : (
              <path
                d="M96 122 Q110 130 124 122"
                stroke="#334155"
                strokeWidth="3.5"
                fill="none"
                strokeLinecap="round"
              />
            )}
          </svg>
        </div>
      </div>

      {/* Speech Bubble */}
      <div className="relative rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 sm:p-4 shadow-xs">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-400">
          <span>टीचर जी बोल रहे हैं</span>
          {isSpeaking && (
            <span className="inline-flex items-center gap-1 text-blue-600">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-600 animate-ping" />
              आवाज़ चालू
            </span>
          )}
        </div>
        <p className="text-sm sm:text-base leading-relaxed text-slate-800 font-medium">
          {dialogue}
        </p>
      </div>
    </section>
  );
}
