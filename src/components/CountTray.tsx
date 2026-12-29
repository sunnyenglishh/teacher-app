"use client";

import { useState } from "react";
import { motion } from "motion/react";

export interface CountTrayProps {
  a: number;
  b: number;
  tapped: number[];
  lang: "hi" | "en";
  onTapApple: (index: number) => void;
  onCancel: () => void;
}

function TrayAppleSvg({
  group,
  counted,
  size = 42,
}: {
  group: "a" | "b";
  counted: boolean;
  size?: number;
}) {
  const fill = counted ? "#facc15" : group === "a" ? "#fb7185" : "#4ade80";
  const leaf = counted ? "#34d399" : group === "a" ? "#22c55e" : "#15803d";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path d="M33 16C34 9 41 6 47 7C46 13 40 17 33 16Z" fill={leaf} />
      <path d="M31 19C31 14 32 10 34 7" stroke="#92400e" strokeWidth="3.6" strokeLinecap="round" />
      <path
        d="M32 20C27 16 14 18 12 31C10 44 19 56 27 56C29.5 56 30.8 54.5 32 54.5C33.2 54.5 34.5 56 37 56C45 56 54 44 52 31C50 18 37 16 32 20Z"
        fill={fill}
      />
      <ellipse
        cx="22"
        cy="31"
        rx="4.2"
        ry="8"
        transform="rotate(-14 22 31)"
        fill="#fff7ed"
        fillOpacity="0.48"
      />
    </svg>
  );
}

/**
 * In-scene 3D Classroom Apple Counting Tray.
 * Replaces ONLY the bottom 4 option buttons while keeping the 3D teacher & 3D green blackboard 100% live!
 * Every tap bounces the apple, lights up the next 3D stick on the blackboard, aims the teacher's pointer stick,
 * and speaks the number aloud.
 */
export function CountTray({ a, b, tapped, lang, onTapApple, onCancel }: CountTrayProps) {
  const isHi = lang === "hi";
  const total = a + b;
  const [bouncedIdx, setBouncedIdx] = useState<number | null>(null);
  const nextCount = tapped.length + 1;
  const done = tapped.length >= total;

  const handlePress = (idx: number) => {
    if (tapped.includes(idx)) return;
    setBouncedIdx(idx);
    window.setTimeout(() => setBouncedIdx((cur) => (cur === idx ? null : cur)), 260);
    onTapApple(idx);
  };

  return (
    <motion.div
      initial={{ y: 36, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 36, opacity: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="pointer-events-auto w-full max-w-3xl rounded-3xl border-[3px] border-amber-400/85 bg-gradient-to-b from-emerald-950/92 via-[#122d24]/95 to-slate-950/95 px-3 py-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.5)] backdrop-blur-md"
      role="region"
      aria-label={isHi ? "सेब गिनो ट्रे" : "Apple counting tray"}
    >
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-400 text-sm font-black text-slate-950 shadow">
            {done ? "✓" : nextCount}
          </span>
          <p className="truncate text-xs sm:text-sm font-black text-amber-100">
            {done
              ? isHi
                ? "शाबाश! अब सही जवाब चुनो!"
                : "Awesome! Now pick the answer!"
              : isHi
                ? `हर सेब छूकर गिनो!`
                : `Tap each apple to count!`}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="shrink-0 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-extrabold text-slate-100 hover:bg-white/20 cursor-pointer"
        >
          {isHi ? "विकल्प दिखाओ" : "Show choices"}
        </button>
      </div>

      {/* Up to 10 apples in 2 clean child-friendly rows (5 per row max) */}
      <div className="grid grid-cols-5 gap-2 place-items-center">
        {Array.from({ length: total }).map((_, idx) => {
          const group: "a" | "b" = idx < a ? "a" : "b";
          const tapOrder = tapped.indexOf(idx);
          const isCounted = tapOrder !== -1;
          const isBouncing = bouncedIdx === idx;
          return (
            <motion.button
              key={idx}
              type="button"
              onClick={() => handlePress(idx)}
              animate={
                isBouncing
                  ? { scale: [1, 1.28, 0.96, 1.05], y: [0, -10, 0] }
                  : isCounted
                    ? { scale: 0.95, y: 0 }
                    : { scale: 1, y: 0 }
              }
              transition={{ duration: 0.24 }}
              aria-label={
                isCounted
                  ? isHi
                    ? `गिन लिया ${tapOrder + 1}`
                    : `Counted ${tapOrder + 1}`
                  : isHi
                    ? `सेब ${idx + 1} छुओ`
                    : `Tap apple ${idx + 1}`
              }
              className={`relative flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border-2 transition-colors cursor-pointer ${
                isCounted
                  ? "border-amber-300 bg-amber-400/25 shadow-[0_0_16px_rgba(250,204,21,0.35)]"
                  : group === "a"
                    ? "border-rose-300/75 bg-rose-500/20 hover:bg-rose-500/30 active:scale-95"
                    : "border-emerald-300/75 bg-emerald-500/20 hover:bg-emerald-500/30 active:scale-95"
              }`}
            >
              <TrayAppleSvg group={group} counted={isCounted} size={42} />
              {isCounted && (
                <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-amber-300 text-xs font-black text-slate-950 shadow">
                  {tapOrder + 1}
                </span>
              )}
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}
