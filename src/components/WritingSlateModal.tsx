"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TeacherAvatar } from "@/components/StartScreen";
import { audioEngine } from "@/lib/audioEngine";
import {
  evaluateGlyphAttempt,
  freshSlateProgress,
  isSlateMastered,
  loadSlateProgress,
  nextSlateProgress,
  saveSlateProgress,
  type SlateEvalResult,
  type SlateProgress,
  type SlateState,
} from "@/lib/evaluateGlyph";
import type { CharacterId } from "@/store/gameStore";
import { GLYPHS, type GlyphCategory, type Pt } from "@/lib/writingGlyphs";

export type SlateAgeBand = "3-4" | "5-6" | "7-8" | "9-10";
export type SlateLang = "hi" | "en";

export interface WritingSlateModalProps {
  open: boolean;
  lang: SlateLang;
  ageBand: SlateAgeBand;
  characterId?: CharacterId;
  teacherImageSrc?: string;
  teacherName?: string;
  initialGlyphId?: string;
  onMastered?: (glyphId: string) => void;
  onNeedsRetry?: (glyphId: string) => void;
  onClose: () => void;
}

const GUIDE_OPACITY_BY_STAGE: Record<1 | 2 | 3, number> = {
  1: 0.45,
  2: 0.15,
  3: 0,
};

function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getSlateFeedbackText(state: SlateState, label: string, isHi: boolean, schoolOrder: boolean): string {
  switch (state) {
    case "passed_freehand":
      return isHi
        ? `कमाल! बिना लाइन के '${label}' लिख लिया!`
        : `Amazing! You wrote '${label}' from memory!`;
    case "passed_clean":
      return isHi
        ? schoolOrder
          ? `वाह! एकदम सही क्रम में '${label}' बनाया!`
          : `शाबाश! एकदम साफ़ '${label}' लिखा!`
        : schoolOrder
          ? `Awesome! Perfect stroke order for '${label}'!`
          : `Awesome! Super clean '${label}'!`;
    case "passed_approx":
      return isHi ? `शाबाश! '${label}' बन गया!` : `Nice job! That looks like '${label}'!`;
    case "missing_shirorekha":
      return isHi
        ? `ऊपर की छत (शिरोरेखा) बाक़ी है! चमकती लाइन जोड़ो।`
        : `Add the top line to finish '${label}'!`;
    case "missing_one_stroke":
      return isHi
        ? `एक लाइन छूट गई है! चमकती हुई लाइन जोड़ दो।`
        : `One line is missing! Add the glowing stroke.`;
    case "too_small":
      return isHi
        ? `थोड़ा बड़ा लिखो, ताकि साफ़ दिखे!`
        : `Try writing it a little bigger!`;
    case "too_messy_scribble":
      return isHi
        ? `आराम से बनाओ! साफ़ करके धीरे-धीरे लिखो।`
        : `Take it slow! Let's clear and draw carefully.`;
    case "improved_vs_last":
      return isHi
        ? `पहले से बहुत अच्छा! बस थोड़ा और पूरा करो।`
        : `Much better than last time! Almost there.`;
    case "lifted_early":
      return isHi
        ? `बढ़िया शुरुआत! पूरा करने के लिए आगे बढ़ाओ।`
        : `Good start! Keep going to finish '${label}'.`;
    case "not_yet":
    default:
      return isHi
        ? `अच्छी कोशिश! एक बार फिर से '${label}' बनाओ।`
        : `Nice try! Let's give '${label}' another go.`;
  }
}

const CATEGORY_TABS: Array<{ id: GlyphCategory; labelHi: string; labelEn: string }> = [
  { id: "num", labelHi: "0–9 गिनती", labelEn: "0–9 Numbers" },
  { id: "en", labelHi: "A–Z अंग्रेज़ी", labelEn: "A–Z English" },
  { id: "hi", labelHi: "अ–ज्ञ हिंदी", labelEn: "अ–ज्ञ Hindi" },
];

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

