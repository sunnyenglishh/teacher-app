"use client";

import type { McqQuestion } from "@/types/teacher";

interface McqPanelProps {
  question: McqQuestion;
  questionIndex: number;
  totalQuestions: number;
  score: number;
  selectedOption: number | null;
  wrongAttempts: number;
  isResolved: boolean;
  isQuizFinished: boolean;
  onSelectOption: (index: number) => void;
  onNext: () => void;
  onRestart: () => void;
  onReadQuestion: () => void;
}

const OPTION_LABELS = ["A", "B", "C", "D"];

export function McqPanel({
  question,
  questionIndex,
  totalQuestions,
  score,
  selectedOption,
  wrongAttempts,
  isResolved,
  isQuizFinished,
  onSelectOption,
  onNext,
  onRestart,
  onReadQuestion,
}: McqPanelProps) {
  if (isQuizFinished) {
    const percentage = Math.round((score / totalQuestions) * 100);
    return (
      <section className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="space-y-4 text-center py-6">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-100 text-3xl">
            🏆
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            क्विज़ पूरा हो गया!
          </h2>
          <p className="text-slate-600 text-base">
            आपने {totalQuestions} में से{" "}
            <span className="font-bold text-emerald-600">{score}</span> सवाल सही
            किए ({percentage}%)।
          </p>
          <div className="mx-auto max-w-xs h-3 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onRestart}
          className="mt-4 w-full rounded-2xl bg-slate-900 hover:bg-slate-800 px-6 py-3.5 text-base font-semibold text-white transition active:scale-[0.99] cursor-pointer"
        >
          🔄 फिर से शुरू करें
        </button>
      </section>
    );
  }

  const progressPercent = ((questionIndex + 1) / totalQuestions) * 100;

  return (
    <section
      aria-label="MCQ सवाल"
      className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm"
    >
      <div>
        {/* Header & Progress */}
        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-medium text-slate-500">
          <span className="rounded-full bg-indigo-50 text-indigo-700 px-3 py-1 font-semibold">
            {question.subject}
          </span>
          <div className="flex items-center gap-3">
            <span>
              सवाल{" "}
              <strong className="text-slate-900">
                {questionIndex + 1}/{totalQuestions}
              </strong>
            </span>
            <span className="rounded-full bg-emerald-50 text-emerald-700 px-2.5 py-0.5 font-semibold">
              स्कोर: {score}
            </span>
          </div>
        </div>

        <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Question */}
        <div className="mt-5 flex items-start justify-between gap-3">
          <h2 className="text-lg sm:text-2xl font-bold leading-snug text-slate-900">
            {question.question}
          </h2>
          <button
            type="button"
            onClick={onReadQuestion}
            title="सवाल बोलकर सुनें"
            className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition active:scale-95 cursor-pointer"
          >
            🗣️ बोलें
          </button>
        </div>

        {/* Options */}
        <div className="mt-5 grid grid-cols-1 gap-3">
          {question.options.map((option, idx) => {
            const isSelected = selectedOption === idx;
            const isCorrect = idx === question.correctIndex;

            let buttonStyle =
              "border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40 text-slate-800";

            if (isResolved && isCorrect) {
              buttonStyle =
                "border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-200";
            } else if (isSelected && !isCorrect) {
              buttonStyle =
                "border-rose-400 bg-rose-50 text-rose-900 ring-2 ring-rose-200";
            }

            return (
              <button
                key={option}
                type="button"
                disabled={isResolved}
                onClick={() => onSelectOption(idx)}
                className={`group flex w-full items-center gap-3.5 rounded-2xl border p-3.5 sm:p-4 text-left transition active:scale-[0.99] disabled:cursor-default cursor-pointer ${buttonStyle}`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                    isResolved && isCorrect
                      ? "bg-emerald-600 text-white"
                      : isSelected && !isCorrect
                        ? "bg-rose-500 text-white"
                        : "bg-slate-100 text-slate-700 group-hover:bg-indigo-100 group-hover:text-indigo-700"
                  }`}
                >
                  {OPTION_LABELS[idx]}
                </span>
                <span className="text-sm sm:text-base font-medium">
                  {option}
                </span>
              </button>
            );
          })}
        </div>

        {/* Hint / Explanation Box */}
        {wrongAttempts === 1 && !isResolved && (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-800">
            ⚠️ एक और मौका है! ध्यान से सोचकर सही विकल्प चुनिए।
          </div>
        )}

        {isResolved && (
          <div className="mt-4 rounded-2xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-xs sm:text-sm text-blue-950">
            <span className="font-bold">💡 व्याख्या: </span>
            {question.explanation}
          </div>
        )}
      </div>

      {/* Footer Action */}
      <div className="mt-6 flex items-center justify-between gap-3">
        <span className="text-xs text-slate-400">
          {isResolved
            ? "आगे बढ़ने के लिए बटन दबाएँ"
            : "सही विकल्प पर टैप करें"}
        </span>
        <button
          type="button"
          disabled={!isResolved}
          onClick={onNext}
          className="rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 px-5 py-3 text-sm sm:text-base font-semibold text-white transition active:scale-95 cursor-pointer disabled:cursor-not-allowed"
        >
          {questionIndex + 1 === totalQuestions
            ? "परिणाम देखें →"
            : "अगला सवाल →"}
        </button>
      </div>
    </section>
  );
}
