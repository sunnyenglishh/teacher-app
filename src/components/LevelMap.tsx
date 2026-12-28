"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, FlaskConical, Lock, Star } from "lucide-react";
import { motion } from "motion/react";
import {
  getLevelPath,
  loadLevelProgress,
  type LevelDef,
  type LevelSubject,
} from "@/lib/levelProgress";
import type { DifficultyLevel } from "@/store/gameStore";

type AppLanguage = "hi" | "en";

const DIFF_LABELS: Record<DifficultyLevel, { hi: string; en: string }> = {
  easy: { hi: "आसान", en: "Easy" },
  medium: { hi: "मध्यम", en: "Medium" },
  hard: { hi: "कठिन", en: "Hard" },
};

const SUBJECT_NAMES: Record<LevelSubject, { hi: string; en: string }> = {
  math: { hi: "गणित", en: "Math" },
  english: { hi: "अंग्रेज़ी", en: "English" },
  hindi: { hi: "हिंदी", en: "Hindi" },
  science: { hi: "विज्ञान", en: "Science" },
  colors: { hi: "रंग", en: "Colors" },
};

function NodeSubjectIcon({ id }: { id: LevelSubject }) {
  if (id === "math") return <span className="text-[11px] font-black leading-none text-sky-300">1+2</span>;
  if (id === "english") return <span className="text-[11px] font-black leading-none text-pink-300">ABC</span>;
  if (id === "hindi") return <span className="text-sm font-black leading-none text-amber-300">अ</span>;
  if (id === "science") return <FlaskConical className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />;
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      <span className="h-2 w-2 rounded-full bg-violet-400" />
      <span className="h-2 w-2 rounded-full bg-pink-400" />
      <span className="h-2 w-2 rounded-full bg-amber-300" />
    </span>
  );
}

// Gentle vertical S-curve offsets that stay safely inside 360px wide phones (zero horizontal overflow!)
const X_OFFSETS = [0, -56, 0, 56];

export interface LevelMapProps {
  lang: AppLanguage;
  difficulty: DifficultyLevel;
  onBack: () => void;
  onSelectLevel: (level: LevelDef) => void;
}