function FallbackTeacherAvatar() {
  return (
    <svg width="64" height="64" viewBox="0 0 80 80" fill="none" aria-hidden="true">
      <circle cx="40" cy="40" r="38" fill="#1e293b" stroke="#fbbf24" strokeWidth="3" />
      {/* Hair */}
      <path d="M18 39C18 22 28 14 40 14C52 14 62 22 62 39C62 44 60 49 58 51H22C20 49 18 44 18 39Z" fill="#451a03" />
      {/* Shoulders */}
      <path d="M17 72C20 57 30 53 40 53C50 53 60 57 63 72" fill="#0d9488" />
      {/* Face */}
      <circle cx="40" cy="39" r="16" fill="#fed7aa" />
      {/* Bindi */}
      <circle cx="40" cy="31" r="1.8" fill="#f59e0b" />
      {/* Eyes */}
      <circle cx="34" cy="38" r="2.2" fill="#1e293b" />
      <circle cx="46" cy="38" r="2.2" fill="#1e293b" />
      {/* Warm smile */}
      <path d="M34 45C36.5 48.5 43.5 48.5 46 45" stroke="#9a3412" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function WritingSlateModal(props: WritingSlateModalProps) {
  if (!props.open) return null;
  const resetKey = `${props.initialGlyphId ?? "A"}:${props.ageBand}:${props.lang}`;
  return <WritingSlateInner key={resetKey} {...props} />;
}

function WritingSlateInner({
  open,
  lang,
  ageBand,
  characterId = "scientist",
  teacherImageSrc,
  teacherName,
  initialGlyphId,
  onMastered,
  onNeedsRetry,
  onClose,
}: WritingSlateModalProps) {
  const isHi = lang === "hi";
  const reducedMotion = usePrefersReducedMotion();

  const [glyphId, setGlyphId] = useState<string>(() => {
    if (initialGlyphId && GLYPHS.some((g) => g.id === initialGlyphId)) {
      return initialGlyphId;
    }
    return "1";
  });
  const [avatarFailed, setAvatarFailed] = useState(false);

  const glyphIndex = useMemo(
    () => Math.max(0, GLYPHS.findIndex((g) => g.id === glyphId)),
    [glyphId]
  );
  const glyph = GLYPHS[glyphIndex];
  const activeCategory: GlyphCategory = glyph.category;
  const visibleGlyphs = useMemo(
    () => GLYPHS.filter((g) => g.category === activeCategory),
    [activeCategory]
  );

  // Per-glyph 3-stage mastery progress persisted locally (nanhe.slate.v1, zero PII)
  const [slateProgress, setSlateProgress] = useState<SlateProgress>(() => {
    if (typeof window === "undefined") return freshSlateProgress();
    return loadSlateProgress(glyphId);
  });
  const [userStrokes, setUserStrokes] = useState<Pt[][]>([]);
  const [missingStrokes, setMissingStrokes] = useState<number[]>([]);
  const [finishStatus, setFinishStatus] = useState<"none" | "mastered" | "retry">("none");
  const [speechText, setSpeechText] = useState<string>(() => {
    const startGlyph = GLYPHS.find((g) => g.id === glyphId) ?? GLYPHS[0];
    return isHi
      ? `स्लेट पर '${startGlyph.label}' बनाओ!`
      : `Draw '${startGlyph.label}' on the slate!`;
  });

  const playSlateVoice = useCallback(
    (kind: "start" | "good" | "retry") => {
      const speaker =
        characterId === "guddi"
          ? "guddi"
          : characterId === "sheru"
            ? "sheru"
            : characterId === "meethi_madam"
              ? "meethi"
              : "satvik";
      const clipId = `slate_${speaker}_${kind}_${lang}`;
      audioEngine.unlockAudio();
      audioEngine.stopVoice();
      if (audioEngine.getEntry(clipId)) {
        void audioEngine.playClip(clipId).catch(() => {});
        return;
      }
      void audioEngine
        .loadShard(characterId, lang)
        .then(() => {
          if (audioEngine.getEntry(clipId)) {
            return audioEngine.playClip(clipId);
          }
          return undefined;
        })
        .catch(() => {});
    },
    [characterId, lang]
  );

  // Immediately prefetch all 3 slate voice clips on mount so feedback plays with 0ms network lag
  useEffect(() => {
    const speaker =
      characterId === "guddi"
        ? "guddi"
        : characterId === "sheru"
          ? "sheru"
          : characterId === "meethi_madam"
            ? "meethi"
            : "satvik";
    const ids = ["start", "good", "retry"].map((k) => `slate_${speaker}_${k}_${lang}`);
    void audioEngine
      .loadShard(characterId, lang)
      .then(() => audioEngine.prefetchClipIds(ids))
      .catch(() => {});
  }, [characterId, lang]);
  const [eraseFlash, setEraseFlash] = useState(false);
  const [teacherCheer, setTeacherCheer] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);

  // Canvas & geometry refs
  const stageRef = useRef<HTMLDivElement | null>(null);
  const guideCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const metricsRef = useRef({ cssW: 320, cssH: 320, scale: 3.2, offsetX: 0, offsetY: 0, dpr: 1 });

  // Active stroke drawing refs (zero re-renders per pointermove!)
  const activePointerIdRef = useRef<number | null>(null);
  const activeStrokePtsRef = useRef<Pt[]>([]);
  const lastPointRef = useRef<Pt | null>(null);
  const userStrokesRef = useRef<Pt[][]>([]);
  const slateProgressRef = useRef<SlateProgress>(slateProgress);
  const evalTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const demoRafRef = useRef<number | null>(null);
  const demoStateRef = useRef<{ strokeOnly: number | null; startedAt: number }>({
    strokeOnly: null,
    startedAt: 0,
  });
  const reportedResultRef = useRef(false);

  useEffect(() => {
    userStrokesRef.current = userStrokes;
  }, [userStrokes]);

  useEffect(() => {
    slateProgressRef.current = slateProgress;
  }, [slateProgress]);

  const isComplete = finishStatus !== "none";
  const progressCount = Math.min(userStrokes.length, glyph.strokes.length);

  const cancelEvalTimer = useCallback(() => {
    if (evalTimerRef.current !== null) {
      clearTimeout(evalTimerRef.current);
      evalTimerRef.current = null;
    }
  }, []);

  const stopDemo = useCallback((syncState = true) => {
    if (demoRafRef.current !== null) {
      cancelAnimationFrame(demoRafRef.current);
      demoRafRef.current = null;
    }
    if (syncState) {
      setDemoRunning(false);
    }
  }, []);

  const toGlyphPt = useCallback((clientX: number, clientY: number): Pt | null => {
    const canvas = inkCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const { scale, offsetX, offsetY } = metricsRef.current;
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }, []);

  const drawGuide = useCallback(
    (demoCursor?: { strokeIdx: number; segIdx: number } | null) => {
      const canvas = guideCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const { cssW, cssH, scale, offsetX, offsetY, dpr } = metricsRef.current;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      // Subtle green-board chalk ruled lines (4-line notebook feel)
      ctx.translate(offsetX, offsetY);
      ctx.strokeStyle = "rgba(248, 244, 227, 0.16)";
      ctx.lineWidth = 1;
      [16, 50, 84].forEach((yVal, i) => {
        ctx.beginPath();
        if (i === 1) ctx.setLineDash([6, 6]);
        else ctx.setLineDash([]);
        ctx.moveTo(6 * scale, yVal * scale);
        ctx.lineTo(94 * scale, yVal * scale);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // 3-stage guide opacity: Stage 1 = 45%, Stage 2 = 15%, Stage 3 = 0% (memory free-write)
      // Highlight ONLY missing[] strokes strongly when evaluator flags a missed line (e.g. shirorekha).
      const stageOpacity = GUIDE_OPACITY_BY_STAGE[slateProgress.stage];
      glyph.strokes.forEach((stroke, sIdx) => {
        if (stroke.length < 2) return;
        const isMissing = missingStrokes.includes(sIdx) && !isComplete;
        if (stageOpacity === 0 && !isMissing && !demoCursor) return;

        // Soft chalk guide track
        ctx.beginPath();
        ctx.moveTo(stroke[0].x * scale, stroke[0].y * scale);
        for (let i = 1; i < stroke.length; i++) {
          ctx.lineTo(stroke[i].x * scale, stroke[i].y * scale);
        }
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = isMissing
          ? "rgba(251, 191, 36, 0.34)"
          : `rgba(248, 244, 227, ${(stageOpacity * 0.36).toFixed(3)})`;
        ctx.lineWidth = Math.max(4, (isMissing ? 3.0 : 2.4) * scale);
        ctx.stroke();

        // Crisp dotted chalk centerline scaled by stage opacity (or bright amber when missing)
        ctx.beginPath();
        ctx.moveTo(stroke[0].x * scale, stroke[0].y * scale);
        for (let i = 1; i < stroke.length; i++) {
          ctx.lineTo(stroke[i].x * scale, stroke[i].y * scale);
        }
        ctx.setLineDash([3.5 * scale * 0.55, 3.8 * scale * 0.55]);
        ctx.strokeStyle = isMissing
          ? "rgba(255, 226, 122, 0.96)"
          : `rgba(255, 226, 122, ${stageOpacity.toFixed(3)})`;
        ctx.lineWidth = Math.max(2, (isMissing ? 1.45 : 1.05) * scale);
        ctx.stroke();
        ctx.setLineDash([]);

        // Start dot shown on Stage 1 (first stroke) or on missing stroke(s)
        const showStartCue =
          (isMissing || (slateProgress.stage === 1 && sIdx === 0 && userStrokes.length === 0)) &&
          !isComplete;
        if (showStartCue) {
          const start = stroke[0];
          const r = Math.max(10, 4.1 * scale);
          ctx.beginPath();
          ctx.arc(start.x * scale, start.y * scale, r * 1.48, 0, Math.PI * 2);
          ctx.fillStyle = isMissing ? "rgba(251, 191, 36, 0.32)" : "rgba(52, 211, 153, 0.28)";
          ctx.fill();

          ctx.beginPath();
          ctx.arc(start.x * scale, start.y * scale, r, 0, Math.PI * 2);
          ctx.fillStyle = isMissing ? "#fbbf24" : "#34d399";
          ctx.strokeStyle = "#f8f4e3";
          ctx.lineWidth = 2;
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#052e16";
          ctx.font = `900 ${Math.round(r * 1.15)}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(sIdx + 1), start.x * scale, start.y * scale + 0.5);

          const midIdx = Math.min(stroke.length - 1, Math.max(1, Math.floor(stroke.length * 0.35)));
          const pA = stroke[midIdx - 1];
          const pB = stroke[midIdx];
          const ang = Math.atan2(pB.y - pA.y, pB.x - pA.x);
          const arrowR = Math.max(5, 2.2 * scale);
          ctx.save();
          ctx.translate(pB.x * scale, pB.y * scale);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(arrowR, 0);
          ctx.lineTo(-arrowR * 0.8, -arrowR * 0.7);
          ctx.lineTo(-arrowR * 0.8, arrowR * 0.7);
          ctx.closePath();
          ctx.fillStyle = "#ffe27a";
          ctx.fill();
          ctx.restore();
        }
      });

      // Animated pointer demo overlay
      if (demoCursor) {
        const dStroke = glyph.strokes[demoCursor.strokeIdx];
        if (dStroke && dStroke.length > 0) {
          const endIdx = Math.min(demoCursor.segIdx, dStroke.length - 1);
          if (endIdx >= 1) {
            ctx.beginPath();
            ctx.moveTo(dStroke[0].x * scale, dStroke[0].y * scale);
            for (let i = 1; i <= endIdx; i++) {
              ctx.lineTo(dStroke[i].x * scale, dStroke[i].y * scale);
            }
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.strokeStyle = "rgba(56, 189, 248, 0.82)";
            ctx.lineWidth = Math.max(5, 2.6 * scale);
            ctx.stroke();
          }

          const head = dStroke[endIdx];
          const hr = Math.max(10, 4.3 * scale);
          ctx.beginPath();
          ctx.arc(head.x * scale, head.y * scale, hr * 1.6, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(56, 189, 248, 0.25)";
          ctx.fill();

          ctx.beginPath();
          ctx.arc(head.x * scale, head.y * scale, hr, 0, Math.PI * 2);
          ctx.fillStyle = "#38bdf8";
          ctx.strokeStyle = "#f8fafc";
          ctx.lineWidth = 2.5;
          ctx.fill();
          ctx.stroke();
        }
      }

      ctx.restore();
    },
    [glyph, slateProgress.stage, missingStrokes, userStrokes.length, isComplete]
  );

  const drawInk = useCallback(() => {
    const canvas = inkCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { cssW, cssH, scale, offsetX, offsetY, dpr } = metricsRef.current;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.translate(offsetX, offsetY);

    const drawStrokePath = (pts: Pt[], color: string, widthPx: number, dashed = false) => {
      if (pts.length === 0) return;
      ctx.beginPath();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = color;
      ctx.lineWidth = widthPx;
      ctx.setLineDash(dashed ? [5, 6] : []);
      if (pts.length === 1) {
        ctx.arc(pts[0].x * scale, pts[0].y * scale, widthPx * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      } else {
        ctx.moveTo(pts[0].x * scale, pts[0].y * scale);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x * scale, pts[i].y * scale);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);
    };

    const mainWidth = Math.max(7, 3.2 * scale);

    // All user strokes kept untouched until end-of-letter evaluation (no mid-stroke erasing!)
    const strokeColor = finishStatus === "mastered" ? "#FFE27A" : "#F8F4E3";
    userStrokesRef.current.forEach((stroke) => {
      drawStrokePath(stroke, strokeColor, mainWidth);
    });

    // Active stroke in warm chalk white + subtle chalk dust dots
    if (activeStrokePtsRef.current.length > 0) {
      drawStrokePath(activeStrokePtsRef.current, "#F8F4E3", mainWidth);
      ctx.fillStyle = "rgba(248, 244, 227, 0.35)";
      const pts = activeStrokePtsRef.current;
      for (let i = 0; i < pts.length; i += 3) {
        const pt = pts[i];
        const jx = ((i * 17) % 7) - 3;
        const jy = ((i * 29) % 7) - 3;
        ctx.fillRect(pt.x * scale + jx, pt.y * scale + jy, 2, 2);
      }
    }

    ctx.restore();
  }, [finishStatus]);

  const startDemo = useCallback(
    (strokeOnly: number | null = null) => {
      stopDemo();
      if (reducedMotion) {
        drawGuide(null);
        return;
      }
      demoStateRef.current = { strokeOnly, startedAt: performance.now() };
      setDemoRunning(true);

      const strokeIndices =
        strokeOnly !== null
          ? [strokeOnly]
          : glyph.strokes.map((_, idx) => idx);

      const perPointMs = 26;
      const pauseMs = 340;
      const timeline = strokeIndices.map((sIdx) => {
        const len = Math.max(1, glyph.strokes[sIdx]?.length ?? 1);
        return { sIdx, len, duration: len * perPointMs + pauseMs };
      });
      const totalDuration = timeline.reduce((sum, item) => sum + item.duration, 0);

      const tick = (now: number) => {
        const elapsed = now - demoStateRef.current.startedAt;
        if (elapsed >= totalDuration) {
          drawGuide(null);
          demoRafRef.current = null;
          setDemoRunning(false);
          return;
        }
        let cursor = elapsed;
        for (const item of timeline) {
          if (cursor < item.duration) {
            const segIdx = Math.min(item.len - 1, Math.floor(cursor / perPointMs));
            drawGuide({ strokeIdx: item.sIdx, segIdx });
            break;
          }
          cursor -= item.duration;
        }
        demoRafRef.current = requestAnimationFrame(tick);
      };

      demoRafRef.current = requestAnimationFrame(tick);
    },
    [glyph, reducedMotion, stopDemo, drawGuide]
  );

  const resetCanvasRefs = useCallback(() => {
    cancelEvalTimer();
    activePointerIdRef.current = null;
    activeStrokePtsRef.current = [];
    userStrokesRef.current = [];
    lastPointRef.current = null;
    reportedResultRef.current = false;
  }, [cancelEvalTimer]);

  const selectGlyph = useCallback(
    (nextId: string) => {
      const next = GLYPHS.find((g) => g.id === nextId);
      if (!next) return;
      stopDemo(true);
      resetCanvasRefs();
      const loaded = loadSlateProgress(next.id);
      setGlyphId(next.id);
      setSlateProgress(loaded);
      slateProgressRef.current = loaded;
      setUserStrokes([]);
      setMissingStrokes([]);
      setFinishStatus("none");
      setEraseFlash(false);
      setTeacherCheer(false);
      setSpeechText(
        loaded.stage === 3
          ? isHi
            ? `अब बिना लाइन के '${next.label}' लिखकर दिखाओ!`
            : `Now write '${next.label}' from memory!`
          : isHi
            ? `स्लेट पर '${next.label}' बनाओ!`
            : `Draw '${next.label}' on the slate!`
      );
      playSlateVoice("start");
    },
    [isHi, resetCanvasRefs, stopDemo, playSlateVoice]
  );

  // Auto-play animated stroke-order demo ONLY on Stage 1 when opening or switching glyphs
  const demoRef = useRef(startDemo);
  useEffect(() => {
    demoRef.current = startDemo;
  });
  useEffect(() => {
    if (!open || reducedMotion || slateProgressRef.current.stage !== 1) return;
    const t = setTimeout(() => {
      demoRef.current(null);
    }, 180);
    return () => {
      clearTimeout(t);
      stopDemo(false);
    };
  }, [open, glyph.id, reducedMotion, stopDemo]);

  // Escape closes modal safely
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  // ResizeObserver keeps dual canvases crisp with DPR capped at 1.5
  useEffect(() => {
    if (!open) return;
    const stage = stageRef.current;
    const guide = guideCanvasRef.current;
    const ink = inkCanvasRef.current;
    if (!stage || !guide || !ink) return;

    const resize = () => {
      const rect = stage.getBoundingClientRect();
      const cssW = Math.max(160, Math.floor(rect.width));
      const cssH = Math.max(160, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

      [guide, ink].forEach((canvas) => {
        canvas.width = Math.max(1, Math.round(cssW * dpr));
        canvas.height = Math.max(1, Math.round(cssH * dpr));
        canvas.style.width = `${cssW}px`;
        canvas.style.height = `${cssH}px`;
      });

      const pad = Math.min(cssW, cssH) * 0.04;
      const box = Math.max(100, Math.min(cssW, cssH) - pad * 2);
      metricsRef.current = {
        cssW,
        cssH,
        scale: box / 100,
        offsetX: (cssW - box) / 2,
        offsetY: (cssH - box) / 2,
        dpr,
      };

      drawGuide(null);
      drawInk();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [open, drawGuide, drawInk]);

  // Redraw guide & ink whenever strokes or glyph change
  useEffect(() => {
    if (!open) return;
    drawGuide(null);
    drawInk();
  }, [open, drawGuide, drawInk]);

  useEffect(() => {
    return () => {
      stopDemo(false);
      cancelEvalTimer();
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, [stopDemo, cancelEvalTimer]);

  const applyEvaluationResult = useCallback(
    (strokesToEval: Pt[][]) => {
      if (strokesToEval.length === 0) return;
      const currentProgress = slateProgressRef.current;
      const res: SlateEvalResult = evaluateGlyphAttempt(strokesToEval, glyph.strokes, {
        band: ageBand,
        stage: currentProgress.stage,
        isHindi: glyph.category === "hi",
        lastScore: currentProgress.last,
      });

      const nextProg = nextSlateProgress(currentProgress, res, ageBand, getTodayKey());
      saveSlateProgress(glyph.id, nextProg);
      slateProgressRef.current = nextProg;
      setSlateProgress(nextProg);
      setMissingStrokes(res.missing);
      setSpeechText(getSlateFeedbackText(res.state, glyph.label, isHi, res.schoolOrder));

      if (res.passed) {
        playSlateVoice("good");
        setTeacherCheer(true);
        setTimeout(() => setTeacherCheer(false), 550);
        setFinishStatus("mastered");
        if (!reportedResultRef.current) {
          reportedResultRef.current = true;
          if (isSlateMastered(nextProg) || res.state === "passed_clean" || res.state === "passed_freehand" || res.state === "passed_approx") {
            onMastered?.(glyph.id);
          }
        }
      } else {
        playSlateVoice("retry");
        setEraseFlash(true);
        if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
        flashTimerRef.current = setTimeout(() => setEraseFlash(false), 360);

        // Gently show ONLY the missing stroke if 1 stroke is missing, or step down on 3 fails
        if (res.issue === "too_messy_scribble") {
          setFinishStatus("retry");
          if (!reportedResultRef.current) {
            reportedResultRef.current = true;
            onNeedsRetry?.(glyph.id);
          }
        } else if (nextProg.stage < currentProgress.stage) {
          setSpeechText(
            isHi
              ? `कोई बात नहीं! चलो फिर से हल्की मदद के साथ '${glyph.label}' बनाते हैं।`
              : `No worries! Let's practice '${glyph.label}' with a light guide.`
          );
          if (!reportedResultRef.current) {
            reportedResultRef.current = true;
            onNeedsRetry?.(glyph.id);
          }
        } else if (res.missing.length === 1 && !reducedMotion) {
          startDemo(res.missing[0]);
        }
      }
    },
    [ageBand, glyph, isHi, onMastered, onNeedsRetry, playSlateVoice, reducedMotion, startDemo]
  );

  const scheduleEvaluation = useCallback(
    (strokesNow: Pt[][]) => {
      cancelEvalTimer();
      const baseMs = ageBand === "3-4" ? 1100 : 850;
      const waitMs =
        glyph.strokes.length > 1 && strokesNow.length < glyph.strokes.length
          ? Math.max(baseMs, 2200)
          : baseMs;
      evalTimerRef.current = setTimeout(() => {
        evalTimerRef.current = null;
        applyEvaluationResult(userStrokesRef.current);
      }, waitMs);
    },
    [ageBand, applyEvaluationResult, cancelEvalTimer, glyph.strokes.length]
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (isComplete) return;
    // Accept ONE active pointerId only — ignore palm/multi-touch!
    if (activePointerIdRef.current !== null) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    // Any new touch immediately cancels pending end-of-letter evaluation & demo
    cancelEvalTimer();
    stopDemo();
    const pt = toGlyphPt(event.clientX, event.clientY);
    if (!pt) return;

    event.currentTarget.setPointerCapture?.(event.pointerId);
    activePointerIdRef.current = event.pointerId;
    activeStrokePtsRef.current = [pt];
    lastPointRef.current = pt;

    drawInk();
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== event.pointerId) return;
    if (isComplete) return;

    const pt = toGlyphPt(event.clientX, event.clientY);
    if (!pt) return;

    const prev = lastPointRef.current;
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 0.75) return;

    lastPointRef.current = pt;
    activeStrokePtsRef.current.push(pt);
    drawInk();
  };

  const handlePointerUpOrCancel = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== event.pointerId) return;
    activePointerIdRef.current = null;
    lastPointRef.current = null;

    const currentPts = activeStrokePtsRef.current;
    activeStrokePtsRef.current = [];
    if (currentPts.length === 0) {
      drawInk();
      return;
    }

    // Keep ALL strokes — NO mid-stroke erasing! Evaluate after calm pause post pen-up.
    const nextStrokes = [...userStrokesRef.current, currentPts];
    userStrokesRef.current = nextStrokes;
    setUserStrokes(nextStrokes);
    drawInk();
    scheduleEvaluation(nextStrokes);
  };

  const handleUndo = () => {
    cancelEvalTimer();
    stopDemo();
    if (activeStrokePtsRef.current.length > 0) {
      activeStrokePtsRef.current = [];
      drawInk();
      return;
    }
    if (userStrokesRef.current.length > 0) {
      const next = userStrokesRef.current.slice(0, -1);
      userStrokesRef.current = next;
      setUserStrokes(next);
      setMissingStrokes([]);
      setFinishStatus("none");
      reportedResultRef.current = false;
      setSpeechText(
        isHi ? `चलो '${glyph.label}' बनाओ!` : `Let's draw '${glyph.label}'!`
      );
      if (next.length > 0) scheduleEvaluation(next);
      drawInk();
    }
  };

  const handleClear = () => {
    cancelEvalTimer();
    stopDemo();
    activeStrokePtsRef.current = [];
    userStrokesRef.current = [];
    setUserStrokes([]);
    setMissingStrokes([]);
    setFinishStatus("none");
    reportedResultRef.current = false;
    setSpeechText(
      isHi ? `चलो '${glyph.label}' बनाओ!` : `Let's draw '${glyph.label}'!`
    );
    drawInk();
  };

  const handleNextGlyph = () => {
    const nextIdx = (glyphIndex + 1) % GLYPHS.length;
    selectGlyph(GLYPHS[nextIdx].id);
  };

  if (!open) return null;

  const displayTeacherName = teacherName ?? (isHi ? "टीचर जी" : "Teacher");

  return (
    <div
      className="flex h-[100dvh] w-full flex-col text-amber-50 select-none overflow-hidden"
      style={{
        height: "100dvh",
        width: "100%",
        background: "linear-gradient(180deg, #5c3a1e 0%, #3e2512 100%)",
        paddingTop: "max(8px, env(safe-area-inset-top, 0px))",
        paddingBottom: "max(8px, env(safe-area-inset-bottom, 0px))",
        paddingLeft: "max(8px, env(safe-area-inset-left, 0px))",
        paddingRight: "max(8px, env(safe-area-inset-right, 0px))",
      }}
      role="main"
      aria-labelledby="ws-title"
    >
      <style>{`
        @keyframes wsTeacherBob {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
        }
        @keyframes wsTeacherCheer {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.08); }
        }
        .ws-teacher-bob { animation: wsTeacherBob 3.2s ease-in-out infinite; }
        .ws-teacher-cheer { animation: wsTeacherCheer 420ms ease-out; }
        @media (prefers-reduced-motion: reduce) {
          .ws-teacher-bob, .ws-teacher-cheer { animation: none !important; }
        }
      `}</style>

      {/* Top wooden header: title + category tabs + glyph picker + close */}
      <div
        className="flex shrink-0 flex-col gap-2 border-b-2 border-[#a9713f]/60 px-2.5 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-4"
        style={{ background: "linear-gradient(180deg, #6d4423 0%, #523218 100%)" }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="ws-title" className="text-base font-black text-amber-200 sm:text-lg">
            {isHi ? `स्लेट पर '${glyph.label}' लिखो` : `Trace '${glyph.label}'`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isHi ? "बंद करें" : "Close"}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 sm:hidden"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M6 6L18 18M18 6L6 18"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        {/* Category Tabs (0–9 · A–Z · अ–स) + Scrollable Glyph Picker Pills */}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
            {CATEGORY_TABS.map((tab) => {
              const isCatActive = tab.id === activeCategory;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    const firstInCat = GLYPHS.find((g) => g.category === tab.id);
                    if (firstInCat) selectGlyph(firstInCat.id);
                  }}
                  className="rounded-lg border px-2.5 py-1 text-xs font-black transition-colors cursor-pointer"
                  style={{
                    borderColor: isCatActive ? "#34d399" : "rgba(255,255,255,0.12)",
                    backgroundColor: isCatActive ? "rgba(16,185,129,0.22)" : "rgba(30,41,59,0.65)",
                    color: isCatActive ? "#a7f3d0" : "#cbd5e1",
                  }}
                >
                  {isHi ? tab.labelHi : tab.labelEn}
                </button>
              );
            })}
          </div>
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label={isHi ? "अक्षर चुनें" : "Choose letter or number"}
          >
            {visibleGlyphs.map((g) => {
              const active = g.id === glyph.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => selectGlyph(g.id)}
                  className="flex h-10 min-w-[40px] shrink-0 items-center justify-center rounded-xl border px-2 text-base font-black transition-colors cursor-pointer"
                  style={{
                    borderColor: active ? "#fbbf24" : "rgba(255,255,255,0.14)",
                    backgroundColor: active
                      ? "rgba(251,191,36,0.22)"
                      : "rgba(30,41,59,0.7)",
                    color: active ? "#fef08a" : "#e2e8f0",
                  }}
                >
                  {g.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={isHi ? "बंद करें" : "Close"}
          className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 sm:flex"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M6 6L18 18M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>

      {/* Main layout: Full-width Slate + Bottom Selected Teacher Companion */}
      <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col gap-2 p-2 sm:gap-3 sm:p-3">
        {/* Warm Wooden-Framed Green Chalkboard Dual-Canvas Slate */}
        <div
          className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-3xl transition-colors"
          style={{
            border: `8px solid ${
              eraseFlash
                ? "#f59e0b"
                : finishStatus === "mastered"
                  ? "#fbbf24"
                  : "#A9713F"
            }`,
            background:
              "radial-gradient(circle at 50% 35%, #235943 0%, #1F4D3A 62%, #163a2b 100%)",
            boxShadow: eraseFlash
              ? "inset 0 0 36px rgba(251,191,36,0.32), 0 8px 24px rgba(0,0,0,0.45)"
              : "inset 0 0 28px rgba(0,0,0,0.42), 0 8px 24px rgba(0,0,0,0.45)",
          }}
        >
          {/* Stroke progress dots (same exact visual pill) */}
          <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-full bg-slate-950/65 px-2.5 py-1.5">
            {glyph.strokes.map((_, idx) => {
              const done = idx < progressCount;
              const current = idx === progressCount && !isComplete;
              return (
                <span
                  key={idx}
                  className="h-2.5 w-2.5 rounded-full transition-colors"
                  style={{
                    backgroundColor: done
                      ? "#34d399"
                      : current
                        ? "#fbbf24"
                        : "rgba(148,163,184,0.35)",
                  }}
                />
              );
            })}
            <span className="ml-1 text-[11px] font-bold text-slate-300">
              {progressCount}/{glyph.strokes.length}
            </span>
          </div>

          <div ref={stageRef} className="relative h-full w-full flex-1">
            {/* Guide Canvas (background: lines, glyph template, arrows, animated demo) */}
            <canvas
              ref={guideCanvasRef}
              className="pointer-events-none absolute inset-0 block"
              aria-hidden="true"
            />
            {/* Ink Canvas (foreground: child's strokes, single pointerId only) */}
            <canvas
              ref={inkCanvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUpOrCancel}
              onPointerCancel={handlePointerUpOrCancel}
              className="absolute inset-0 block cursor-crosshair"
              style={{ touchAction: "none" }}
              aria-label={
                isHi
                  ? `${glyph.label} लिखने की स्लेट`
                  : `Tracing slate for ${glyph.label}`
              }
            />
          </div>

          {/* Completion overlay banner */}
          {isComplete && (
            <div className="absolute inset-x-2 bottom-2 z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/35 bg-slate-950/90 px-3 py-2.5 backdrop-blur-sm">
              <span className="text-sm font-black text-emerald-200 sm:text-base">
                {finishStatus === "retry"
                  ? isHi
                    ? "शाबाश! इसे एक बार और पक्का करेंगे!"
                    : "Great! We'll review this one once more!"
                  : isHi
                    ? "शाबाश! बहुत सुंदर लिखा!"
                    : "Awesome! Beautifully traced!"}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClear}
                  className="min-h-[44px] rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-extrabold text-slate-100 hover:bg-white/15 sm:text-sm"
                >
                  {isHi ? "फिर से लिखो" : "Again"}
                </button>
                <button
                  type="button"
                  onClick={handleNextGlyph}
                  className="min-h-[44px] rounded-xl bg-emerald-400 px-3.5 text-xs font-black text-slate-950 hover:bg-emerald-300 sm:text-sm"
                >
                  {isHi ? "अगला अक्षर →" : "Next →"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Selected Teacher Dock (warm wooden chalk ledge!) */}
        <div
          className="flex shrink-0 items-center gap-3 rounded-2xl border-2 border-[#a9713f]/70 px-3 py-2 shadow-md"
          style={{ background: "linear-gradient(180deg, #5d391c 0%, #462a14 100%)" }}
          aria-live="polite"
        >
          <div
            className={`relative flex shrink-0 items-center justify-center rounded-full border-2 border-amber-300/60 bg-slate-800 p-0.5 shadow-lg ${
              teacherCheer && !reducedMotion
                ? "ws-teacher-cheer"
                : !reducedMotion
                  ? "ws-teacher-bob"
                  : ""
            }`}
            style={{ width: 52, height: 52 }}
          >
            {teacherImageSrc && !avatarFailed ? (
              // eslint-disable-next-line @next/next/img-element
              <img
                src={teacherImageSrc}
                alt={displayTeacherName}
                onError={() => setAvatarFailed(true)}
                className="h-full w-full rounded-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full [&>svg]:h-11 [&>svg]:w-11">
                <TeacherAvatar id={characterId} />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-black text-amber-300 leading-none">
              {displayTeacherName}
              <span className="ml-2 text-[10px] font-bold text-slate-400">
                {isHi ? `उम्र ${ageBand}` : `Age ${ageBand}`}
              </span>
            </div>
            <div className="mt-1 rounded-xl border border-amber-300/25 bg-amber-400/10 px-2.5 py-1 text-xs font-extrabold leading-snug text-amber-100">
              {speechText}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom wooden chalk-ledge controls: Undo, Clear, Demo */}
      <div
        className="flex shrink-0 items-center justify-center gap-2 border-t-2 border-[#a9713f]/70 px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-2.5"
        style={{ background: "linear-gradient(180deg, #684122 0%, #4a2c15 100%)" }}
      >
        <button
          type="button"
          onClick={handleUndo}
          className="flex min-h-[50px] flex-1 max-w-[160px] items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 px-3 text-sm font-extrabold text-slate-100 hover:bg-white/15"
        >
          <span aria-hidden="true">↶</span>
          <span>{isHi ? "पिछला हटाओ" : "Undo"}</span>
        </button>

        <button
          type="button"
          onClick={handleClear}
          className="flex min-h-[50px] flex-1 max-w-[160px] items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 px-3 text-sm font-extrabold text-slate-100 hover:bg-white/15"
        >
          <span aria-hidden="true">↺</span>
          <span>{isHi ? "साफ़ करो" : "Clear"}</span>
        </button>

        <button
          type="button"
          onClick={() => startDemo(null)}
          className="flex min-h-[50px] flex-1 max-w-[160px] items-center justify-center gap-1.5 rounded-2xl bg-sky-400 px-3 text-sm font-black text-slate-950 hover:bg-sky-300 cursor-pointer"
        >
          <span aria-hidden="true">▶</span>
          <span>{isHi ? "कैसे लिखें" : "Demo"}</span>
        </button>
      </div>
    </div>
  );
}

export default WritingSlateModal;
