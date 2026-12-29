"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type TeachLang = "hi" | "en";

export interface InteractiveTeachModalProps {
  open: boolean;
  lang: TeachLang;
  a: number;
  b: number;
  wrongPick: number;
  answer: number;
  onComplete: (learned: boolean) => void;
  onClose: () => void;
  playCountAudio?: (n: number) => void;
}

type Step = 1 | 2 | 3 | 4;

interface PlacedApple {
  id: number;
  group: "a" | "b";
  countedNumber: number | null;
}

const MAX_RENDERED_SLOTS = 12;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    if (mq.addEventListener) {
      mq.addEventListener("change", update);
      return () => mq.removeEventListener("change", update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, []);

  return reduced;
}

function AppleSvg({
  size = 40,
  counted = false,
  muted = false,
  group = "a",
}: {
  size?: number;
  counted?: boolean;
  muted?: boolean;
  group?: "a" | "b";
}) {
  const bodyFill = counted
    ? "#f59e0b"
    : group === "b"
      ? "#4ade80"
      : "#fb923c";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      style={{ opacity: muted ? 0.5 : 1, display: "block", flexShrink: 0 }}
    >
      {/* Leaf */}
      <path
        d="M33 16C34 9 41 6 47 7C46 13 40 17 33 16Z"
        fill={counted ? "#34d399" : group === "b" ? "#16a34a" : "#22c55e"}
      />
      {/* Stem */}
      <path
        d="M31 19C31 14 32 10 34 7"
        stroke="#92400e"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* Warm coral (Group A) / crisp green (Group B) apple body */}
      <path
        d="M32 20C27 16 14 18 12 31C10 44 19 56 27 56C29.5 56 30.8 54.5 32 54.5C33.2 54.5 34.5 56 37 56C45 56 54 44 52 31C50 18 37 16 32 20Z"
        fill={bodyFill}
      />
      {/* Soft highlight */}
      <ellipse
        cx="22"
        cy="31"
        rx="4.2"
        ry="8"
        transform="rotate(-14 22 31)"
        fill="#fff7ed"
        fillOpacity="0.45"
      />
    </svg>
  );
}

const BALL_COLORS = ["#38bdf8", "#a78bfa", "#34d399", "#fbbf24", "#f472b6"];

function BallSvg({
  size = 32,
  colorIndex = 0,
  highlighted = false,
}: {
  size?: number;
  colorIndex?: number;
  highlighted?: boolean;
}) {
  const fill = BALL_COLORS[colorIndex % BALL_COLORS.length];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      style={{ display: "block", flexShrink: 0 }}
    >
      <circle
        cx="20"
        cy="20"
        r="16"
        fill={fill}
        stroke={highlighted ? "#fef08a" : "rgba(255,255,255,0.45)"}
        strokeWidth={highlighted ? 3.5 : 1.5}
      />
      <ellipse
        cx="14.5"
        cy="13.5"
        rx="5"
        ry="3.2"
        transform="rotate(-24 14.5 13.5)"
        fill="#ffffff"
        fillOpacity="0.55"
      />
    </svg>
  );
}

function buildFreshCheckQuestion(a: number, b: number) {
  const safeA = Math.max(1, Math.min(9, Math.round(a)));
  const safeB = Math.max(1, Math.min(9, Math.round(b)));
  let ca = safeA + 1;
  let cb = safeB;

  if (ca + cb > 10) {
    if (safeA > 1) {
      ca = safeA - 1;
      cb = safeB;
    } else {
      ca = safeA;
      cb = Math.max(1, safeB - 1);
    }
  }

  const target = ca + cb;
  const candidateSet = new Set<number>([target]);
  const offsets = [1, -1, 2, -2, 3];
  for (const offset of offsets) {
    if (candidateSet.size >= 3) break;
    const next = target + offset;
    if (next >= 1 && next <= 10) {
      candidateSet.add(next);
    }
  }

  const options = Array.from(candidateSet).sort((x, y) => x - y);
  return { ca, cb, target, options };
}

export function InteractiveTeachModal(props: InteractiveTeachModalProps) {
  if (!props.open) return null;
  const resetKey = `${props.a}:${props.b}:${props.wrongPick}:${props.answer}:${props.lang}`;
  return <InteractiveTeachInner key={resetKey} {...props} />;
}

