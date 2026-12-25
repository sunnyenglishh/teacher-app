"use client";

import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "motion/react";
import { BlackboardOverlay } from "@/components/BlackboardOverlay";
import { useGameStore } from "@/store/gameStore";

const LabScene3D = dynamic(
  () => import("@/components/LabScene3D").then((m) => m.LabScene3D),
  { ssr: false }
);

const OPTION_COLORS = [
  "from-rose-500 to-pink-600 border-rose-300/60",
  "from-sky-500 to-blue-600 border-sky-300/60",
  "from-amber-400 to-orange-500 border-amber-200/70",
  "from-emerald-500 to-teal-600 border-emerald-300/60",
];

export default function VaigyanikUnclePage() {
  const {
    started,
    roundQuestions,
    currentIdx,
    score,
    streak,
    selectedOption,
    lastWrongOption,
    isBusy,
    isFinished,
    superStreakBanner,
    subtitle,
    screenShake,
    voiceMuted,
    bgmMuted,
    startGame,
    restartRound,
    selectOption,
    replayQuestion,
    toggleVoiceMute,
    toggleBgmMute,
  } = useGameStore();

  const currentQ = roundQuestions[currentIdx];

  return (
    <motion.div
      animate={
        screenShake
          ? { x: [0, -10, 10, -7, 7, -3, 3, 0], y: [0, 4, -4, 3, -3, 0] }
          : { x: 0, y: 0 }
      }
      transition={{ duration: 0.45 }}
      className="relative h-dvh w-screen overflow-hidden select-none font-sans"
    >
      {/* Full-Screen 3D Lab Room (Talking Tom Style) */}
      <LabScene3D />

      {/* Foreground HUD Layer */}
      <div className="relative z-10 flex h-full w-full flex-col justify-between p-3 sm:p-5 pointer-events-none">
        {/* Top Bar: Clean Score, Streak, Mute Controls (Zero Debug Labels!) */}
        <header className="pointer-events-auto mx-auto flex w-full max-w-xl items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-full bg-slate-950/65 border border-white/15 px-3 py-1.5 text-xs sm:text-sm font-extrabold text-amber-300 backdrop-blur-md shadow-lg">
              <span>⭐</span>
              <span>
                {score}/{roundQuestions.length}
              </span>
            </div>

            {started && !isFinished && (
              <div className="rounded-full bg-slate-950/65 border border-white/15 px-3 py-1.5 text-xs sm:text-sm font-bold text-white backdrop-blur-md shadow-lg">
                सवाल {currentIdx + 1}/{roundQuestions.length}
              </div>
            )}

            {streak >= 2 && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="rounded-full bg-gradient-to-r from-orange-500 to-rose-500 px-3 py-1.5 text-xs sm:text-sm font-black text-white shadow-lg"
              >
                🔥 {streak}
              </motion.div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleVoiceMute}
              aria-label={voiceMuted ? "आवाज़ चालू करें" : "आवाज़ बंद करें"}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-950/65 hover:bg-slate-900/80 border border-white/20 text-lg text-white backdrop-blur-md shadow-lg transition active:scale-90 cursor-pointer"
            >
              {voiceMuted ? "🔇" : "🔊"}
            </button>
            <button
              type="button"
              onClick={toggleBgmMute}
              aria-label={bgmMuted ? "संगीत चालू करें" : "संगीत बंद करें"}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-950/65 hover:bg-slate-900/80 border border-white/20 text-lg text-white backdrop-blur-md shadow-lg transition active:scale-90 cursor-pointer"
            >
              {bgmMuted ? "🔕" : "🎵"}
            </button>
          </div>
        </header>

        {/* Middle Stage Area: Blackboard Counting Overlay + Super Streak Banner
            (Leaves Scientist Uncle's face completely unobstructed!) */}
        <div className="flex flex-1 flex-col items-center justify-start pt-2 gap-2">
          <BlackboardOverlay />

          <AnimatePresence>
            {superStreakBanner && (
              <motion.div
                initial={{ scale: 0.4, opacity: 0, rotate: -6 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                exit={{ scale: 0.5, opacity: 0 }}
                className="rounded-full bg-gradient-to-r from-yellow-400 via-orange-500 to-pink-500 px-6 py-2 text-lg sm:text-xl font-black text-white shadow-2xl border-2 border-white"
              >
                ⚡ सुपर स्ट्रीक! लगातार 3 सही! 🔥
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Docked Interactive Card (Mobile Portrait Reel-Friendly!) */}
        <div className="pointer-events-auto mx-auto w-full max-w-xl space-y-2.5 pb-1">
          {/* Subtitle Speech Pill */}
          {started && (
            <motion.div
              key={subtitle}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mx-auto w-fit max-w-full rounded-2xl bg-slate-950/78 border border-white/15 px-4 py-2 text-center text-sm sm:text-base font-bold text-amber-100 backdrop-blur-md shadow-xl"
            >
              {subtitle}
            </motion.div>
          )}

          {/* Start Overlay Card */}
          {!started && (
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="rounded-3xl border-2 border-amber-300/60 bg-slate-950/85 p-5 sm:p-6 text-center text-white backdrop-blur-lg shadow-2xl"
            >
              <h1 className="text-2xl sm:text-3xl font-black text-amber-300">
                🧪 वैज्ञानिक अंकल की लैब
              </h1>
              <p className="mt-1.5 text-sm sm:text-base text-slate-200 font-medium">
                मज़ेदार जोड़ का खेल — 5 सवाल, 1 राउंड!
                <br />
                <span className="text-xs text-amber-200/80">
                  (अंकल की नाक पर टैप करके देखना 😉)
                </span>
              </p>
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={startGame}
                className="mt-4 w-full rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:from-emerald-300 hover:to-teal-400 px-6 py-4 text-xl font-black text-slate-950 shadow-xl cursor-pointer"
              >
                शुरू करो 🚀
              </motion.button>
            </motion.div>
          )}

          {/* Active Question + 4 Big Options Card */}
          {started && !isFinished && currentQ && (
            <div className="rounded-3xl border-2 border-white/20 bg-slate-950/82 p-3.5 sm:p-4 backdrop-blur-lg shadow-2xl">
              <div className="mb-3 flex items-center justify-between gap-2 px-1">
                <h2 className="text-2xl sm:text-3xl font-black tracking-wide text-white">
                  {currentQ.a} + {currentQ.b} ={" "}
                  <span className="text-amber-300">?</span>
                </h2>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={replayQuestion}
                  className="rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40 px-3.5 py-1.5 text-xs sm:text-sm font-bold text-white transition active:scale-95 cursor-pointer"
                >
                  🔊 फिर सुनो
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                {currentQ.options.map((opt, idx) => {
                  const isCorrectPicked =
                    selectedOption === opt && opt === currentQ.answer;
                  const isWrongPicked = lastWrongOption === opt;

                  return (
                    <motion.button
                      key={`${currentQ.id}-${opt}`}
                      type="button"
                      disabled={isBusy}
                      whileTap={{ scale: 0.93 }}
                      animate={
                        isWrongPicked
                          ? { x: [0, -8, 8, -5, 5, 0] }
                          : isCorrectPicked
                            ? { scale: [1, 1.08, 1] }
                            : {}
                      }
                      onClick={() => selectOption(opt)}
                      className={`rounded-2xl border-2 bg-gradient-to-b py-3.5 sm:py-4 text-2xl sm:text-3xl font-black text-white shadow-lg transition cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                        isCorrectPicked
                          ? "from-emerald-400 to-green-600 border-white ring-4 ring-emerald-300/60"
                          : isWrongPicked
                            ? "from-red-600 to-rose-800 border-red-200 ring-4 ring-red-400/60"
                            : OPTION_COLORS[idx % OPTION_COLORS.length]
                      }`}
                    >
                      {opt}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}

          {/* End-of-Round Score Card */}
          {started && isFinished && (
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="rounded-3xl border-2 border-amber-300/70 bg-slate-950/90 p-5 sm:p-6 text-center text-white backdrop-blur-lg shadow-2xl"
            >
              <div className="text-4xl">🏆</div>
              <h2 className="mt-1 text-2xl sm:text-3xl font-black text-amber-300">
                राउंड पूरा हुआ!
              </h2>
              <p className="mt-1 text-lg font-bold text-white">
                तुम्हारा स्कोर:{" "}
                <span className="text-emerald-400">
                  {score} / {roundQuestions.length}
                </span>
              </p>
              <div className="mt-2 flex justify-center gap-1 text-2xl">
                {Array.from({ length: roundQuestions.length }).map((_, i) => (
                  <span key={i}>{i < score ? "⭐" : "☆"}</span>
                ))}
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={restartRound}
                className="mt-4 w-full rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-6 py-3.5 text-lg font-black text-slate-950 shadow-xl cursor-pointer"
              >
                फिर खेलें 🔄
              </motion.button>
            </motion.div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
