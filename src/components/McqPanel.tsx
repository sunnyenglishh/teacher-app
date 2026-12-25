"use client";

import type { McqQuestion } from "@/types/teacher";

interface McqPanelProps {
  question: McqQuestion;
  questionIndex: number;
  totalQuestions: number;
  score: number;
  selectedOption: number | null;
  wrongAttempts: number;
  isSolved: boolean;
  autoNextSeconds: number | null;
  isQuizFinished: boolean;
  onSelectOption: (index: number) => void;
  onNext: () => void;
  onRestart: () => void;
  onReadQuestion: () => void;
}

const OPTION_STYLES = [
  "bg-rose-500 text-white",
  "bg-sky-500 text-white",
  "bg-amber-500 text-white",
  "bg-violet-500 text-white",
];

const OPTION_LABELS = ["A", "B", "C", "D"];

export function McqPanel({
  question,
  questionIndex,
  totalQuestions,
  score,
  selectedOption,
  wrongAttempts,
  isSolved,
  autoNextSeconds,
  isQuizFinished,
  onSelectOption,
  onNext,
  onRestart,
  onReadQuestion,
}: McqPanelProps) {
  if (isQuizFinished) {
    return (
      <section className="flex flex-col justify-between rounded-3xl border-2 border-purple-200 bg-white p-5 sm:p-7 shadow-md text-center">
        <div className="space-y-3 py-6">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-100 text-4xl">
            🏆
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            शाबाश चैंपियन! 🎉
          </h2>
          <p className="text-base text-slate-600 font-medium">
            आपने सभी {totalQuestions} सवाल पूरे किए! स्कोर:{" "}
            <strong className="text-emerald-600">
              {score}/{totalQuestions}
            </strong>
          </p>
        </div>

        <button
          type="button"
          onClick={onRestart}
          className="w-full rounded-2xl bg-indigo-600 hover:bg-indigo-700 px-6 py-3.5 text-base font-bold text-white shadow-sm transition active:scale-95 cursor-pointer"
        >
          🔄 फिर से खेलें
        </button>
      </section>
    );
  }

  const progressPercent = ((questionIndex + 1) / totalQuestions) * 100;

  return (
    <section
      aria-label="बच्चों के MCQ सवाल"
      className="flex flex-col justify-between rounded-3xl border-2 border-indigo-100 bg-white p-4 sm:p-6 shadow-md"
    >
      <div>
        {/* Top Row */}
        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 text-indigo-800 px-3 py-1">
            <span>{question.emoji}</span>
            <span>{question.subject}</span>
          </span>
          <div className="flex items-center gap-2">
            <span className="text-slate-600">
              सवाल {questionIndex + 1}/{totalQuestions}
            </span>
            <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5">
              ⭐ {score}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-2.5 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Question Text */}
        <div className="mt-4 flex items-start justify-between gap-2">
          <h2 className="text-xl sm:text-2xl font-extrabold leading-snug text-slate-900">
            {question.question}
          </h2>
          <button
            type="button"
            onClick={onReadQuestion}
            className="shrink-0 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-3 py-1.5 text-xs font-bold text-indigo-700 transition active:scale-95 cursor-pointer"
          >
            🗣️ बोलें
          </button>
        </div>

        {/* 2x2 Kid-Friendly Big Touch Buttons */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3">
          {question.options.map((option, idx) => {
            const isSelected = selectedOption === idx;
            const isCorrect = idx === question.correctIndex;

            let cardStyle =
              "border-slate-200 bg-slate-50/70 hover:border-indigo-400 hover:bg-indigo-50/60 text-slate-900";

            if (isSolved && isCorrect) {
              cardStyle =
                "border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-300";
            } else if (isSelected && !isCorrect) {
              cardStyle =
                "border-rose-500 bg-rose-50 text-rose-900 ring-2 ring-rose-300";
            }

            return (
              <button
                key={option}
                type="button"
                disabled={isSolved}
                onClick={() => onSelectOption(idx)}
                className={`flex items-center gap-2.5 rounded-2xl border-2 p-3 sm:p-4 text-left transition active:scale-95 cursor-pointer disabled:cursor-default ${cardStyle}`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold shadow-xs ${
                    isSolved && isCorrect
                      ? "bg-emerald-600 text-white"
                      : isSelected && !isCorrect
                        ? "bg-rose-600 text-white"
                        : OPTION_STYLES[idx]
                  }`}
                >
                  {OPTION_LABELS[idx]}
                </span>
                <span className="text-base sm:text-lg font-extrabold">
                  {option}
                </span>
              </button>
            );
          })}
        </div>

        {/* Visual Helper Banner */}
        {wrongAttempts > 0 && !isSolved && (
          <div className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-amber-950">
            🎈 ब्लैकबोर्ड और गुब्बारे देखकर फिर से सही जवाब चुनिए!
          </div>
        )}

        {isSolved && (
          <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-emerald-950">
            ✅ {question.explanation}
          </div>
        )}
      </div>

      {/* Auto-Advance + Next Button */}
      <div className="mt-4 flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <span className="text-xs font-semibold text-slate-500">
          {autoNextSeconds !== null
            ? `⏱️ अगला सवाल ${autoNextSeconds} सेकंड में खुद आएगा...`
            : "कोई भी विकल्प दबाएँ"}
        </span>
        <button
          type="button"
          onClick={onNext}
          className="rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs sm:text-sm font-bold text-white transition active:scale-95 cursor-pointer"
        >
          {questionIndex + 1 === totalQuestions ? "परिणाम 🏆" : "अगला →"}
        </button>
      </div>
    </section>
  );
}