function InteractiveTeachInner({
  open,
  lang,
  a,
  b,
  wrongPick,
  answer,
  onComplete,
  onClose,
  playCountAudio,
}: InteractiveTeachModalProps) {
  const reducedMotion = usePrefersReducedMotion();
  const safeA = Math.max(0, Math.round(a));
  const safeB = Math.max(0, Math.round(b));
  const safeAnswer = Math.max(0, Math.round(answer));
  const safeWrong = Math.max(0, Math.round(wrongPick));
  const isHi = lang === "hi";

  const [step, setStep] = useState<Step>(1);
  const [placed, setPlaced] = useState<PlacedApple[]>([]);
  const [nextCount, setNextCount] = useState(1);
  const [countingFinished, setCountingFinished] = useState(false);

  // Drag ghost state for pointer drag-and-drop into the basket
  const [draggingGroup, setDraggingGroup] = useState<"a" | "b" | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [overBasket, setOverBasket] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; group: "a" | "b" } | null>(null);
  const basketRef = useRef<HTMLDivElement | null>(null);

  // Fresh check state (Step 4)
  const [checkCountedIds, setCheckCountedIds] = useState<Record<number, number>>({});
  const [checkHint, setCheckHint] = useState(false);
  const [checkSuccess, setCheckSuccess] = useState(false);
  const [gentleWobble, setGentleWobble] = useState<number | null>(null);
  const completedRef = useRef(false);
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const freshCheck = useMemo(() => buildFreshCheckQuestion(safeA, safeB), [safeA, safeB]);

  // Clean up any pending completion timer on unmount
  useEffect(() => {
    return () => {
      if (finishTimerRef.current) {
        clearTimeout(finishTimerRef.current);
      }
    };
  }, []);

  // Escape key closes modal safely
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const placedA = placed.filter((item) => item.group === "a").length;
  const placedB = placed.filter((item) => item.group === "b").length;
  const remainingA = Math.max(0, safeA - placedA);
  const remainingB = Math.max(0, safeB - placedB);
  const allPlaced = remainingA === 0 && remainingB === 0;

  const activeGroup: "a" | "b" | null =
    remainingA > 0 ? "a" : remainingB > 0 ? "b" : null;

  const hasWrongPick = safeWrong > 0 && safeWrong !== safeAnswer;
  const totalSlotsActual = Math.max(hasWrongPick ? safeWrong : 0, safeAnswer, placed.length);
  const visibleSlotsCount = Math.min(totalSlotsActual, MAX_RENDERED_SLOTS);
  const hiddenSlotCount = Math.max(0, totalSlotsActual - MAX_RENDERED_SLOTS);

  const emptyWrongSlots = hasWrongPick ? Math.max(0, safeWrong - placed.length) : 0;
  const extraBeyondWrong = hasWrongPick ? Math.max(0, placed.length - safeWrong) : 0;

  const placeOneApple = (group: "a" | "b") => {
    setPlaced((prev) => {
      const countA = prev.filter((item) => item.group === "a").length;
      const countB = prev.filter((item) => item.group === "b").length;
      if (group === "a" && countA >= safeA) return prev;
      if (group === "b" && (countA < safeA || countB >= safeB)) return prev;
      return [
        ...prev,
        { id: prev.length + 1, group, countedNumber: null },
      ];
    });
  };

  // Gentle transition to Step 3 once all apples are placed (NO auto-counting!)
  useEffect(() => {
    if (!open || step !== 2 || !allPlaced || safeA + safeB === 0) return;
    const timer = setTimeout(() => {
      setStep(3);
    }, reducedMotion ? 100 : 320);
    return () => clearTimeout(timer);
  }, [open, step, allPlaced, safeA, safeB, reducedMotion]);

  const handleAppleTrayPointerDown = (
    event: React.PointerEvent<HTMLButtonElement>,
    group: "a" | "b"
  ) => {
    if (group !== activeGroup) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragStartRef.current = { x: event.clientX, y: event.clientY, group };
    setDraggingGroup(group);
    setDragPos({ x: event.clientX, y: event.clientY });
  };

  const handleAppleTrayPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragStartRef.current) return;
    setDragPos({ x: event.clientX, y: event.clientY });
    const rect = basketRef.current?.getBoundingClientRect();
    if (rect) {
      const inside =
        event.clientX >= rect.left - 12 &&
        event.clientX <= rect.right + 12 &&
        event.clientY >= rect.top - 12 &&
        event.clientY <= rect.bottom + 12;
      setOverBasket(inside);
    }
  };

  const handleAppleTrayPointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dist = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    const rect = basketRef.current?.getBoundingClientRect();
    const droppedInside = rect
      ? event.clientX >= rect.left - 16 &&
        event.clientX <= rect.right + 16 &&
        event.clientY >= rect.top - 16 &&
        event.clientY <= rect.bottom + 16
      : false;

    dragStartRef.current = null;
    setDraggingGroup(null);
    setDragPos(null);
    setOverBasket(false);

    // Works seamlessly for both simple tap (dist < 10) and drag-into-basket!
    if (dist < 10 || droppedInside) {
      placeOneApple(start.group);
    }
  };

  const handleCountApple = (appleId: number) => {
    if (step !== 3) return;
    const target = placed.find((item) => item.id === appleId);
    if (!target) return;

    if (target.countedNumber !== null) {
      // Allow re-tapping an already-counted apple to hear its number again
      playCountAudio?.(target.countedNumber);
      return;
    }

    const assigned = nextCount;
    playCountAudio?.(assigned);

    setPlaced((prev) =>
      prev.map((item) =>
        item.id === appleId ? { ...item, countedNumber: assigned } : item
      )
    );
    const updatedNext = assigned + 1;
    setNextCount(updatedNext);
    if (assigned >= placed.length) {
      setCountingFinished(true);
    }
  };

  const handleCheckBallTap = (ballIndex: number) => {
    if (checkSuccess) return;
    if (checkCountedIds[ballIndex]) {
      playCountAudio?.(checkCountedIds[ballIndex]);
      return;
    }
    const nextNum = Object.keys(checkCountedIds).length + 1;
    playCountAudio?.(nextNum);
    setCheckCountedIds((prev) => ({ ...prev, [ballIndex]: nextNum }));
  };

  const finishWithSuccess = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (finishTimerRef.current) {
      clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    onComplete(true);
  };

  const handleCheckAnswer = (choice: number) => {
    if (checkSuccess) return;
    if (choice === freshCheck.target) {
      setCheckHint(false);
      setCheckSuccess(true);
      setGentleWobble(null);
      finishTimerRef.current = setTimeout(() => {
        finishWithSuccess();
      }, reducedMotion ? 250 : 1200);
    } else {
      setCheckHint(true);
      setGentleWobble(choice);
      setTimeout(() => setGentleWobble(null), 420);
    }
  };

  if (!open) return null;

  const filledLabel = isHi
    ? `${placed.length} भरे, ${emptyWrongSlots} खाली!`
    : `${placed.length} filled, ${emptyWrongSlots} empty!`;

  const moreThanPickLabel = isHi
    ? `${placed.length} भरे, ${extraBeyondWrong} और!`
    : `${placed.length} filled, ${extraBeyondWrong} more!`;

  const summaryBanner = !hasWrongPick
    ? isHi
      ? `कुल ${placed.length} सेब!`
      : `${placed.length} apples total!`
    : extraBeyondWrong > 0
      ? moreThanPickLabel
      : filledLabel;

  const stepLabels = isHi
    ? ["देखो", "रखो", "गिनो", "नया सवाल"]
    : ["Compare", "Place", "Count", "Check"];

  const cardAnimationClass = reducedMotion ? "" : "itm-pop-in";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4"
      style={{
        backgroundColor: "rgba(9, 14, 26, 0.86)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="itm-title"
    >
      <style>{`
        @keyframes itmPopIn {
          from { opacity: 0; transform: translateY(10px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes itmGentlePulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.04); }
        }
        @keyframes itmSoftWobble {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
        .itm-pop-in { animation: itmPopIn 220ms ease-out both; }
        .itm-pulse { animation: itmGentlePulse 1.6s ease-in-out infinite; }
        .itm-wobble { animation: itmSoftWobble 360ms ease-in-out; }
        @media (prefers-reduced-motion: reduce) {
          .itm-pop-in, .itm-pulse, .itm-wobble { animation: none !important; }
        }
      `}</style>

      {/* Dragging ghost apple */}
      {draggingGroup && dragPos && (
        <div
          aria-hidden="true"
          style={{
            position: "fixed",
            left: dragPos.x - 28,
            top: dragPos.y - 28,
            zIndex: 70,
            pointerEvents: "none",
          }}
        >
          <AppleSvg size={56} group={draggingGroup} />
        </div>
      )}

      <div
        className={`relative flex w-full max-w-[min(100%,540px)] flex-col gap-3 rounded-3xl border border-amber-300/25 bg-[#11192e] p-3 text-slate-50 shadow-2xl sm:gap-4 sm:p-5 ${cardAnimationClass}`}
        style={{
          maxHeight: "calc(100dvh - 16px)",
          overflowY: "auto",
        }}
      >
        {/* Top bar: 4-step ladder pills + Close button */}
        <div className="flex items-center justify-between gap-2">
          <div
            className="flex flex-1 items-center gap-1.5"
            aria-label={isHi ? "सीखने के कदम" : "Learning steps"}
          >
            {([1, 2, 3, 4] as Step[]).map((idx) => {
              const active = step === idx;
              const done = step > idx;
              return (
                <div
                  key={idx}
                  className="flex min-w-0 flex-1 flex-col items-center gap-1"
                >
                  <div
                    className="h-2 w-full rounded-full transition-colors"
                    style={{
                      backgroundColor: done
                        ? "#34d399"
                        : active
                          ? "#fbbf24"
                          : "rgba(148,163,184,0.28)",
                    }}
                  />
                  <span
                    className="max-w-full truncate py-0.5 text-[11px] font-bold leading-normal"
                    style={{
                      color: active ? "#fde68a" : done ? "#6ee7b7" : "#94a3b8",
                    }}
                  >
                    {stepLabels[idx - 1]}
                  </span>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isHi ? "बंद करें" : "Close"}
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
            style={{ minWidth: 56, minHeight: 56 }}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M6 6L18 18M18 6L6 18"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        {/* Encouraging header banner (NEVER negative red!) */}
        <div className="rounded-2xl border border-amber-300/20 bg-amber-400/10 px-3 py-2.5 text-center sm:px-4">
          <h2
            id="itm-title"
            className="text-lg font-extrabold leading-snug text-amber-200 sm:text-xl"
          >
            {step === 1 &&
              (safeWrong === 0 || safeWrong === answer
                ? isHi
                  ? "चलो साथ में जोड़ते हैं!"
                  : "Let's add together!"
                : isHi
                  ? `आपने ${safeWrong} चुना!`
                  : `You picked ${safeWrong}!`)}
            {step === 2 &&
              (isHi
                ? "सेब टोकरी में रखो!"
                : "Put the apples in the basket!")}
            {step === 3 &&
              (countingFinished
                ? summaryBanner
                : isHi
                  ? "हर सेब छूकर गिनो!"
                  : "Tap each apple to count!")}
            {step === 4 &&
              (checkSuccess
                ? isHi
                  ? "शाबाश! बिल्कुल सही!"
                  : "Awesome! You got it!"
                : isHi
                  ? "एक नया सवाल देखें!"
                  : "Try a fresh check!")}
          </h2>
          <p className="mt-1 text-sm font-semibold text-slate-200">
            {step === 1 &&
              (hasWrongPick
                ? isHi
                  ? "कोई बात नहीं, चलो साथ में देखें!"
                  : "No worries, let's see together!"
                : isHi
                  ? "पहले सेब टोकरी में रखो, फिर एक-एक करके गिनो!"
                  : "First put apples in the basket, then count one by one!")}
            {step === 2 &&
              (isHi
                ? `पहले ${safeA} सेब, फिर ${safeB} सेब — एक-एक करके टैप या ड्रैग करो।`
                : `First ${safeA}, then ${safeB} — tap or drag one by one.`)}
            {step === 3 &&
              (countingFinished
                ? isHi
                  ? `${safeA} + ${safeB} = ${safeAnswer} होता है!`
                  : `${safeA} + ${safeB} makes ${safeAnswer}!`
                : isHi
                  ? `अगला नंबर: ${nextCount}`
                  : `Next number: ${nextCount}`)}
            {step === 4 &&
              (checkSuccess
                ? isHi
                  ? "तुमने खुद सीख लिया!"
                  : "You learned it by yourself!"
                : isHi
                  ? `${freshCheck.ca} + ${freshCheck.cb} कितना होगा?`
                  : `What is ${freshCheck.ca} + ${freshCheck.cb}?`)}
          </p>
        </div>

        {/* Equation pill for Steps 1–3 */}
        {step !== 4 && (
          <div className="flex items-center justify-center gap-2 text-2xl font-black tracking-wide sm:text-3xl">
            <span className="rounded-xl bg-sky-500/20 px-3 py-1 text-sky-200">
              {safeA}
            </span>
            <span className="text-amber-300">+</span>
            <span className="rounded-xl bg-emerald-500/20 px-3 py-1 text-emerald-200">
              {safeB}
            </span>
            <span className="text-slate-400">=</span>
            <span
              className="rounded-xl border px-3 py-1"
              style={{
                borderColor:
                  step === 3 && countingFinished
                    ? "#34d399"
                    : "rgba(251,191,36,0.45)",
                backgroundColor:
                  step === 3 && countingFinished
                    ? "rgba(16,185,129,0.2)"
                    : "rgba(251,191,36,0.12)",
                color: step === 3 && countingFinished ? "#a7f3d0" : "#fde68a",
              }}
            >
              {step === 3 && countingFinished ? safeAnswer : "?"}
            </span>
          </div>
        )}

        {/* Basket / Dashed outlines container (Steps 1, 2, 3) */}
        {step !== 4 && (
          <div
            ref={basketRef}
            className="rounded-3xl border-2 border-dashed p-3 transition-colors"
            style={{
              borderColor: overBasket
                ? "#34d399"
                : step === 3 && countingFinished
                  ? "rgba(52,211,153,0.55)"
                  : "rgba(148,163,184,0.42)",
              backgroundColor: overBasket
                ? "rgba(16,185,129,0.14)"
                : "rgba(15,23,42,0.7)",
            }}
            aria-label={isHi ? "सेब की टोकरी" : "Apple basket"}
          >
            <div className="mb-2 flex items-center justify-between gap-2 text-xs font-bold text-slate-300">
              <span>
                {step === 1
                  ? hasWrongPick
                    ? isHi
                      ? `${safeWrong} खाली जगहें`
                      : `${safeWrong} empty outlines`
                    : isHi
                      ? "सेब रखने की टोकरी"
                      : "Apple basket"
                  : step === 2
                    ? isHi
                      ? `टोकरी में: ${placedA} + ${placedB}`
                      : `In basket: ${placedA} + ${placedB}`
                    : countingFinished
                      ? isHi
                        ? `टोकरी में कुल ${placed.length} सेब!`
                        : `Total in basket: ${placed.length} apples!`
                      : isHi
                        ? `गिने गए: ${nextCount - 1}`
                        : `Counted: ${nextCount - 1}`}
              </span>
              {step === 3 && countingFinished && (
                <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-amber-200">
                  {summaryBanner}
                </span>
              )}
              {hiddenSlotCount > 0 && (
                <span className="text-sky-300">+{hiddenSlotCount}</span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
              {Array.from({ length: visibleSlotsCount }).map((_, idx) => {
                const apple = placed[idx];
                const isWithinWrongPick = hasWrongPick && idx < safeWrong;
                const slotIsEmptyAfterCount =
                  step === 3 && countingFinished && !apple && isWithinWrongPick;

                if (apple && step === 3) {
                  const isCounted = apple.countedNumber !== null;
                  return (
                    <button
                      key={apple.id}
                      type="button"
                      onClick={() => handleCountApple(apple.id)}
                      aria-label={
                        isCounted
                          ? isHi
                            ? `सेब ${apple.countedNumber}`
                            : `Apple ${apple.countedNumber}`
                          : isHi
                            ? "गिनने के लिए सेब छूओ"
                            : "Tap apple to count"
                      }
                      className={`relative flex h-14 w-14 flex-col items-center justify-center rounded-2xl border-2 transition-transform cursor-pointer ${
                        !isCounted && !reducedMotion ? "itm-pulse" : ""
                      }`}
                      style={{
                        minWidth: 56,
                        minHeight: 56,
                        borderColor: isCounted ? "#34d399" : "#fbbf24",
                        backgroundColor: isCounted
                          ? "rgba(16,185,129,0.2)"
                          : "rgba(251,191,36,0.12)",
                      }}
                    >
                      <AppleSvg size={42} counted={isCounted} group={apple.group} />
                      {isCounted && (
                        <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400 text-xs font-black text-slate-950 shadow">
                          {apple.countedNumber}
                        </span>
                      )}
                    </button>
                  );
                }

                if (apple) {
                  return (
                    <div
                      key={apple.id}
                      className="flex h-14 w-14 items-center justify-center rounded-2xl border-2"
                      style={{
                        minWidth: 56,
                        minHeight: 56,
                        borderColor:
                          apple.group === "a"
                            ? "rgba(56,189,248,0.65)"
                            : "rgba(52,211,153,0.65)",
                        backgroundColor:
                          apple.group === "a"
                            ? "rgba(56,189,248,0.12)"
                            : "rgba(52,211,153,0.12)",
                      }}
                    >
                      <AppleSvg size={42} group={apple.group} />
                    </div>
                  );
                }

                // Empty dashed slot: only number slots up to wrongPick (never spoil the real answer count!)
                return (
                  <div
                    key={`slot-${idx}`}
                    className="flex h-14 w-14 flex-col items-center justify-center rounded-2xl border-2 border-dashed text-xs font-extrabold"
                    style={{
                      minWidth: 56,
                      minHeight: 56,
                      borderColor: slotIsEmptyAfterCount
                        ? "rgba(125,211,252,0.8)"
                        : isWithinWrongPick
                          ? "rgba(251,191,36,0.5)"
                          : "rgba(148,163,184,0.45)",
                      backgroundColor: slotIsEmptyAfterCount
                        ? "rgba(56,189,248,0.1)"
                        : "rgba(30,41,59,0.45)",
                      color: slotIsEmptyAfterCount ? "#7dd3fc" : "#94a3b8",
                    }}
                    aria-label={isHi ? "खाली जगह" : "Empty slot"}
                  >
                    <span>{hasWrongPick ? idx + 1 : "?"}</span>
                    {slotIsEmptyAfterCount && (
                      <span className="text-[9px] font-bold uppercase leading-none">
                        {isHi ? "खाली" : "empty"}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Step 3 filled vs empty bar */}
            {step === 3 && countingFinished && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <span className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-sm font-black text-emerald-200">
                  {isHi ? `${placed.length} भरे` : `${placed.length} filled`}
                </span>
                {emptyWrongSlots > 0 && (
                  <span className="rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-sm font-black text-sky-200">
                    {isHi ? `${emptyWrongSlots} खाली` : `${emptyWrongSlots} empty`}
                  </span>
                )}
                {extraBeyondWrong > 0 && (
                  <span className="rounded-xl border border-amber-300/40 bg-amber-400/15 px-3 py-1.5 text-sm font-black text-amber-200">
                    {isHi
                      ? `${safeWrong} से ${extraBeyondWrong} ज़्यादा`
                      : `${extraBeyondWrong} more than ${safeWrong}`}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Step 1: CTA to start placing apples */}
        {step === 1 && (
          <button
            type="button"
            onClick={() => setStep(2)}
            className="flex min-h-[58px] w-full items-center justify-center rounded-2xl bg-amber-400 px-5 text-lg font-black text-slate-950 shadow-lg hover:bg-amber-300"
          >
            {isHi ? "चलो सेब रखें →" : "Let's add apples →"}
          </button>
        )}

        {/* Step 2: Interactive apple trays (a tray + b tray) */}
        {step === 2 && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-center gap-2 sm:gap-3">
              {/* Group A tray */}
              <button
                type="button"
                disabled={activeGroup !== "a"}
                onPointerDown={(e) => handleAppleTrayPointerDown(e, "a")}
                onPointerMove={handleAppleTrayPointerMove}
                onPointerUp={handleAppleTrayPointerUp}
                onPointerCancel={handleAppleTrayPointerUp}
                className={`flex min-h-[76px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-2 transition-opacity ${
                  activeGroup === "a" && !reducedMotion ? "itm-pulse" : ""
                }`}
                style={{
                  touchAction: activeGroup === "a" ? "none" : "auto",
                  borderColor:
                    activeGroup === "a"
                      ? "#38bdf8"
                      : "rgba(148,163,184,0.25)",
                  backgroundColor:
                    activeGroup === "a"
                      ? "rgba(56,189,248,0.16)"
                      : "rgba(30,41,59,0.4)",
                  opacity: activeGroup === "a" ? 1 : 0.55,
                  cursor: activeGroup === "a" ? "grab" : "default",
                }}
                aria-label={
                  isHi
                    ? `पहले हिस्से के ${remainingA} सेब बाकी`
                    : `${remainingA} apples left in first group`
                }
              >
                <AppleSvg size={38} muted={remainingA === 0} />
                <span className="text-xs font-extrabold text-sky-200">
                  {remainingA > 0
                    ? isHi
                      ? `+1 रखो (${remainingA} बाकी)`
                      : `Add 1 (${remainingA} left)`
                    : isHi
                      ? `${safeA} रखे ✓`
                      : `${safeA} done ✓`}
                </span>
              </button>

              <span className="text-2xl font-black text-amber-300">+</span>

              {/* Group B tray */}
              <button
                type="button"
                disabled={activeGroup !== "b"}
                onPointerDown={(e) => handleAppleTrayPointerDown(e, "b")}
                onPointerMove={handleAppleTrayPointerMove}
                onPointerUp={handleAppleTrayPointerUp}
                onPointerCancel={handleAppleTrayPointerUp}
                className={`flex min-h-[76px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-2 transition-opacity ${
                  activeGroup === "b" && !reducedMotion ? "itm-pulse" : ""
                }`}
                style={{
                  touchAction: activeGroup === "b" ? "none" : "auto",
                  borderColor:
                    activeGroup === "b"
                      ? "#34d399"
                      : "rgba(148,163,184,0.25)",
                  backgroundColor:
                    activeGroup === "b"
                      ? "rgba(52,211,153,0.16)"
                      : "rgba(30,41,59,0.4)",
                  opacity: activeGroup === "b" ? 1 : 0.55,
                  cursor: activeGroup === "b" ? "grab" : "default",
                }}
                aria-label={
                  isHi
                    ? `दूसरे हिस्से के ${remainingB} सेब बाकी`
                    : `${remainingB} apples left in second group`
                }
              >
                <AppleSvg size={38} muted={remainingB === 0} />
                <span className="text-xs font-extrabold text-emerald-200">
                  {remainingB > 0
                    ? isHi
                      ? `+1 रखो (${remainingB} बाकी)`
                      : `Add 1 (${remainingB} left)`
                    : isHi
                      ? `${safeB} रखे ✓`
                      : `${safeB} done ✓`}
                </span>
              </button>
            </div>

            {allPlaced && (
              <button
                type="button"
                onClick={() => setStep(3)}
                className="flex min-h-[56px] w-full items-center justify-center rounded-2xl bg-emerald-400 px-5 text-lg font-black text-slate-950 hover:bg-emerald-300"
              >
                {isHi ? "अब साथ में गिनें →" : "Now count them →"}
              </button>
            )}
          </div>
        )}

        {/* Step 3: CTA once all apples counted manually */}
        {step === 3 && (
          <div className="flex flex-col gap-2">
            {!countingFinished ? (
              <div className="rounded-2xl bg-white/5 px-3 py-3 text-center text-sm font-bold text-amber-200">
                {isHi
                  ? `ऊपर हर सेब को छूकर गिनो (${nextCount - 1}/${placed.length})`
                  : `Tap every apple above to count (${nextCount - 1}/${placed.length})`}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setStep(4)}
                className="flex min-h-[58px] w-full items-center justify-center rounded-2xl bg-emerald-400 px-5 text-lg font-black text-slate-950 shadow-lg hover:bg-emerald-300"
              >
                {isHi ? "एक नया सवाल हल करें →" : "Try a fresh check →"}
              </button>
            )}
          </div>
        )}

        {/* Step 4: Fresh Check Question with Ball Icons & 3 Big Choices */}
        {step === 4 && (
          <div className="flex flex-col gap-4">
            {/* Visual ball prompt (tappable to count if child wants!) */}
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-3xl border border-white/10 bg-[#0d1426] p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {Array.from({ length: freshCheck.ca }).map((_, idx) => {
                  const id = idx;
                  const num = checkCountedIds[id];
                  return (
                    <button
                      key={`ca-${idx}`}
                      type="button"
                      onClick={() => handleCheckBallTap(id)}
                      className="relative flex h-12 w-12 items-center justify-center rounded-full"
                      aria-label={isHi ? `गेंद ${idx + 1}` : `Ball ${idx + 1}`}
                    >
                      <BallSvg size={36} colorIndex={0} highlighted={Boolean(num)} />
                      {num && (
                        <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-300 text-[10px] font-black text-slate-950">
                          {num}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <span className="px-1 text-2xl font-black text-amber-300">+</span>

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {Array.from({ length: freshCheck.cb }).map((_, idx) => {
                  const id = freshCheck.ca + idx;
                  const num = checkCountedIds[id];
                  return (
                    <button
                      key={`cb-${idx}`}
                      type="button"
                      onClick={() => handleCheckBallTap(id)}
                      className="relative flex h-12 w-12 items-center justify-center rounded-full"
                      aria-label={isHi ? `गेंद ${id + 1}` : `Ball ${id + 1}`}
                    >
                      <BallSvg size={36} colorIndex={2} highlighted={Boolean(num)} />
                      {num && (
                        <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-300 text-[10px] font-black text-slate-950">
                          {num}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <span className="px-1 text-2xl font-black text-slate-400">= ?</span>
            </div>

            {checkHint && !checkSuccess && (
              <div className="rounded-2xl border border-amber-300/30 bg-amber-400/10 px-3 py-2 text-center text-sm font-bold text-amber-200">
                {isHi
                  ? "कोई बात नहीं! ऊपर की गेंदें छूकर गिनो और फिर चुनो।"
                  : "No worries! Tap the balls above to count and try again."}
              </div>
            )}

            {/* 3 large >=56px choice buttons with mini ball icons */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {freshCheck.options.map((choice) => {
                const isWinner = checkSuccess && choice === freshCheck.target;
                const isWobbling = gentleWobble === choice;
                return (
                  <button
                    key={choice}
                    type="button"
                    disabled={checkSuccess && choice !== freshCheck.target}
                    onClick={() => handleCheckAnswer(choice)}
                    className={`flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 p-2 transition-colors ${
                      isWobbling && !reducedMotion ? "itm-wobble" : ""
                    }`}
                    style={{
                      minHeight: 84,
                      borderColor: isWinner
                        ? "#34d399"
                        : "rgba(255,255,255,0.16)",
                      backgroundColor: isWinner
                        ? "rgba(16,185,129,0.28)"
                        : "rgba(30,41,59,0.85)",
                    }}
                  >
                    <span className="text-2xl font-black text-white">
                      {choice}
                    </span>
                    <div
                      className="flex max-w-full flex-wrap items-center justify-center gap-0.5"
                      aria-hidden="true"
                    >
                      {Array.from({ length: Math.min(choice, 10) }).map((_, bi) => (
                        <span
                          key={bi}
                          className="h-2.5 w-2.5 rounded-full"
                          style={{
                            backgroundColor:
                              BALL_COLORS[bi % BALL_COLORS.length],
                          }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            {checkSuccess && (
              <button
                type="button"
                onClick={finishWithSuccess}
                className="flex min-h-[58px] w-full items-center justify-center rounded-2xl bg-emerald-400 px-5 text-lg font-black text-slate-950 shadow-lg hover:bg-emerald-300"
              >
                {isHi ? "आगे बढ़ें ✓" : "Continue ✓"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default InteractiveTeachModal;
