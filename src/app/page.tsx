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
      className="flex h-dvh w-screen flex-col overflow-hidden bg-slate-950 text-white select-none font-sans"
    >
      {/* Clean Top Bar (Zero Debug Labels) */}
      <header className="z-20 flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-slate-950/90 px-3 py-2 sm:px-5 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <span className="text-base sm:text-lg font-black text-amber-300">
            🧪 वैज्ञानिक अंकल
          </span>
          <div className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs sm:text-sm font-extrabold text-amber-300">
            <span>⭐</span>
            <span>
              {score}/{roundQuestions.length}
            </span>
          </div>
          {started && !isFinished && (
            <div className="rounded-full bg-white/10 px-2.5 py-1 text-xs sm:text-sm font-bold text-white">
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

        <div className="flex items-center gap-1.5">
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

      {/* Responsive Split Layout:
          Mobile (< md): TOP = 3D Character (order-1), BOTTOM = Question & Options (order-2)
          Web / Desktop (md+): LEFT = Question & Options (md:order-1), RIGHT = 3D Character (md:order-2) */}
      <main className="flex flex-1 min-h-0 flex-col md:flex-row">
        {/* RIGHT on Web / TOP on Mobile: Full 3D Lab + Scientist Uncle */}
        <section className="relative order-1 md:order-2 h-[50%] md:h-full md:w-[56%] overflow-hidden">
          <LabScene3D />

          {/* Blackboard Counting Overlay + Super Streak Banner on top of 3D Stage */}
          <div className="pointer-events-none absolute inset-x-0 top-2 z-10 flex flex-col items-center gap-2 px-2">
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

          {/* Subtitle Speech Pill at bottom of 3D stage */}
          {started && (
            <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex justify-center">
              <motion.div
                key={subtitle}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-full rounded-2xl bg-slate-950/80 border border-white/15 px-4 py-2 text-center text-xs sm:text-sm font-bold text-amber-100 backdrop-blur-md shadow-xl"
              >
                {subtitle}
              </motion.div>
            </div>
          )}
        </section>

        {/* LEFT on Web / BOTTOM on Mobile: Question + 4 Big Options */}
        <section className="order-2 md:order-1 flex h-[50%] md:h-full md:w-[44%] flex-col justify-center border-t md:border-t-0 md:border-r border-white/10 bg-slate-900/95 p-3.5 sm:p-6 overflow-y-auto">
          {!started && (
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="mx-auto w-full max-w-md rounded-3xl border-2 border-amber-300/50 bg-slate-950/90 p-5 sm:p-7 text-center shadow-2xl"
            >
              <h1 className="text-2xl sm:text-3xl font-black text-amber-300">
                🧪 वैज्ञानिक अंकल की लैब
              </h1>
              <p className="mt-2 text-sm sm:text-base text-slate-200 font-medium">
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
                className="mt-5 w-full rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:from-emerald-300 hover:to-teal-400 px-6 py-4 text-xl font-black text-slate-950 shadow-xl cursor-pointer"
              >
                शुरू करो 🚀
              </motion.button>
            </motion.div>
          )}

          {started && !isFinished && currentQ && (
            <div className="mx-auto w-full max-w-md rounded-3xl border border-white/15 bg-slate-950/85 p-4 sm:p-6 shadow-2xl">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="text-3xl sm:text-4xl font-black tracking-wide text-white">
                  {currentQ.a} + {currentQ.b} ={" "}
                  <span className="text-amber-300">?</span>
                </h2>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={replayQuestion}
                  className="rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40 px-3.5 py-2 text-xs sm:text-sm font-bold text-white transition active:scale-95 cursor-pointer"
                >
                  🔊 फिर सुनो
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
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
                      className={`rounded-2xl border-2 bg-gradient-to-b py-4 sm:py-5 text-2xl sm:text-3xl font-black text-white shadow-lg transition cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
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

          {started && isFinished && (
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="mx-auto w-full max-w-md rounded-3xl border-2 border-amber-300/70 bg-slate-950/90 p-6 text-center shadow-2xl"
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
                className="mt-5 w-full rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-6 py-3.5 text-lg font-black text-slate-950 shadow-xl cursor-pointer"
              >
                फिर खेलें 🔄
              </motion.button>
            </motion.div>
          )}
        </section>
      </main>
    </motion.div>
  );
}