export function LevelMap({ lang, difficulty, onBack, onSelectLevel }: LevelMapProps) {
  const path = useMemo(() => getLevelPath(difficulty), [difficulty]);
  const [progress, setProgress] = useState(() => loadLevelProgress()[difficulty]);
  const [wiggleLevel, setWiggleLevel] = useState<number | null>(null);
  const currentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setProgress(loadLevelProgress()[difficulty]);
  }, [difficulty]);

  // Display top-to-bottom visually so Level 1 starts at the bottom!
  const reversed = useMemo(() => [...path].reverse(), [path]);

  const totalStarsEarned = useMemo(
    () => Object.values(progress.bestStars).reduce((acc, s) => acc + s, 0),
    [progress.bestStars]
  );
  const maxStars = path.length * 3;

  // Auto-scroll smoothly to the current unlocked level on mount
  useEffect(() => {
    const tid = window.setTimeout(() => {
      currentRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
    return () => window.clearTimeout(tid);
  }, [difficulty, progress.unlockedUpTo]);

  const handleLockedTap = (levelNum: number) => {
    setWiggleLevel(levelNum);
    window.setTimeout(() => {
      setWiggleLevel((prev) => (prev === levelNum ? null : prev));
    }, 420);
  };

  // Precompute SVG polyline points linking consecutive nodes bottom->top
  const stepY = 104;
  const centerX = 160;
  const svgHeight = path.length * stepY + 40;
  const svgPoints = reversed.map((lvl, revIdx) => {
    const originalIdx = path.length - 1 - revIdx;
    const x = centerX + X_OFFSETS[originalIdx % X_OFFSETS.length];
    const y = revIdx * stepY + 56;
    return { x, y };
  });
  const pathD = svgPoints
    .map((pt, i) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = svgPoints[i - 1];
      const midY = (prev.y + pt.y) / 2;
      return `C ${prev.x} ${midY}, ${pt.x} ${midY}, ${pt.x} ${pt.y}`;
    })
    .join(" ");

  return (
    <div
      className="flex h-[100dvh] w-full flex-col bg-[#0f1629] text-slate-100 select-none overflow-hidden"
      style={{
        paddingTop: "max(10px, env(safe-area-inset-top, 0px))",
        paddingBottom: "max(12px, env(safe-area-inset-bottom, 0px))",
        paddingLeft: "max(12px, env(safe-area-inset-left, 0px))",
        paddingRight: "max(12px, env(safe-area-inset-right, 0px))",
      }}
    >
      {/* Top Bar matching StartScreen style tokens */}
      <div className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between gap-2 pb-2 pt-0.5">
        <button
          type="button"
          onClick={onBack}
          aria-label={lang === "hi" ? "वापस" : "Back"}
          className="flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-full border border-slate-700 bg-[#172038] px-3 text-xs font-black text-slate-100 hover:border-amber-400/60 cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          <span className="hidden sm:inline">{lang === "hi" ? "मेनू" : "Menu"}</span>
        </button>

        <div className="min-w-0 text-center">
          <h1 className="truncate text-base sm:text-lg font-black text-amber-400">
            {lang === "hi"
              ? `${DIFF_LABELS[difficulty].hi} लेवल`
              : `${DIFF_LABELS[difficulty].en} Levels`}
          </h1>
          <p className="text-[11px] font-bold text-slate-400">
            {lang === "hi" ? "आगे बढ़ने के लिए लेवल पूरा करें" : "Finish a level to unlock the next"}
          </p>
        </div>

        <div className="flex min-h-[48px] shrink-0 items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 text-xs font-black text-amber-300 tabular-nums">
          <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
          <span>
            {totalStarsEarned}/{maxStars}
          </span>
        </div>
      </div>

      {/* Vertical Winding 2D Path (Level 1 at bottom) */}
      <div className="mx-auto flex-1 w-full max-w-md overflow-y-auto overflow-x-hidden pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div
          className="relative mx-auto w-[320px] max-w-full"
          style={{ height: `${svgHeight}px` }}
        >
          <svg
            viewBox={`0 0 320 ${svgHeight}`}
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <path
              d={pathD}
              fill="none"
              stroke="rgba(148,163,184,0.32)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray="12 12"
            />
          </svg>

          {reversed.map((lvl, revIdx) => {
            const originalIdx = path.length - 1 - revIdx;
            const offsetX = X_OFFSETS[originalIdx % X_OFFSETS.length];
            const topY = revIdx * stepY + 14;
            const stars = progress.bestStars[String(lvl.levelNumber)] ?? 0;
            const isCompleted = stars > 0;
            const isLocked = lvl.levelNumber > progress.unlockedUpTo;
            const isCurrent = !isLocked && lvl.levelNumber === progress.unlockedUpTo;
            const isWiggling = wiggleLevel === lvl.levelNumber;
            const subjectLabel = SUBJECT_NAMES[lvl.category][lang];

            return (
              <div
                key={lvl.levelNumber}
                ref={isCurrent ? currentRef : undefined}
                style={{
                  position: "absolute",
                  left: "50%",
                  top: `${topY}px`,
                  transform: `translateX(calc(-50% + ${offsetX}px))`,
                }}
                className="flex flex-col items-center gap-1"
              >
                <motion.button
                  type="button"
                  animate={
                    isWiggling
                      ? { x: [0, -7, 7, -5, 5, 0] }
                      : { x: 0 }
                  }
                  transition={{ duration: 0.35 }}
                  aria-label={
                    isLocked
                      ? lang === "hi"
                        ? `लेवल ${lvl.levelNumber} बंद है`
                        : `Level ${lvl.levelNumber} locked`
                      : lang === "hi"
                        ? `लेवल ${lvl.levelNumber} ${subjectLabel} (${stars} तारे)`
                        : `Level ${lvl.levelNumber} ${subjectLabel} (${stars} stars)`
                  }
                  onClick={() => {
                    if (isLocked) {
                      handleLockedTap(lvl.levelNumber);
                      return;
                    }
                    onSelectLevel(lvl);
                  }}
                  className={`toy-btn relative flex h-[76px] w-[76px] flex-col items-center justify-center gap-0.5 rounded-full border-[3px] text-center cursor-pointer ${
                    isLocked
                      ? "border-slate-600 bg-slate-800/90 [--toy-shadow:#0f172a] text-slate-400"
                      : isCompleted
                        ? "border-emerald-300 bg-emerald-500/20 [--toy-shadow:#0f766e] text-white"
                        : isCurrent
                          ? "border-amber-300 bg-gradient-to-b from-amber-400/35 to-[#172038] [--toy-shadow:#b45309] text-white ring-4 ring-amber-400/40 animate-pulse"
                          : "border-slate-500 bg-[#172038] [--toy-shadow:#0f172a] text-white"
                  }`}
                >
                  {isLocked ? (
                    <>
                      <Lock className="h-5 w-5 text-slate-400" aria-hidden="true" />
                      <span className="text-[11px] font-black text-slate-400 tabular-nums">
                        {lvl.levelNumber}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-lg font-black leading-none text-white tabular-nums">
                        {lvl.levelNumber}
                      </span>
                      <NodeSubjectIcon id={lvl.category} />
                    </>
                  )}
                </motion.button>

                {/* 3 Star row below unlocked/completed nodes */}
                <div className="flex items-center gap-0.5" aria-hidden="true">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`h-3.5 w-3.5 ${
                        s <= stars
                          ? "fill-amber-400 text-amber-400"
                          : "fill-slate-800 text-slate-600"
                      }`}
                    />
                  ))}
                </div>

                {/* Tiny subject pill */}
                <span className="rounded-full bg-[#172038]/95 px-2 py-0.5 text-[10px] font-extrabold text-slate-300 border border-slate-700/70">
                  {subjectLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
