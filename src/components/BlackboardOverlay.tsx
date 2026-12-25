"use client";

import { motion, AnimatePresence } from "motion/react";
import { useGameStore } from "@/store/gameStore";

export function BlackboardOverlay() {
  const tally = useGameStore((s) => s.tally);

  return (
    <AnimatePresence>
      {tally.visible && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: -12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: -12 }}
          className="pointer-events-none mx-auto w-[90%] max-w-md rounded-2xl border-3 border-amber-800/90 bg-emerald-950/92 px-3.5 py-2 shadow-2xl backdrop-blur-xs"
        >
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {/* Group A chalk tally strokes (Yellow) with live count number */}
            <div className="flex items-end gap-2">
              {Array.from({ length: tally.drawnA }).map((_, i) => {
                const isLatest = !tally.showPlus && i === tally.drawnA - 1;
                return (
                  <div key={`a-${i}`} className="flex flex-col items-center">
                    <svg
                      width="14"
                      height="32"
                      viewBox="0 0 18 46"
                      className="overflow-visible"
                    >
                      <motion.line
                        x1="9"
                        y1="4"
                        x2="9"
                        y2="42"
                        stroke="#fde047"
                        strokeWidth="6"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.3, ease: "easeOut" }}
                      />
                    </svg>
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: isLatest ? 1.25 : 1 }}
                      className={`mt-0.5 text-xs font-black ${
                        isLatest ? "text-amber-300" : "text-amber-100/75"
                      }`}
                    >
                      {i + 1}
                    </motion.span>
                  </div>
                );
              })}
            </div>

            {/* Plus sign */}
            {tally.showPlus && (
              <motion.span
                initial={{ scale: 0, rotate: -30 }}
                animate={{ scale: 1, rotate: 0 }}
                className="text-3xl font-black text-white px-1 pb-3"
              >
                +
              </motion.span>
            )}

            {/* Group B chalk tally strokes (Cyan) with continuing count number */}
            <div className="flex items-end gap-2">
              {Array.from({ length: tally.drawnB }).map((_, i) => {
                const totalNum = tally.a + i + 1;
                const isLatest = !tally.showResult && i === tally.drawnB - 1;
                return (
                  <div key={`b-${i}`} className="flex flex-col items-center">
                    <svg
                      width="14"
                      height="32"
                      viewBox="0 0 18 46"
                      className="overflow-visible"
                    >
                      <motion.line
                        x1="9"
                        y1="4"
                        x2="9"
                        y2="42"
                        stroke="#38bdf8"
                        strokeWidth="6"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.3, ease: "easeOut" }}
                      />
                    </svg>
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: isLatest ? 1.25 : 1 }}
                      className={`mt-0.5 text-xs font-black ${
                        isLatest ? "text-sky-300" : "text-sky-100/75"
                      }`}
                    >
                      {totalNum}
                    </motion.span>
                  </div>
                );
              })}
            </div>

            {/* Final Answer */}
            {tally.showResult && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 320, damping: 16 }}
                className="flex items-center gap-2 pl-1"
              >
                <span className="text-3xl font-black text-white">=</span>
                <span className="flex h-11 min-w-11 items-center justify-center rounded-full border-2 border-emerald-300 bg-emerald-500/30 px-2.5 text-2xl font-black text-emerald-200">
                  {tally.answer}
                </span>
              </motion.div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
