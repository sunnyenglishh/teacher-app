"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "motion/react";
import { BlackboardOverlay } from "@/components/BlackboardOverlay";
import { detectDeviceProfile } from "@/character/core/deviceProfile";
import { sharedAssetManager } from "@/character/core/assetManager";
import { toggleReducedMotion, useReducedMotion } from "@/character/core/reducedMotionStore";
import { audioEngine, type AudioStatusSnapshot } from "@/lib/audioEngine";
import { useGameStore, type SubjectCategory } from "@/store/gameStore";

const LabScene3D = dynamic(
  () => import("@/components/LabScene3D").then((m) => m.LabScene3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-b from-sky-200 via-amber-100 to-amber-200 text-slate-900 px-4 text-center">
        <div className="h-[clamp(32px,6cqi,46px)] w-[clamp(32px,6cqi,46px)] animate-spin rounded-full border-[3px] border-amber-600 border-t-transparent" />
        <p className="text-[clamp(0.82rem,2.4cqi,1.08rem)] font-bold tracking-tight">
          3D दुनिया तैयार हो रही है...
        </p>
      </div>
    ),
  }
);

const OPTION_STYLES = [
  "bg-gradient-to-b from-rose-500 to-rose-600 [--toy-shadow:#9f1239] text-white",
  "bg-gradient-to-b from-sky-500 to-blue-600 [--toy-shadow:#1e40af] text-white",
  "bg-gradient-to-b from-amber-400 to-amber-500 [--toy-shadow:#b45309] text-slate-950",
  "bg-gradient-to-b from-emerald-500 to-teal-600 [--toy-shadow:#115e59] text-white",
];

const OPTION_INDEX_LABELS = ["क", "ख", "ग", "घ"];

const CATEGORIES: { id: SubjectCategory; label: string; count: string }[] = [
  { id: "all", label: "सभी विषय", count: "60" },
  { id: "math", label: "गणित", count: "15" },
  { id: "english", label: "अंग्रेज़ी", count: "15" },
  { id: "hindi", label: "हिंदी", count: "15" },
  { id: "science", label: "विज्ञान", count: "15" },
];

const TEACHER_META = {
  scientist: {
    name: "वैज्ञानिक अंकल",
    tagline: "साइंस लैब में मज़ेदार पढ़ाई",
    modelUrl: "/models/scientist.glb",
    activeClass:
      "border-amber-300/80 bg-amber-400/15 text-amber-100 shadow-[0_12px_30px_rgba(245,158,11,0.18)]",
    badgeClass: "bg-amber-300 text-slate-950",
  },
  aryabhata: {
    name: "आर्यभट्ट जी",
    tagline: "गुरुकुल में मज़ेदार पढ़ाई",
    modelUrl: "/models/aryabhata.glb",
    activeClass:
      "border-emerald-300/80 bg-emerald-400/15 text-emerald-100 shadow-[0_12px_30px_rgba(16,185,129,0.18)]",
    badgeClass: "bg-emerald-300 text-slate-950",
  },
  danda_sir: {
    name: "डंडा सर",
    tagline: "गुस्से वाले, दिल के नरम",
    modelUrl: "/models/danda_sir.glb",
    activeClass:
      "border-rose-300/80 bg-rose-400/15 text-rose-100 shadow-[0_12px_30px_rgba(244,63,94,0.18)]",
    badgeClass: "bg-rose-300 text-slate-950",
  },
} as const;

