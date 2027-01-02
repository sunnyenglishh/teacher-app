"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Award,
  BookOpen,
  Crown,
  FlaskConical,
  Gift,
  Lock,
  Palette,
  PartyPopper,
  Sparkles,
  Star,
  Trophy,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import {
  ACHIEVEMENTS,
  buildAchievementContext,
  getKidTitle,
  type AchievementDef,
} from "@/lib/achievements";
import {
  TOTAL_LEVELS,
  WORLDS,
  getChapterLevels,
  getDefaultWorldForDifficulty,
  getTotalStarsEarned,
  getWorldDef,
  getWorldStarCount,
  isLevelUnlocked,
  loadWorldProgress,
  type LevelDef,
  type LevelSubject,
} from "@/lib/levelProgress";
import { useReducedMotion } from "@/character/core/reducedMotionStore";
import type { DifficultyLevel } from "@/store/gameStore";

type AppLanguage = "hi" | "en";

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
  initialWorld?: number;
  initialChapter?: number;
  onBack: () => void;
  onSelectLevel: (level: LevelDef) => void;
  onOpenReport?: () => void;
}

export function LevelMap({
  lang,
  difficulty,
  initialWorld,
  initialChapter,
  onBack,
  onSelectLevel,
  onOpenReport,
}: LevelMapProps) {
  const reducedMotion = useReducedMotion();
  const [worldNum, setWorldNum] = useState<number>(
    () => initialWorld ?? getDefaultWorldForDifficulty(difficulty)
  );
  const [chapterNum, setChapterNum] = useState<number>(() => initialChapter ?? 1);
  const [progress, setProgress] = useState(() => loadWorldProgress());
  const [wiggleLevel, setWiggleLevel] = useState<number | null>(null);
  const [lockedToast, setLockedToast] = useState<string | null>(null);
  const [badgesOpen, setBadgesOpen] = useState(false);
  const currentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setProgress(loadWorldProgress());
  }, [worldNum, chapterNum]);

  const world = useMemo(() => getWorldDef(worldNum), [worldNum]);
  // Renders ONLY 10 nodes in DOM at a time (blazing fast on ₹10K Android phones!)
  const chapterLevels = useMemo(
    () => getChapterLevels(worldNum, chapterNum),
    [worldNum, chapterNum]
  );
  const reversed = useMemo(() => [...chapterLevels].reverse(), [chapterLevels]);

  const totalStarsEarned = useMemo(() => getTotalStarsEarned(progress), [progress]);
  const worldStars = useMemo(() => getWorldStarCount(worldNum, progress), [worldNum, progress]);
  const achCtx = useMemo(() => buildAchievementContext(progress), [progress]);
  const unlockedBadges = useMemo(
    () => ACHIEVEMENTS.filter((a) => a.isUnlocked(achCtx)).length,
    [achCtx]
  );
  const kidTitle = useMemo(() => getKidTitle(totalStarsEarned, lang), [totalStarsEarned, lang]);

  const renderBadgeIcon = (icon: AchievementDef["icon"], unlocked: boolean) => {
    const cls = `h-5 w-5 ${unlocked ? "text-amber-300" : "text-slate-500"}`;
    if (icon === "crown") return <Crown className={cls} aria-hidden="true" />;
    if (icon === "trophy") return <Trophy className={cls} aria-hidden="true" />;
    if (icon === "award") return <Award className={cls} aria-hidden="true" />;
    if (icon === "sparkles") return <Sparkles className={cls} aria-hidden="true" />;
    if (icon === "flask") return <FlaskConical className={cls} aria-hidden="true" />;
    if (icon === "palette") return <Palette className={cls} aria-hidden="true" />;
    if (icon === "book") return <BookOpen className={cls} aria-hidden="true" />;
    return <Star className={`${cls} ${unlocked ? "fill-amber-400" : ""}`} aria-hidden="true" />;
  };

  const firstUnlockedNotDone = useMemo(() => {
    const next = chapterLevels.find(
      (lvl) => isLevelUnlocked(lvl, progress) && !progress.completedIds[lvl.id]
    );
    return next?.id ?? null;
  }, [chapterLevels, progress]);

  useEffect(() => {
    const tid = window.setTimeout(() => {
      currentRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
    return () => window.clearTimeout(tid);
  }, [worldNum, chapterNum]);

  const handleLockedTap = (globalNum: number) => {
    setWiggleLevel(globalNum);
    const prevNum = Math.max(1, globalNum - 1);
    const msg =
      lang === "hi"
        ? `🔒 पहले लेवल ${prevNum} पूरा करें!`
        : `🔒 Complete Level ${prevNum} first!`;
    setLockedToast(msg);
    window.setTimeout(() => {
      setWiggleLevel((prev) => (prev === globalNum ? null : prev));
    }, 420);
    window.setTimeout(() => {
      setLockedToast((prev) => (prev === msg ? null : prev));
    }, 2200);
  };

  // Gentle world-themed ambient gradient (pure CSS, zero image/3D RAM overhead!)
  const worldBgStyle = useMemo(() => {
    const tints = [
      "radial-gradient(circle at 50% 10%, rgba(56,189,248,0.16), transparent 60%)",
      "radial-gradient(circle at 50% 10%, rgba(52,211,153,0.16), transparent 60%)",
      "radial-gradient(circle at 50% 10%, rgba(251,191,36,0.16), transparent 60%)",
      "radial-gradient(circle at 50% 10%, rgba(244,114,182,0.16), transparent 60%)",
      "radial-gradient(circle at 50% 10%, rgba(167,139,250,0.16), transparent 60%)",
    ];
    return { backgroundImage: tints[(worldNum - 1) % tints.length] };
  }, [worldNum]);

  const completedInChapter = useMemo(
    () => chapterLevels.filter((l) => Boolean(progress.completedIds[l.id])).length,
    [chapterLevels, progress]
  );

  // Precompute SVG curve linking the 10 chapter nodes (bottom = L1, top = L10)
  const stepY = 104;
  const centerX = 160;
  const svgHeight = chapterLevels.length * stepY + 40;
  const svgPoints = reversed.map((_, revIdx) => {
    const originalIdx = chapterLevels.length - 1 - revIdx;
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
        paddingBottom: "max(10px, env(safe-area-inset-bottom, 0px))",
        paddingLeft: "max(12px, env(safe-area-inset-left, 0px))",
        paddingRight: "max(12px, env(safe-area-inset-right, 0px))",
      }}
    >
      {/* Top Bar */}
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
              ? `दुनिया ${world.worldNumber}: ${world.titleHi}`
              : `World ${world.worldNumber}: ${world.titleEn}`}
          </h1>
          <p className="text-[11px] font-bold text-slate-400 truncate">
            {lang === "hi"
              ? `${world.ageHi} • ${world.hostHi} • कुल ${TOTAL_LEVELS} लेवल`
              : `${world.ageEn} • ${world.hostEn} • ${TOTAL_LEVELS} Levels`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setBadgesOpen(true)}
          aria-label={lang === "hi" ? "मेरे बैज और स्टार" : "My Badges & Stars"}
          className="flex min-h-[48px] shrink-0 items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 text-xs font-black text-amber-300 tabular-nums cursor-pointer"
        >
          <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
          <span>{totalStarsEarned}</span>
          <Trophy className="ml-0.5 h-3.5 w-3.5 text-amber-200" aria-hidden="true" />
        </button>
      </div>

      {/* 10 Worlds Horizontal Selector (parents can jump to any age band!) */}
      <div
        className="mx-auto flex w-full max-w-md shrink-0 gap-1.5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="tablist"
        aria-label={lang === "hi" ? "10 दुनिया चुनें" : "Select world"}
      >
        {WORLDS.map((w) => {
          const active = w.worldNumber === worldNum;
          const ws = getWorldStarCount(w.worldNumber, progress);
          return (
            <button
              key={w.worldNumber}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setWorldNum(w.worldNumber);
                setChapterNum(1);
              }}
              className={`flex min-h-[48px] min-w-[70px] shrink-0 flex-col items-center justify-center rounded-2xl border-2 px-2.5 py-1 text-center transition cursor-pointer ${
                active
                  ? "border-amber-400 bg-amber-400/20 text-amber-200"
                  : "border-slate-700/80 bg-[#172038] text-slate-300 hover:border-slate-500"
              }`}
            >
              <span className="text-[11px] font-black tabular-nums leading-none whitespace-nowrap">
                {lang === "hi" ? `दुनिया ${w.worldNumber}` : `World ${w.worldNumber}`}
              </span>
              <span className="mt-0.5 text-[9px] font-bold opacity-80 leading-none">
                {ws > 0 ? `★${ws}` : lang === "hi" ? w.ageHi.split(" ")[0] : w.ageEn.split(" ")[0]}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3 Chapter Tabs for the active World */}
      <div
        className="mx-auto grid w-full max-w-md shrink-0 grid-cols-3 gap-1.5 pb-2"
        role="tablist"
        aria-label={lang === "hi" ? "चैप्टर चुनें" : "Select chapter"}
      >
        {[1, 2, 3].map((ch) => {
          const active = ch === chapterNum;
          return (
            <button
              key={ch}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setChapterNum(ch)}
              className={`min-h-[48px] rounded-xl border-2 px-2 text-xs font-black transition cursor-pointer ${
                active
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                  : "border-slate-700/80 bg-[#172038] text-slate-300 hover:border-slate-500"
              }`}
            >
              {lang === "hi" ? `चैप्टर ${ch}` : `Chapter ${ch}`}
            </button>
          );
        })}
      </div>

      {/* World Star Bar + Lightweight Progress Track */}
      <div className="mx-auto mb-1.5 flex w-full max-w-md shrink-0 flex-col gap-1 px-1">
        <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
          <span>
            {lang === "hi"
              ? `लेवल ${chapterLevels[0].globalNumber}–${chapterLevels[chapterLevels.length - 1].globalNumber} (${completedInChapter}/${chapterLevels.length})`
              : `Levels ${chapterLevels[0].globalNumber}–${chapterLevels[chapterLevels.length - 1].globalNumber} (${completedInChapter}/${chapterLevels.length})`}
          </span>
          <span className="tabular-nums text-amber-300">
            {worldStars} / 90 ★
          </span>
        </div>
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-slate-800/90 border border-slate-700/60"
          style={{
            height: 8,
            backgroundColor: "rgba(30, 41, 59, 0.9)",
            border: "1px solid rgba(51, 65, 85, 0.65)",
            borderRadius: 9999,
          }}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-300 to-pink-400 transition-[width] duration-300"
            style={{ width: `${Math.round((completedInChapter / Math.max(1, chapterLevels.length)) * 100)}%` }}
          />
        </div>
      </div>

      {/* Vertical Winding 2D Path — STRICTLY 10 nodes mounted in DOM */}
      <div
        className="mx-auto flex-1 w-full max-w-md overflow-y-auto overflow-x-hidden pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-3xl"
        style={worldBgStyle}
      >
        <div
          className="relative mx-auto w-[320px] max-w-full"
          style={{ height: `${svgHeight}px` }}
        >
          <svg
            viewBox={`0 0 320 ${svgHeight}`}
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {/* Outer soft road bed (Candy-Crush feel, pure SVG!) */}
            <path
              d={pathD}
              fill="none"
              stroke="rgba(15,23,42,0.75)"
              strokeWidth="22"
              strokeLinecap="round"
            />
            <path
              d={pathD}
              fill="none"
              stroke="rgba(148,163,184,0.28)"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d={pathD}
              fill="none"
              stroke="rgba(251,191,36,0.55)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray="10 12"
            />
          </svg>

          {reversed.map((lvl, revIdx) => {
            const originalIdx = chapterLevels.length - 1 - revIdx;
            const offsetX = X_OFFSETS[originalIdx % X_OFFSETS.length];
            const topY = revIdx * stepY + 14;
            const stars = progress.bestStarsById[lvl.id] ?? 0;
            const isCompleted = Boolean(progress.completedIds[lvl.id]);
            const unlocked = isLevelUnlocked(lvl, progress);
            const isCurrent = unlocked && lvl.id === firstUnlockedNotDone;
            const isWiggling = wiggleLevel === lvl.globalNumber;
            const subjectLabel = SUBJECT_NAMES[lvl.category][lang];
            const isMela = lvl.kind === "mela";
            const isBreak = lvl.kind === "play_break";

            return (
              <div
                key={lvl.id}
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
                  animate={isWiggling ? { x: [0, -7, 7, -5, 5, 0] } : { x: 0 }}
                  transition={{ duration: 0.35 }}
                  aria-label={
                    !unlocked
                      ? lang === "hi"
                        ? `लेवल ${lvl.globalNumber} बंद है`
                        : `Level ${lvl.globalNumber} locked`
                      : lang === "hi"
                        ? `लेवल ${lvl.globalNumber} ${subjectLabel} (${stars} तारे)`
                        : `Level ${lvl.globalNumber} ${subjectLabel} (${stars} stars)`
                  }
                  onClick={() => {
                    if (!unlocked) {
                      handleLockedTap(lvl.globalNumber);
                      return;
                    }
                    onSelectLevel(lvl);
                  }}
                  style={{
                    width: 78,
                    height: 78,
                    minWidth: 78,
                    minHeight: 78,
                    borderRadius: 9999,
                  }}
                  className={`toy-btn relative flex h-[78px] w-[78px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-full border-[3px] text-center cursor-pointer transition-transform active:scale-95 ${
                    !unlocked
                      ? "border-slate-600 bg-slate-800/90 [--toy-shadow:#0f172a] text-slate-400"
                      : isCompleted
                        ? "border-emerald-300 bg-gradient-to-b from-emerald-400/35 to-emerald-900/50 [--toy-shadow:#0f766e] text-white"
                        : isCurrent
                          ? `border-amber-300 bg-gradient-to-b from-amber-300/45 to-amber-700/40 [--toy-shadow:#b45309] text-white ring-4 ring-amber-400/45 ${reducedMotion ? "" : "animate-pulse"}`
                          : isMela
                            ? "border-pink-300 bg-gradient-to-b from-pink-400/35 to-purple-900/50 [--toy-shadow:#9d174d] text-white"
                            : "border-slate-500 bg-[#172038] [--toy-shadow:#0f172a] text-white"
                  }`}
                >
                  {isMela && (
                    <span
                      aria-hidden="true"
                      className={`absolute -top-2.5 -right-2 flex h-6 w-6 items-center justify-center rounded-full border-2 shadow-md ${
                        isCompleted
                          ? "border-amber-200 bg-amber-400 text-slate-950"
                          : "border-pink-200/70 bg-pink-600 text-white"
                      }`}
                    >
                      <Gift className="h-3.5 w-3.5" />
                    </span>
                  )}
                  {!unlocked ? (
                    <>
                      <Lock className="h-5 w-5 text-slate-400" aria-hidden="true" />
                      <span className="text-[11px] font-black text-slate-400 tabular-nums">
                        {lvl.globalNumber}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-base font-black leading-none text-white tabular-nums">
                        {lvl.globalNumber}
                      </span>
                      {isMela ? (
                        <PartyPopper className="h-3.5 w-3.5 text-pink-300" aria-hidden="true" />
                      ) : isBreak ? (
                        <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                      ) : (
                        <NodeSubjectIcon id={lvl.category} />
                      )}
                    </>
                  )}
                </motion.button>

                {/* 3 Star row */}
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

                {/* Tiny pill */}
                <span className="rounded-full bg-[#172038]/95 px-2 py-0.5 text-[10px] font-extrabold text-slate-300 border border-slate-700/70 whitespace-nowrap">
                  {isMela
                    ? lang === "hi" ? "मेला रिव्यू" : "Mela Review"
                    : isBreak
                      ? lang === "hi" ? "फन ब्रेक" : "Fun Break"
                      : subjectLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {lockedToast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-full border border-amber-400/50 bg-slate-900/95 px-4 py-2 text-xs font-black text-amber-200 shadow-2xl backdrop-blur-sm whitespace-nowrap"
        >
          {lockedToast}
        </div>
      )}

      {/* Achievements / Badges Drawer (Good Kid, Super Star, Champion, etc.) */}
      {badgesOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm">
          <div className="flex max-h-[86dvh] w-full max-w-md flex-col rounded-3xl border border-amber-400/35 bg-[#131c33] p-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2 pb-3">
              <div>
                <h2 className="text-base font-black text-amber-300">
                  {lang === "hi" ? `🏅 ${kidTitle}` : `🏅 ${kidTitle}`}
                </h2>
                <p className="text-[11px] font-bold text-slate-400">
                  {lang === "hi"
                    ? `${unlockedBadges}/${ACHIEVEMENTS.length} बैज • ${totalStarsEarned} स्टार`
                    : `${unlockedBadges}/${ACHIEVEMENTS.length} Badges • ${totalStarsEarned} Stars`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {onOpenReport && (
                  <button
                    type="button"
                    onClick={() => {
                      setBadgesOpen(false);
                      onOpenReport();
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-sky-400/50 bg-sky-500/20 px-3 text-[11px] font-black text-sky-200 hover:bg-sky-500/30 cursor-pointer whitespace-nowrap"
                  >
                    <span aria-hidden="true">📊</span>
                    <span>{lang === "hi" ? "रिपोर्ट कार्ड" : "Report Card"}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setBadgesOpen(false)}
                  aria-label={lang === "hi" ? "बंद करें" : "Close"}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-700 bg-[#172038] text-slate-200 cursor-pointer"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="grid flex-1 grid-cols-2 gap-2 overflow-y-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {ACHIEVEMENTS.map((a) => {
                const unlocked = a.isUnlocked(achCtx);
                const prog = a.getProgress?.(achCtx);
                const pct = prog ? Math.min(100, Math.round((prog.current / Math.max(1, prog.target)) * 100)) : unlocked ? 100 : 0;
                return (
                  <div
                    key={a.id}
                    className={`flex flex-col items-center gap-1 rounded-2xl border-2 p-2.5 text-center transition-transform ${
                      unlocked
                        ? "border-amber-400/80 bg-gradient-to-b from-amber-400/20 to-amber-500/5 text-white shadow-[0_3px_0_rgba(180,83,9,0.5)]"
                        : "border-slate-700/70 bg-[#0f1629]/80 text-slate-400 opacity-85"
                    }`}
                  >
                    {renderBadgeIcon(a.icon, unlocked)}
                    <span className="text-xs font-black leading-tight">
                      {lang === "hi" ? a.titleHi : a.titleEn}
                    </span>
                    <span className="text-[10px] font-semibold leading-tight opacity-85">
                      {lang === "hi" ? a.descHi : a.descEn}
                    </span>
                    {!unlocked && prog && (
                      <div className="mt-1 flex w-full flex-col items-center gap-0.5">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-sky-400/80 transition-[width] duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[9px] font-black tabular-nums text-sky-300">
                          {prog.current}/{prog.target}
                        </span>
                      </div>
                    )}
                    {unlocked && (
                      <span className="mt-0.5 rounded-full bg-amber-400/25 px-2 py-0.5 text-[9px] font-black text-amber-200">
                        {lang === "hi" ? "✓ मिला!" : "✓ Earned!"}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
