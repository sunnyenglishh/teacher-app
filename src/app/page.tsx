"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "motion/react";
import { BlackboardOverlay } from "@/components/BlackboardOverlay";
import { useGameStore, type SubjectCategory } from "@/store/gameStore";

const LabScene3D = dynamic(
  () => import("@/components/LabScene3D").then((m) => m.LabScene3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-b from-sky-200 via-amber-100 to-amber-300 text-slate-900">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-amber-500 border-t-transparent" />
        <p className="text-base sm:text-lg font-black tracking-wide">
          🧪 3D दुनिया तैयार हो रही है...
        </p>
      </div>
    ),
  }
);

const OPTION_COLORS = [
  "bg-gradient-to-b from-rose-500 to-pink-600 border-b-4 border-rose-800 hover:brightness-110",
  "bg-gradient-to-b from-sky-500 to-blue-600 border-b-4 border-blue-800 hover:brightness-110",
  "bg-gradient-to-b from-amber-400 to-orange-500 border-b-4 border-orange-700 hover:brightness-110",
  "bg-gradient-to-b from-emerald-500 to-teal-600 border-b-4 border-teal-800 hover:brightness-110",
];

const CATEGORIES: { id: SubjectCategory; label: string; count: string }[] = [
  { id: "all", label: "🌟 सभी विषय", count: "60" },
  { id: "math", label: "➕ गणित", count: "15" },
  { id: "english", label: "🔤 अंग्रेज़ी", count: "15" },
  { id: "hindi", label: "📖 हिंदी", count: "15" },
  { id: "science", label: "🔬 विज्ञान", count: "15" },
];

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

  useEffect(() => {
    hydrateFromStorage();
  }, [hydrateFromStorage]);

  const currentQ = roundQuestions[currentIdx];

  // ==================== FULL-SCREEN START / SELECTION SCREEN ====================
  if (!started) {
    return (
      <div className="lab-app-shell items-center justify-center p-4 sm:p-8 select-none">
        <motion.div
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-full max-w-2xl rounded-3xl border-2 border-amber-300/40 bg-slate-950/85 p-6 sm:p-10 text-center shadow-2xl backdrop-blur-lg"
        >
          <h1 className="text-3xl sm:text-4xl font-black text-amber-300">
            अपना टीचर और मोड चुनें
          </h1>

          {/* Big Visual Character Selection Cards */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <button
              type="button"
              onClick={() => setCharacterId("scientist")}
              className={`flex flex-col items-center gap-2 rounded-3xl border-2 p-5 sm:p-7 transition cursor-pointer ${
                characterId === "scientist"
                  ? "bg-amber-400/20 border-amber-300 text-amber-200 shadow-xl scale-[1.02]"
                  : "bg-white/5 border-white/15 text-slate-300 hover:bg-white/10"
              }`}
            >
              <svg
                viewBox="0 0 80 80"
                className="h-16 w-16 sm:h-20 sm:w-20 drop-shadow-md"
                aria-label="वैज्ञानिक अंकल"
              >
                {/* Lab Coat */}
                <path d="M18 76 C18 58 28 52 40 52 C52 52 62 58 62 76 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
                <path d="M36 54 L40 68 L44 54 Z" fill="#38bdf8" />
                {/* Spiky White Hair */}
                <path d="M18 34 L12 22 L24 24 L26 10 L36 18 L44 8 L50 18 L62 12 L58 24 L68 24 L62 34 Z" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1.5" />
                {/* Face */}
                <circle cx="40" cy="36" r="18" fill="#fdba74" />
                {/* Round Glasses */}
                <circle cx="33" cy="35" r="6" fill="#e0f2fe" stroke="#1e293b" strokeWidth="2.5" />
                <circle cx="47" cy="35" r="6" fill="#e0f2fe" stroke="#1e293b" strokeWidth="2.5" />
                <line x1="39" y1="35" x2="41" y2="35" stroke="#1e293b" strokeWidth="2.5" />
                {/* Eyes */}
                <circle cx="33" cy="35" r="2.2" fill="#0f172a" />
                <circle cx="47" cy="35" r="2.2" fill="#0f172a" />
                {/* Mustache & Smile */}
                <path d="M31 44 Q40 40 49 44 Q40 48 31 44 Z" fill="#f8fafc" />
                <path d="M35 47 Q40 51 45 47" fill="none" stroke="#9a3412" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <span className="text-lg sm:text-xl font-black">
                वैज्ञानिक अंकल
              </span>
              <span className="text-xs font-semibold text-slate-300">
                साइंस लैब में मज़ेदार पढ़ाई
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCharacterId("aryabhata")}
              className={`flex flex-col items-center gap-2 rounded-3xl border-2 p-5 sm:p-7 transition cursor-pointer ${
                characterId === "aryabhata"
                  ? "bg-emerald-400/20 border-emerald-300 text-emerald-200 shadow-xl scale-[1.02]"
                  : "bg-white/5 border-white/15 text-slate-300 hover:bg-white/10"
              }`}
            >
              <svg
                viewBox="0 0 80 80"
                className="h-16 w-16 sm:h-20 sm:w-20 drop-shadow-md"
                aria-label="आर्यभट्ट जी"
              >
                {/* Saffron Robe */}
                <path d="M18 76 C18 58 28 52 40 52 C52 52 62 58 62 76 Z" fill="#f97316" stroke="#c2410c" strokeWidth="2" />
                <path d="M26 54 L54 76" stroke="#fde047" strokeWidth="3.5" strokeLinecap="round" />
                {/* Top Hair Bun (Shikha) */}
                <circle cx="40" cy="14" r="7" fill="#1e293b" />
                <path d="M22 34 C22 20 30 16 40 16 C50 16 58 20 58 34 Z" fill="#1e293b" />
                {/* Face */}
                <circle cx="40" cy="36" r="17" fill="#d99b66" />
                {/* Tilak */}
                <path d="M40 25 L40 31" stroke="#fef08a" strokeWidth="2.8" strokeLinecap="round" />
                <circle cx="40" cy="28" r="1.8" fill="#dc2626" />
                {/* Eyes */}
                <circle cx="33" cy="35" r="2.2" fill="#0f172a" />
                <circle cx="47" cy="35" r="2.2" fill="#0f172a" />
                {/* Beard & Warm Smile */}
                <path d="M26 42 Q40 58 54 42 Q40 48 26 42 Z" fill="#1e293b" />
                <path d="M35 44 Q40 48 45 44" fill="none" stroke="#fef3c7" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <span className="text-lg sm:text-xl font-black">आर्यभट्ट जी</span>
              <span className="text-xs font-semibold text-slate-300">
                गुरुकुल में मज़ेदार पढ़ाई
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCharacterId("danda_sir")}
              className={`flex flex-col items-center gap-2 rounded-3xl border-2 p-5 sm:p-6 transition cursor-pointer ${
                characterId === "danda_sir"
                  ? "bg-rose-500/20 border-rose-300 text-rose-200 shadow-xl scale-[1.02]"
                  : "bg-white/5 border-white/15 text-slate-300 hover:bg-white/10"
              }`}
            >
              <svg
                viewBox="0 0 80 80"
                className="h-16 w-16 sm:h-20 sm:w-20 drop-shadow-md"
                aria-label="डंडा सर"
              >
                {/* Big Belly Maroon Nehru Jacket */}
                <ellipse cx="40" cy="68" rx="25" ry="18" fill="#7c2d12" stroke="#f59e0b" strokeWidth="2" />
                <circle cx="40" cy="62" r="2.2" fill="#facc15" />
                <circle cx="40" cy="70" r="2.2" fill="#facc15" />
                {/* Pointer Stick */}
                <line x1="62" y1="68" x2="74" y2="34" stroke="#b45309" strokeWidth="3.5" strokeLinecap="round" />
                {/* Side Hair */}
                <circle cx="22" cy="30" r="8" fill="#1e293b" />
                <circle cx="58" cy="30" r="8" fill="#1e293b" />
                {/* Face */}
                <circle cx="40" cy="36" r="18" fill="#e5a978" />
                {/* Thick Furrowed Brows */}
                <line x1="27" y1="27" x2="37" y2="30" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
                <line x1="53" y1="27" x2="43" y2="30" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
                {/* Gold Round Glasses */}
                <circle cx="33" cy="36" r="6" fill="#fef9c3" fillOpacity="0.4" stroke="#eab308" strokeWidth="2.4" />
                <circle cx="47" cy="36" r="6" fill="#fef9c3" fillOpacity="0.4" stroke="#eab308" strokeWidth="2.4" />
                <line x1="39" y1="36" x2="41" y2="36" stroke="#eab308" strokeWidth="2.4" />
                <circle cx="33" cy="36" r="2.2" fill="#0f172a" />
                <circle cx="47" cy="36" r="2.2" fill="#0f172a" />
                {/* Big Thick Dark Mustache */}
                <path d="M27 45 Q40 39 53 45 Q40 50 27 45 Z" fill="#0f172a" />
              </svg>
              <span className="text-lg sm:text-xl font-black">डंडा सर</span>
              <span className="text-xs font-semibold text-slate-300">
                गुस्से वाले, दिल के नरम
              </span>
            </button>
          </div>

          {/* Subject Category Selection (Kids Ages 3-7) */}
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-2xl px-3.5 py-2.5 text-sm sm:text-base font-black border-2 transition cursor-pointer ${
                  category === cat.id
                    ? "bg-amber-400 text-slate-950 border-amber-200 shadow-lg"
                    : "bg-white/10 text-slate-200 border-white/15 hover:bg-white/15"
                }`}
              >
                {cat.label}{" "}
                <span className="opacity-75 text-xs">({cat.count})</span>
              </button>
            ))}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={startGame}
            className="mt-6 w-full rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-500 border-b-4 border-teal-700 hover:brightness-110 px-8 py-4 text-2xl font-black text-slate-950 shadow-2xl cursor-pointer"
          >
            {currentIdx > 0 ? `जारी रखें (सवाल ${currentIdx + 1}) 🚀` : "शुरू करो 🚀"}
          </motion.button>
        </motion.div>
      </div>
    );
  }

  // ==================== ACTIVE GAME SCREEN ====================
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
      {/* Top Bar: Exit Button (returns to Character/Mode Menu) + Score + Audio Controls */}
      <header className="z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-slate-950/90 px-3 sm:px-6 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exitToMenu}
            className="rounded-full bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 px-3 py-1.5 text-xs sm:text-sm font-black text-rose-200 transition active:scale-95 cursor-pointer"
          >
            ← बाहर जाएँ
          </button>

          <span className="hidden sm:inline text-sm font-black text-amber-300">
            {characterId === "danda_sir"
              ? "📏 डंडा सर"
              : characterId === "aryabhata"
                ? "🌳 आर्यभट्ट जी"
                : "🧪 वैज्ञानिक अंकल"}
          </span>

          <div className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs sm:text-sm font-extrabold text-amber-300">
            <span>⭐</span>
            <span>
              {score}/{roundQuestions.length}
            </span>
          </div>

          {!isFinished && (
            <div className="rounded-full bg-indigo-500/30 border border-indigo-400/40 px-2.5 py-1 text-xs sm:text-sm font-bold text-indigo-100">
              सवाल {currentIdx + 1}/{roundQuestions.length}
            </div>
          )}

          {streak >= 2 && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="rounded-full bg-gradient-to-r from-orange-500 to-rose-500 px-2.5 py-1 text-xs font-black text-white"
            >
              🔥 {streak}
            </motion.div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleVoiceMute}
            aria-label={voiceMuted ? "आवाज़ चालू करें" : "आवाज़ बंद करें"}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-base transition active:scale-90 cursor-pointer"
          >
            {voiceMuted ? "🔇" : "🔊"}
          </button>
          <button
            type="button"
            onClick={toggleBgmMute}
            aria-label={bgmMuted ? "संगीत चालू करें" : "संगीत बंद करें"}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-base transition active:scale-90 cursor-pointer"
          >
            {bgmMuted ? "🔕" : "🎵"}
          </button>
        </div>
      </header>

      {/* Balanced Responsive Split Grid:
          Desktop (>=768px): LEFT = Question & Options (44%), RIGHT = 3D Character World (56%)
          Mobile (<768px): TOP = 3D Character World (46%), BOTTOM = Question & Options (54%) */}
      <main className="lab-split-main">
        {/* RIGHT on Web / TOP on Mobile: Full 3D Character Stage */}
        <section className="lab-stage-pane">
          <LabScene3D />

          {/* Blackboard Counting Overlay + Super Streak Banner */}
          <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex flex-col items-center gap-2 px-3">
            <BlackboardOverlay />

            <AnimatePresence>
              {superStreakBanner && (
                <motion.div
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  className="rounded-full bg-gradient-to-r from-yellow-400 via-orange-500 to-pink-500 px-5 py-1.5 text-sm sm:text-base font-black text-white shadow-xl border-2 border-white"
                >
                  ⚡ सुपर स्ट्रीक! लगातार 3 सही! 🔥
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Side Contextual Prop Badge (Cow, Lion, Snow, Rainbow, Moon, etc.) */}
          <AnimatePresence>
            {topicProp && (
              <motion.div
                key={topicProp.label}
                initial={{ scale: 0, x: 24, opacity: 0 }}
                animate={{ scale: 1, x: 0, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                transition={{ type: "spring", stiffness: 280, damping: 18 }}
                className="pointer-events-none absolute right-3 bottom-16 z-10 flex flex-col items-center rounded-2xl border-2 border-amber-300/70 bg-slate-950/80 px-3.5 py-2.5 text-center shadow-2xl backdrop-blur-md"
              >
                <span className="text-4xl sm:text-5xl">{topicProp.emoji}</span>
                <span className="mt-1 text-[11px] sm:text-xs font-black text-amber-200">
                  {topicProp.label}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Subtitle Speech Pill */}
          <div className="pointer-events-none absolute inset-x-4 bottom-4 z-10 flex justify-center">
            <motion.div
              key={subtitle}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-full rounded-2xl bg-slate-950/85 border border-amber-300/30 px-4 py-2 text-center text-sm sm:text-base font-bold text-amber-100 backdrop-blur-md shadow-2xl"
            >
              {subtitle}
            </motion.div>
          </div>
        </section>

        {/* LEFT on Web / BOTTOM on Mobile: Question + 4 Big Options */}
        <section className="lab-quiz-pane">
          {!isFinished && currentQ && (
            <div className="w-full max-w-md rounded-3xl border border-white/15 bg-slate-950/80 p-5 sm:p-7 shadow-2xl">
              <div className="mb-5 flex items-start justify-between gap-2">
                <h2 className="text-2xl sm:text-3xl font-black leading-snug text-white">
                  {currentQ.prompt}
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={replayQuestion}
                    className="rounded-full bg-indigo-500/30 hover:bg-indigo-500/50 border border-indigo-300/40 disabled:opacity-40 px-3.5 py-2 text-xs sm:text-sm font-bold text-white transition active:scale-95 cursor-pointer"
                  >
                    🔊 सुनो
                  </button>
                  <button
                    type="button"
                    onClick={skipToNext}
                    className="rounded-full bg-white/10 hover:bg-white/20 border border-white/20 px-3.5 py-2 text-xs sm:text-sm font-bold text-amber-200 transition active:scale-95 cursor-pointer"
                  >
                    अगला →
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                {currentQ.options.map((opt, idx) => {
                  const isCorrectPicked =
                    selectedOption === opt && opt === currentQ.answer;
                  const isWrongPicked = lastWrongOption === opt;
                  const isSpokenHighlight = highlightedOptionIdx === idx;

                  return (
                    <div
                      key={`${currentQ.id}-${opt}`}
                      className="relative overflow-hidden rounded-2xl p-[4px]"
                    >
                      {/* Spinning glowing cartoon spotlight ring while teacher reads this option! */}
                      {isSpokenHighlight && (
                        <div className="option-spotlight-ring pointer-events-none" />
                      )}
                      <motion.button
                        type="button"
                        disabled={isBusy}
                        whileTap={{ scale: 0.93 }}
                        animate={
                          isWrongPicked
                            ? { x: [0, -8, 8, -5, 5, 0] }
                            : isCorrectPicked
                              ? { scale: [1, 1.06, 1] }
                              : isSpokenHighlight
                                ? { scale: 1.025 }
                                : { scale: 1 }
                        }
                        onClick={() => selectOption(opt)}
                        className={`relative z-10 w-full rounded-2xl py-3.5 sm:py-4 px-2 text-xl sm:text-2xl font-black text-white shadow-xl transition cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                          isCorrectPicked
                            ? "bg-gradient-to-b from-emerald-400 to-green-600 border-b-4 border-green-800 ring-4 ring-emerald-300/60"
                            : isWrongPicked
                              ? "bg-gradient-to-b from-red-600 to-rose-800 border-b-4 border-red-950 ring-4 ring-red-400/60"
                              : OPTION_COLORS[idx % OPTION_COLORS.length]
                        }`}
                      >
                        {opt}
                      </motion.button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {isFinished && (
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full max-w-md rounded-3xl border-2 border-amber-300/60 bg-slate-950/90 p-7 text-center shadow-2xl"
            >
              <div className="text-5xl">🏆</div>
              <h2 className="mt-2 text-2xl sm:text-3xl font-black text-amber-300">
                राउंड पूरा हुआ!
              </h2>
              <p className="mt-2 text-lg font-bold text-white">
                तुम्हारा स्कोर:{" "}
                <span className="text-emerald-400">
                  {score} / {roundQuestions.length}
                </span>
              </p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={restartRound}
                  className="rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 border-b-4 border-orange-700 hover:brightness-110 px-4 py-3.5 text-base font-black text-slate-950 shadow-xl cursor-pointer"
                >
                  फिर खेलें 🔄
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={exitToMenu}
                  className="rounded-2xl bg-white/15 hover:bg-white/25 border-b-4 border-slate-800 px-4 py-3.5 text-base font-black text-white shadow-xl cursor-pointer"
                >
                  ← मेनू
                </motion.button>
              </div>
            </motion.div>
          )}
        </section>
      </main>
    </motion.div>
  );
}