export default function VaigyanikUnclePage() {
  const {
    started,
    characterId,
    category,
    roundQuestions,
    currentIdx,
    score,
    streak,
    selectedOption,
    lastWrongOption,
    highlightedOptionIdx,
    isBusy,
    isFinished,
    superStreakBanner,
    subtitle,
    topicProp,
    screenShake,
    voiceMuted,
    bgmMuted,
    setCharacterId,
    setCategory,
    hydrateFromStorage,
    startGame,
    exitToMenu,
    restartRound,
    selectOption,
    skipToNext,
    replayQuestion,
    toggleVoiceMute,
    toggleBgmMute,
  } = useGameStore();
  const reducedMotion = useReducedMotion();
  const [audioStatus, setAudioStatus] = useState<AudioStatusSnapshot>(() =>
    audioEngine.getPlaybackState()
  );

  useEffect(() => {
    return audioEngine.subscribeStatus(setAudioStatus);
  }, []);

  useEffect(() => {
    hydrateFromStorage();
  }, [hydrateFromStorage]);

  // Start-screen fast prefetch: pre-parse active teacher GLB, warm 3D chunk, and
  // preload ONLY manifest + selected teacher's tiny intro clip (~18KB Opus).
  useEffect(() => {
    if (started) return;
    const activeUrl =
      characterId === "danda_sir"
        ? "/models/danda_sir.glb"
        : characterId === "aryabhata"
          ? "/models/aryabhata.glb"
          : "/models/scientist.glb";
    const introId =
      characterId === "danda_sir"
        ? "danda_welcome_1"
        : characterId === "aryabhata"
          ? "intro_aryabhata"
          : "intro";
    const prof = detectDeviceProfile();
    const tid = window.setTimeout(() => {
      void sharedAssetManager.preloadAndParse(activeUrl);
      if (!prof.saveData) {
        void import("@/components/LabScene3D");
        void audioEngine.prefetchClipIds([introId]);
        if (characterId === "scientist") {
          void sharedAssetManager.preloadAndParse("/models/lab.glb");
        }
      }
    }, 80);
    return () => window.clearTimeout(tid);
  }, [started, characterId]);

  const currentQ = roundQuestions[currentIdx];
  const totalQuestions = Math.max(1, roundQuestions.length);
  const progressPct = Math.min(
    100,
    Math.round(((isFinished ? totalQuestions : currentIdx + 1) / totalQuestions) * 100)
  );
  const accuracyPct = Math.round((score / totalQuestions) * 100);
  const starCount = accuracyPct >= 80 ? 3 : accuracyPct >= 50 ? 2 : 1;
  const activeTeacher = TEACHER_META[characterId];

  // ==================== FULL-SCREEN ADAPTIVE START / SELECTION SCREEN ====================
  if (!started) {
    return (
      <div className="lab-start-shell select-none">
        <motion.div
          initial={{ y: 12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="start-card"
        >
          <div className="mx-auto max-w-[38ch]">
            <h1 className="start-title">अपना टीचर चुनें और खेलें</h1>
            <p className="start-subtitle">सुनो, समझो और सही जवाब चुनकर स्टार जीतो</p>
          </div>

          {/* Container-Query Responsive Character Cards */}
          <div className="teacher-grid">
            {(["scientist", "aryabhata", "danda_sir"] as const).map((id) => {
              const meta = TEACHER_META[id];
              const isSelected = characterId === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setCharacterId(id);
                    void sharedAssetManager.preloadAndParse(meta.modelUrl);
                  }}
                  onPointerEnter={() => void sharedAssetManager.prefetchRaw(meta.modelUrl)}
                  onFocus={() => void sharedAssetManager.prefetchRaw(meta.modelUrl)}
                  className={`teacher-card border ${
                    isSelected
                      ? meta.activeClass
                      : "border-white/10 bg-white/[0.035] text-slate-200 hover:bg-white/[0.07] hover:border-white/20"
                  }`}
                >
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className={`absolute top-2.5 right-2.5 flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black shadow-sm ${meta.badgeClass}`}
                    >
                      ✓
                    </span>
                  )}

                  {id === "scientist" && (
                    <svg viewBox="0 0 80 80" className="teacher-avatar" aria-label="वैज्ञानिक अंकल">
                      <path
                        d="M18 76 C18 58 28 52 40 52 C52 52 62 58 62 76 Z"
                        fill="#f8fafc"
                        stroke="#cbd5e1"
                        strokeWidth="2"
                      />
                      <path d="M36 54 L40 68 L44 54 Z" fill="#38bdf8" />
                      <path
                        d="M18 34 L12 22 L24 24 L26 10 L36 18 L44 8 L50 18 L62 12 L58 24 L68 24 L62 34 Z"
                        fill="#f1f5f9"
                        stroke="#cbd5e1"
                        strokeWidth="1.5"
                      />
                      <circle cx="40" cy="36" r="18" fill="#fdba74" />
                      <circle cx="33" cy="35" r="6" fill="#e0f2fe" stroke="#1e293b" strokeWidth="2.5" />
                      <circle cx="47" cy="35" r="6" fill="#e0f2fe" stroke="#1e293b" strokeWidth="2.5" />
                      <line x1="39" y1="35" x2="41" y2="35" stroke="#1e293b" strokeWidth="2.5" />
                      <circle cx="33" cy="35" r="2.2" fill="#0f172a" />
                      <circle cx="47" cy="35" r="2.2" fill="#0f172a" />
                      <path d="M31 44 Q40 40 49 44 Q40 48 31 44 Z" fill="#f8fafc" />
                      <path
                        d="M35 47 Q40 51 45 47"
                        fill="none"
                        stroke="#9a3412"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  )}

                  {id === "aryabhata" && (
                    <svg viewBox="0 0 80 80" className="teacher-avatar" aria-label="आर्यभट्ट जी">
                      <path
                        d="M18 76 C18 58 28 52 40 52 C52 52 62 58 62 76 Z"
                        fill="#f97316"
                        stroke="#c2410c"
                        strokeWidth="2"
                      />
                      <path d="M26 54 L54 76" stroke="#fde047" strokeWidth="3.5" strokeLinecap="round" />
                      <circle cx="40" cy="14" r="7" fill="#1e293b" />
                      <path d="M22 34 C22 20 30 16 40 16 C50 16 58 20 58 34 Z" fill="#1e293b" />
                      <circle cx="40" cy="36" r="17" fill="#d99b66" />
                      <path d="M40 25 L40 31" stroke="#fef08a" strokeWidth="2.8" strokeLinecap="round" />
                      <circle cx="40" cy="28" r="1.8" fill="#dc2626" />
                      <circle cx="33" cy="35" r="2.2" fill="#0f172a" />
                      <circle cx="47" cy="35" r="2.2" fill="#0f172a" />
                      <path d="M26 42 Q40 58 54 42 Q40 48 26 42 Z" fill="#1e293b" />
                      <path
                        d="M35 44 Q40 48 45 44"
                        fill="none"
                        stroke="#fef3c7"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  )}

                  {id === "danda_sir" && (
                    <svg viewBox="0 0 80 80" className="teacher-avatar" aria-label="डंडा सर">
                      <ellipse cx="40" cy="68" rx="25" ry="18" fill="#7c2d12" stroke="#f59e0b" strokeWidth="2" />
                      <circle cx="40" cy="62" r="2.2" fill="#facc15" />
                      <circle cx="40" cy="70" r="2.2" fill="#facc15" />
                      <line x1="62" y1="68" x2="74" y2="34" stroke="#b45309" strokeWidth="3.5" strokeLinecap="round" />
                      <circle cx="22" cy="30" r="8" fill="#1e293b" />
                      <circle cx="58" cy="30" r="8" fill="#1e293b" />
                      <circle cx="40" cy="36" r="18" fill="#e5a978" />
                      <line x1="27" y1="27" x2="37" y2="30" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
                      <line x1="53" y1="27" x2="43" y2="30" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
                      <circle
                        cx="33"
                        cy="36"
                        r="6"
                        fill="#fef9c3"
                        fillOpacity="0.4"
                        stroke="#eab308"
                        strokeWidth="2.4"
                      />
                      <circle
                        cx="47"
                        cy="36"
                        r="6"
                        fill="#fef9c3"
                        fillOpacity="0.4"
                        stroke="#eab308"
                        strokeWidth="2.4"
                      />
                      <line x1="39" y1="36" x2="41" y2="36" stroke="#eab308" strokeWidth="2.4" />
                      <circle cx="33" cy="36" r="2.2" fill="#0f172a" />
                      <circle cx="47" cy="36" r="2.2" fill="#0f172a" />
                      <path d="M27 45 Q40 39 53 45 Q40 50 27 45 Z" fill="#0f172a" />
                    </svg>
                  )}

                  <div className="teacher-text">
                    <span className="teacher-name">{meta.name}</span>
                    <span className="teacher-tagline">{meta.tagline}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Fluid Auto-Fit Subject Filter Tray */}
          <div role="group" aria-label="विषय चुनें" className="category-tray">
            {CATEGORIES.map((cat) => {
              const isSelected = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setCategory(cat.id)}
                  className={`category-btn ${
                    isSelected
                      ? "bg-amber-400 text-slate-950 shadow-sm"
                      : "text-slate-300 hover:bg-white/[0.08] hover:text-white"
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`tabular-nums text-[0.75em] font-semibold ${
                      isSelected ? "text-slate-900/75" : "text-slate-400"
                    }`}
                  >
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={startGame}
            className="toy-btn start-cta-btn [--toy-shadow:#0f766e] bg-gradient-to-b from-emerald-400 to-teal-500 text-slate-950"
          >
            {currentIdx > 0 ? `जारी रखें · सवाल ${currentIdx + 1}` : "शुरू करो"}
          </button>
        </motion.div>
      </div>
    );
  }

  // ==================== UNIVERSAL ADAPTIVE GAME SCREEN ====================
  return (
    <motion.div
      animate={
        screenShake
          ? { x: [0, -10, 10, -7, 7, -3, 3, 0], y: [0, 4, -4, 3, -3, 0] }
          : { x: 0, y: 0 }
      }
      transition={{ duration: 0.45 }}
      className="lab-app-shell select-none"
    >
      {/* Fluid Container-Aware Header */}
      <header className="lab-header">
        <div className="lab-header-inner">
          <div className="flex min-w-0 items-center gap-[clamp(8px,1.5vw,18px)]">
            <button
              type="button"
              onClick={exitToMenu}
              className="header-back-btn border border-white/12 bg-white/[0.06] hover:bg-white/[0.12] text-slate-100"
            >
              <span aria-hidden="true">←</span>
              <span>मेनू</span>
            </button>

            <span className="header-teacher-name">{activeTeacher.name}</span>

            <div className="header-stats">
              <span className="inline-flex items-center gap-1 text-amber-300">
                <span aria-hidden="true">★</span>
                <span>
                  {score}/{roundQuestions.length}
                </span>
              </span>
              {!isFinished && (
                <>
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                  <span className="text-slate-300">
                    <span className="header-question-label">सवाल </span>
                    {currentIdx + 1}/{roundQuestions.length}
                  </span>
                </>
              )}
              {streak >= 2 && (
                <motion.span
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="header-streak"
                >
                  · {streak} लगातार
                </motion.span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-[clamp(4px,0.9vw,10px)]">
            <button
              type="button"
              onClick={toggleReducedMotion}
              aria-pressed={reducedMotion}
              aria-label={reducedMotion ? "पूरा एनिमेशन चालू करें" : "कम एनिमेशन मोड चालू करें"}
              title={reducedMotion ? "कम एनिमेशन चालू है" : "कम एनिमेशन मोड"}
              className={`header-icon-btn border ${
                reducedMotion
                  ? "bg-amber-400/25 border-amber-300/60 text-amber-100"
                  : "bg-white/[0.06] hover:bg-white/[0.12] border-white/12 text-slate-100"
              }`}
            >
              {reducedMotion ? "🌿" : "✨"}
            </button>
            <button
              type="button"
              onClick={toggleVoiceMute}
              aria-label={voiceMuted ? "आवाज़ चालू करें" : "आवाज़ बंद करें"}
              className={`header-icon-btn border ${
                voiceMuted
                  ? "bg-rose-500/20 border-rose-300/40 text-rose-100"
                  : "bg-white/[0.06] hover:bg-white/[0.12] border-white/12 text-slate-100"
              }`}
            >
              {voiceMuted ? "🔇" : "🔊"}
            </button>
            <button
              type="button"
              onClick={toggleBgmMute}
              aria-label={bgmMuted ? "संगीत चालू करें" : "संगीत बंद करें"}
              className={`header-icon-btn border ${
                bgmMuted
                  ? "bg-rose-500/20 border-rose-300/40 text-rose-100"
                  : "bg-white/[0.06] hover:bg-white/[0.12] border-white/12 text-slate-100"
              }`}
            >
              {bgmMuted ? "🔕" : "🎵"}
            </button>
          </div>
        </div>
      </header>

      {/* Thin Animated Round Progress Track */}
      <div
        role="progressbar"
        aria-valuenow={progressPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="राउंड प्रगति"
        className="z-20 h-[3px] w-full shrink-0 bg-white/10"
      >
        <div
          className="h-full bg-gradient-to-r from-amber-400 via-emerald-400 to-sky-400 transition-[width] duration-300 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Fluid Aspect-Ratio Split Grid */}
      <main className="lab-split-main">
        {/* 3D Character Stage (size container query host) */}
        <section className="lab-stage-pane">
          <LabScene3D />

          {/* Blackboard Counting Overlay + Super Streak Banner */}
          <div className="pointer-events-none absolute inset-x-0 top-[clamp(6px,2cqh,14px)] z-10 flex flex-col items-center gap-[clamp(4px,1.4cqh,10px)] px-[clamp(6px,2cqi,16px)]">
            <BlackboardOverlay />

            <AnimatePresence>
              {superStreakBanner && (
                <motion.div
                  initial={{ y: -12, scale: 0.9, opacity: 0 }}
                  animate={{ y: 0, scale: 1, opacity: 1 }}
                  exit={{ y: -8, scale: 0.92, opacity: 0 }}
                  className="rounded-full border border-white/40 bg-gradient-to-r from-amber-400 to-orange-500 px-[clamp(10px,3cqi,18px)] py-[clamp(3px,1cqh,6px)] text-[clamp(0.68rem,2.1cqi,0.92rem)] font-extrabold text-slate-950 shadow-lg text-center"
                >
                  सुपर स्ट्रीक! लगातार 3 सही जवाब!
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Adaptive Contextual Prop Badge */}
          <AnimatePresence>
            {topicProp && (
              <motion.div
                key={topicProp.label}
                initial={{ scale: 0.75, y: 8, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.85, opacity: 0 }}
                transition={{ type: "spring", stiffness: 320, damping: 22 }}
                className="pointer-events-none stage-prop-badge border border-white/20 bg-slate-950/78 shadow-xl backdrop-blur-md"
              >
                <span className="stage-prop-emoji">{topicProp.emoji}</span>
                <span className="stage-prop-label text-amber-100">{topicProp.label}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Adaptive Frosted Subtitle Bar */}
          <div className="pointer-events-none absolute inset-x-[clamp(6px,2.2cqi,18px)] bottom-[clamp(6px,2cqh,16px)] z-10 flex justify-center">
            <motion.div
              key={subtitle}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22 }}
              className="stage-subtitle-pill border border-white/15 bg-slate-950/86 text-center text-slate-50 line-clamp-2 backdrop-blur-md shadow-xl"
            >
              {subtitle}
            </motion.div>
          </div>
        </section>

        {/* Single-Elevation Adaptive Quiz Workspace (inline-size container query host) */}
        <section className="lab-quiz-pane">
          {!isFinished && currentQ && (
            <div className="quiz-inner">
              <div className="flex flex-col gap-[clamp(8px,2.2cqi,16px)]">
                <h2 className="quiz-prompt">{currentQ.prompt}</h2>
                <div className="quiz-actions">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={replayQuestion}
                    className={`quiz-action-btn relative overflow-hidden border disabled:opacity-45 ${
                      audioStatus.status === "error"
                        ? "border-rose-300/50 bg-rose-500/20 hover:bg-rose-500/30 text-rose-100"
                        : audioStatus.status === "playing"
                          ? "border-emerald-300/50 bg-emerald-500/20 text-emerald-100"
                          : "border-sky-300/30 bg-sky-500/15 hover:bg-sky-500/25 text-sky-100"
                    }`}
                  >
                    {(audioStatus.status === "loading" || audioStatus.status === "buffering") && (
                      <span
                        aria-hidden="true"
                        className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-sky-200 border-t-transparent"
                      />
                    )}
                    {audioStatus.status !== "loading" && audioStatus.status !== "buffering" && (
                      <span aria-hidden="true">
                        {audioStatus.status === "error" ? "↻" : "🔊"}
                      </span>
                    )}
                    <span>
                      {audioStatus.status === "loading" || audioStatus.status === "buffering"
                        ? "लोड हो रहा है..."
                        : audioStatus.status === "playing"
                          ? "बोल रहे हैं"
                          : audioStatus.status === "error"
                            ? "फिर सुनो"
                            : "सुनो"}
                    </span>
                    {(audioStatus.status === "loading" || audioStatus.status === "buffering") && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 left-0 h-[2px] bg-sky-300 transition-[width] duration-150"
                        style={{ width: `${Math.max(10, Math.round(audioStatus.progress * 100))}%` }}
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={skipToNext}
                    className="quiz-action-btn border border-white/14 bg-white/[0.06] hover:bg-white/[0.12] text-amber-200"
                  >
                    <span>अगला</span>
                    <span aria-hidden="true">→</span>
                  </button>
                  {audioStatus.status === "error" && audioStatus.error && (
                    <span
                      role="status"
                      className="text-[clamp(0.68rem,2cqi,0.84rem)] font-semibold text-rose-200"
                    >
                      {audioStatus.error}
                    </span>
                  )}
                </div>
              </div>

              <div className="options-grid">
                {currentQ.options.map((opt, idx) => {
                  const isCorrectPicked =
                    selectedOption === opt && opt === currentQ.answer;
                  const isWrongPicked = lastWrongOption === opt;
                  const isSpokenHighlight = highlightedOptionIdx === idx;
                  const isDarkText =
                    !isCorrectPicked && !isWrongPicked && idx % 4 === 2;

                  return (
                    <motion.div
                      key={`${currentQ.id}-${opt}`}
                      animate={
                        isWrongPicked
                          ? { x: [0, -7, 7, -4, 4, 0] }
                          : isCorrectPicked
                            ? { scale: [1, 1.05, 1] }
                            : isSpokenHighlight
                              ? { scale: 1.02 }
                              : { scale: 1 }
                      }
                      transition={{ duration: 0.28 }}
                      className={isSpokenHighlight ? "option-spoken-active" : ""}
                    >
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => selectOption(opt)}
                        className={`toy-btn option-tile disabled:opacity-55 disabled:cursor-not-allowed ${
                          isCorrectPicked
                            ? "bg-gradient-to-b from-emerald-400 to-green-600 [--toy-shadow:#14532d] text-white ring-2 ring-emerald-200"
                            : isWrongPicked
                              ? "bg-gradient-to-b from-rose-600 to-red-700 [--toy-shadow:#7f1d1d] text-white ring-2 ring-rose-300"
                              : OPTION_STYLES[idx % OPTION_STYLES.length]
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`option-corner-idx ${
                            isDarkText ? "text-slate-900/60" : "text-white/70"
                          }`}
                        >
                          {OPTION_INDEX_LABELS[idx % OPTION_INDEX_LABELS.length]}
                        </span>
                        {(isCorrectPicked || isWrongPicked) && (
                          <span aria-hidden="true" className="option-corner-mark">
                            {isCorrectPicked ? "✓" : "✕"}
                          </span>
                        )}
                        <span className="px-2">{opt}</span>
                      </button>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}

          {isFinished && (
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="quiz-inner items-center text-center"
            >
              <div className="text-[clamp(2.5rem,11cqi,4.4rem)] leading-none">🏆</div>

              <div
                className="flex items-center gap-[clamp(4px,1.4cqi,10px)] text-[clamp(1.4rem,6cqi,2.2rem)] text-amber-300"
                aria-label={`${starCount} में से 3 स्टार`}
              >
                {[1, 2, 3].map((n) => (
                  <span key={n} className={n <= starCount ? "opacity-100" : "opacity-25"}>
                    ★
                  </span>
                ))}
              </div>

              <div>
                <h2 className="quiz-prompt text-amber-200 text-center">राउंड पूरा हुआ!</h2>
                <p className="mt-1.5 text-[clamp(0.9rem,3.1cqi,1.25rem)] font-semibold text-slate-200 tabular-nums">
                  तुम्हारा स्कोर:{" "}
                  <span className="font-extrabold text-emerald-300">
                    {score} / {roundQuestions.length}
                  </span>{" "}
                  <span className="text-[0.82em] text-slate-400">({accuracyPct}%)</span>
                </p>
              </div>

              <div className="options-grid w-full">
                <button
                  type="button"
                  onClick={restartRound}
                  className="toy-btn option-tile [--toy-shadow:#b45309] bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 text-[clamp(0.9rem,3cqi,1.18rem)] min-h-[clamp(46px,10cqi,64px)]"
                >
                  फिर खेलें
                </button>
                <button
                  type="button"
                  onClick={exitToMenu}
                  className="toy-btn option-tile [--toy-shadow:#0f172a] border border-white/15 bg-white/[0.1] hover:bg-white/[0.16] text-white text-[clamp(0.9rem,3cqi,1.18rem)] min-h-[clamp(46px,10cqi,64px)]"
                >
                  ← मेनू
                </button>
              </div>
            </motion.div>
          )}
        </section>
      </main>
    </motion.div>
  );
}
