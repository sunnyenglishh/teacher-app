"use client";

import { motion, AnimatePresence } from "motion/react";
import { useGameStore } from "@/store/gameStore";

export function BlackboardOverlay() {
  const tally = useGameStore((s) => s.tally);
  const characterId = useGameStore((s) => s.characterId);

  // Meethi Madam counts directly on her 3D classroom board with real arm-IK pointer!
  if (characterId === "meethi_madam") return null;

  return (
    <AnimatePresence>
      {tally.visible && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: -12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: -12 }}
          className="pointer-events-none mx-auto w-[min(94%,clamp(220px,62cqi,560px))] rounded-[clamp(12px,2cqi,20px)] border-2 border-amber-700/85 bg-emerald-950/92 px-[clamp(8px,2.2cqi,18px)] py-[clamp(4px,1.2cqi,10px)] shadow-2xl backdrop-blur-xs"
        >
          <div className="flex flex-wrap items-center justify-center gap-[clamp(4px,1.6cqi,12px)]">
            {/* Group A chalk tally strokes (Yellow) with live count number */}
            <div className="flex items-end gap-[clamp(3px,1cqi,8px)]">
              {Array.from({ length: tally.drawnA }).map((_, i) => {
                const isLatest = !tally.showPlus && i === tally.drawnA - 1;
                return (
                  <div key={`a-${i}`} className="flex flex-col items-center">
                    <svg
                      viewBox="0 0 18 46"
                      className="h-[clamp(18px,5.2cqi,36px)] w-[clamp(8px,2.2cqi,15px)] overflow-visible"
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
                      className={`mt-0.5 text-[clamp(9px,1.7cqi,13px)] font-black tabular-nums ${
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
                className="px-0.5 pb-[clamp(6px,1.6cqi,12px)] text-[clamp(1rem,3.4cqi,2rem)] font-black text-white"
              >
                +
              </motion.span>
            )}

            {/* Group B chalk tally strokes (Cyan) with continuing count number */}
            <div className="flex items-end gap-[clamp(3px,1cqi,8px)]">
              {Array.from({ length: tally.drawnB }).map((_, i) => {
                const totalNum = tally.a + i + 1;
                const isLatest = !tally.showResult && i === tally.drawnB - 1;
                return (
                  <div key={`b-${i}`} className="flex flex-col items-center">
                    <svg
                      viewBox="0 0 18 46"
                      className="h-[clamp(18px,5.2cqi,36px)] w-[clamp(8px,2.2cqi,15px)] overflow-visible"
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
                      className={`mt-0.5 text-[clamp(9px,1.7cqi,13px)] font-black tabular-nums ${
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
                className="flex items-center gap-[clamp(4px,1.2cqi,10px)] pl-0.5"
              >
                <span className="text-[clamp(1rem,3.4cqi,2rem)] font-black text-white">=</span>
                <span className="flex h-[clamp(28px,6.5cqi,46px)] min-w-[clamp(28px,6.5cqi,46px)] items-center justify-center rounded-full border-2 border-emerald-300 bg-emerald-500/30 px-[clamp(6px,1.6cqi,12px)] text-[clamp(0.95rem,3.1cqi,1.6rem)] font-black tabular-nums text-emerald-200">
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
