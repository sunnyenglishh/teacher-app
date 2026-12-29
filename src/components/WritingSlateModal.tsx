"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TeacherAvatar } from "@/components/StartScreen";
import type { CharacterId } from "@/store/gameStore";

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

interface Pt {
  x: number;
  y: number;
}

interface GlyphDef {
  id: string;
  label: string;
  strokes: Pt[][];
}

const BAND_CONFIG: Record<SlateAgeBand, { tolerance: number; coverage: number }> = {
  "3-4": { tolerance: 20, coverage: 0.55 },
  "5-6": { tolerance: 16, coverage: 0.65 },
  "7-8": { tolerance: 13, coverage: 0.75 },
  "9-10": { tolerance: 13, coverage: 0.75 },
};

const OFF_PATH_ERASE_DISTANCE = 15; // continuous units in 100×100 coordinate space
const RESAMPLE_STEP = 2.5;
const MAX_TRIES_BEFORE_RETRY = 3; // > 3 tries => onNeedsRetry

function resamplePolyline(points: Pt[], step = RESAMPLE_STEP): Pt[] {
  if (points.length <= 1) return [...points];
  const out: Pt[] = [points[0]];
  let carry = 0;

  for (let i = 1; i < points.length; i++) {
    let prev = points[i - 1];
    const curr = points[i];
    let segLen = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    if (segLen < 1e-4) continue;

    while (carry + segLen >= step) {
      const remain = step - carry;
      const t = remain / segLen;
      const nx = prev.x + (curr.x - prev.x) * t;
      const ny = prev.y + (curr.y - prev.y) * t;
      const sample = { x: nx, y: ny };
      out.push(sample);
      prev = sample;
      segLen = Math.hypot(curr.x - prev.x, curr.y - prev.y);
      carry = 0;
    }
    carry += segLen;
  }

  const last = points[points.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(last.x - tail.x, last.y - tail.y) > 0.25) {
    out.push(last);
  }
  return out;
}

function makeGlyph(id: string, rawStrokes: Pt[][]): GlyphDef {
  return {
    id,
    label: id,
    strokes: rawStrokes.map((stroke) => resamplePolyline(stroke, RESAMPLE_STEP)),
  };
}

// Ordered MVP glyphs in 100×100 coordinate space: 1, 2, 3, A, B, C, अ, आ
const GLYPHS: GlyphDef[] = [
  makeGlyph("1", [
    [
      { x: 35, y: 30 },
      { x: 50, y: 16 },
    ],
    [
      { x: 50, y: 16 },
      { x: 50, y: 84 },
    ],
    [
      { x: 33, y: 84 },
      { x: 67, y: 84 },
    ],
  ]),
  makeGlyph("2", [
    [
      { x: 28, y: 34 },
      { x: 34, y: 21 },
      { x: 50, y: 16 },
      { x: 66, y: 21 },
      { x: 72, y: 34 },
      { x: 66, y: 48 },
      { x: 48, y: 64 },
      { x: 27, y: 82 },
    ],
    [
      { x: 27, y: 82 },
      { x: 74, y: 82 },
    ],
  ]),
  makeGlyph("3", [
    [
      { x: 30, y: 27 },
      { x: 43, y: 16 },
      { x: 61, y: 17 },
      { x: 71, y: 30 },
      { x: 63, y: 44 },
      { x: 43, y: 48 },
    ],
    [
      { x: 43, y: 48 },
      { x: 64, y: 51 },
      { x: 75, y: 66 },
      { x: 65, y: 81 },
      { x: 45, y: 84 },
      { x: 28, y: 74 },
    ],
  ]),
  makeGlyph("A", [
    [
      { x: 50, y: 16 },
      { x: 22, y: 84 },
    ],
    [
      { x: 50, y: 16 },
      { x: 78, y: 84 },
    ],
    [
      { x: 33, y: 58 },
      { x: 67, y: 58 },
    ],
  ]),
  makeGlyph("B", [
    [
      { x: 30, y: 16 },
      { x: 30, y: 84 },
    ],
    [
      { x: 30, y: 16 },
      { x: 56, y: 16 },
      { x: 68, y: 24 },
      { x: 69, y: 34 },
      { x: 61, y: 45 },
      { x: 50, y: 48 },
      { x: 30, y: 48 },
    ],
    [
      { x: 30, y: 48 },
      { x: 58, y: 48 },
      { x: 72, y: 56 },
      { x: 74, y: 68 },
      { x: 66, y: 80 },
      { x: 54, y: 84 },
      { x: 30, y: 84 },
    ],
  ]),
  makeGlyph("C", [
    [
      { x: 74, y: 28 },
      { x: 60, y: 18 },
      { x: 42, y: 19 },
      { x: 29, y: 32 },
      { x: 25, y: 50 },
      { x: 29, y: 68 },
      { x: 42, y: 81 },
      { x: 60, y: 82 },
      { x: 74, y: 72 },
    ],
  ]),
  makeGlyph("अ", [
    // Upper left curl
    [
      { x: 22, y: 32 },
      { x: 32, y: 23 },
      { x: 44, y: 26 },
      { x: 47, y: 38 },
      { x: 41, y: 48 },
      { x: 32, y: 50 },
    ],
    // Lower left curl
    [
      { x: 32, y: 50 },
      { x: 45, y: 52 },
      { x: 50, y: 64 },
      { x: 45, y: 77 },
      { x: 31, y: 81 },
      { x: 19, y: 72 },
      { x: 16, y: 59 },
    ],
    // Horizontal connector bar
    [
      { x: 47, y: 52 },
      { x: 68, y: 52 },
    ],
    // Vertical standing bar (खड़ी पाई)
    [
      { x: 68, y: 25 },
      { x: 68, y: 82 },
    ],
    // Top bar (शिरोरेखा)
    [
      { x: 54, y: 25 },
      { x: 82, y: 25 },
    ],
  ]),
  makeGlyph("आ", [
    // Upper left curl
    [
      { x: 16, y: 32 },
      { x: 25, y: 23 },
      { x: 37, y: 26 },
      { x: 40, y: 38 },
      { x: 34, y: 48 },
      { x: 26, y: 50 },
    ],
    // Lower left curl
    [
      { x: 26, y: 50 },
      { x: 39, y: 52 },
      { x: 44, y: 64 },
      { x: 39, y: 77 },
      { x: 25, y: 81 },
      { x: 14, y: 72 },
      { x: 12, y: 59 },
    ],
    // Horizontal connector bar
    [
      { x: 41, y: 52 },
      { x: 59, y: 52 },
    ],
    // First vertical bar
    [
      { x: 59, y: 25 },
      { x: 59, y: 82 },
    ],
    // Second vertical bar (आ की मात्रा)
    [
      { x: 77, y: 25 },
      { x: 77, y: 82 },
    ],
    // Top bar (शिरोरेखा)
    [
      { x: 46, y: 25 },
      { x: 88, y: 25 },
    ],
  ]),
];

function distanceToPolyline(pt: Pt, polyline: Pt[]): { dist: number; index: number } {
  let bestDist = Infinity;
  let bestIdx = 0;
  for (let i = 0; i < polyline.length; i++) {
    const d = Math.hypot(pt.x - polyline[i].x, pt.y - polyline[i].y);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return { dist: bestDist, index: bestIdx };
}

function computeCoverage(userPoints: Pt[], targetPolyline: Pt[], tolerance: number): number {
  if (targetPolyline.length === 0 || userPoints.length === 0) return 0;
  let covered = 0;
  for (let i = 0; i < targetPolyline.length; i++) {
    const tp = targetPolyline[i];
    let hit = false;
    for (let j = 0; j < userPoints.length; j++) {
      if (Math.hypot(userPoints[j].x - tp.x, userPoints[j].y - tp.y) <= tolerance) {
        hit = true;
        break;
      }
    }
    if (hit) covered++;
  }
  return covered / targetPolyline.length;
}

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
  const bandCfg = BAND_CONFIG[ageBand];

  const [glyphId, setGlyphId] = useState<string>(() => {
    if (initialGlyphId && GLYPHS.some((g) => g.id === initialGlyphId)) {
      return initialGlyphId;
    }
    return "A";
  });
  const [avatarFailed, setAvatarFailed] = useState(false);

  const glyphIndex = useMemo(
    () => Math.max(0, GLYPHS.findIndex((g) => g.id === glyphId)),
    [glyphId]
  );
  const glyph = GLYPHS[glyphIndex];

  const [completedStrokes, setCompletedStrokes] = useState<Pt[][][]>([]);
  const [missCount, setMissCount] = useState(0);
  const [finishStatus, setFinishStatus] = useState<"none" | "mastered" | "retry">("none");
  const [speechText, setSpeechText] = useState<string>(() => {
    const startGlyph =
      GLYPHS.find((g) => g.id === initialGlyphId) ??
      GLYPHS.find((g) => g.id === "A") ??
      GLYPHS[0];
    return isHi
      ? `चलो '${startGlyph.label}' बनाओ!`
      : `Let's draw '${startGlyph.label}'!`;
  });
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
  const savedPartialStrokesRef = useRef<Pt[][]>([]);
  const lastSafeIdxRef = useRef<number>(-1);
  const offPathDistRef = useRef<number>(0);
  const lastPointRef = useRef<Pt | null>(null);
  const erasedTailPreviewRef = useRef<Pt[] | null>(null);
  const erasedTailTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const demoRafRef = useRef<number | null>(null);
  const demoStateRef = useRef<{ strokeOnly: number | null; startedAt: number }>({
    strokeOnly: null,
    startedAt: 0,
  });
  const reportedResultRef = useRef(false);

  const activeStrokeIdx = completedStrokes.length;
  const isComplete = finishStatus !== "none";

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

      // Subtle slate ruled lines
      ctx.translate(offsetX, offsetY);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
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

      // Draw each glyph stroke guide
      glyph.strokes.forEach((stroke, sIdx) => {
        if (stroke.length < 2) return;
        const done = sIdx < activeStrokeIdx;
        const current = sIdx === activeStrokeIdx && !isComplete;

        // Soft tolerance halo for active stroke
        if (current) {
          ctx.beginPath();
          ctx.moveTo(stroke[0].x * scale, stroke[0].y * scale);
          for (let i = 1; i < stroke.length; i++) {
            ctx.lineTo(stroke[i].x * scale, stroke[i].y * scale);
          }
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.strokeStyle = "rgba(251, 191, 36, 0.11)";
          ctx.lineWidth = bandCfg.tolerance * 1.4 * scale;
          ctx.stroke();
        }

        // Broad ghost letter track
        ctx.beginPath();
        ctx.moveTo(stroke[0].x * scale, stroke[0].y * scale);
        for (let i = 1; i < stroke.length; i++) {
          ctx.lineTo(stroke[i].x * scale, stroke[i].y * scale);
        }
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = done
          ? "rgba(52, 211, 153, 0.25)"
          : current
            ? "rgba(248, 250, 252, 0.22)"
            : "rgba(148, 163, 184, 0.16)";
        ctx.lineWidth = 10 * scale * 0.42;
        ctx.stroke();

        // Ordered dashed centerline for active / upcoming strokes
        if (!done) {
          ctx.beginPath();
          ctx.moveTo(stroke[0].x * scale, stroke[0].y * scale);
          for (let i = 1; i < stroke.length; i++) {
            ctx.lineTo(stroke[i].x * scale, stroke[i].y * scale);
          }
          ctx.setLineDash([4 * scale * 0.5, 4 * scale * 0.5]);
          ctx.strokeStyle = current
            ? "rgba(251, 191, 36, 0.85)"
            : "rgba(148, 163, 184, 0.4)";
          ctx.lineWidth = Math.max(1.8, 0.9 * scale);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Start dot with stroke order number on current stroke
        if (current) {
          const start = stroke[0];
          const r = Math.max(10, 4.2 * scale);
          ctx.beginPath();
          ctx.arc(start.x * scale, start.y * scale, r * 1.45, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(251, 191, 36, 0.2)";
          ctx.fill();

          ctx.beginPath();
          ctx.arc(start.x * scale, start.y * scale, r, 0, Math.PI * 2);
          ctx.fillStyle = "#fbbf24";
          ctx.fill();

          ctx.fillStyle = "#0f172a";
          ctx.font = `900 ${Math.round(r * 1.15)}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(sIdx + 1), start.x * scale, start.y * scale + 0.5);

          // Direction chevron near 35% of the stroke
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
          ctx.fillStyle = "#fde68a";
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
    [glyph, activeStrokeIdx, isComplete, bandCfg.tolerance]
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

    // Completed strokes (each stroke preserves separate hops with no stray jumps)
    completedStrokes.forEach((strokeHops) => {
      strokeHops.forEach((hop) => {
        drawStrokePath(hop, "#34d399", mainWidth);
      });
    });

    // Safe partial stroke hops kept from earlier lift / selective erase (no jump lines!)
    savedPartialStrokesRef.current.forEach((hop) => {
      drawStrokePath(hop, "#fde68a", mainWidth);
    });

    // Active stroke in warm bright chalk
    if (activeStrokePtsRef.current.length > 0) {
      drawStrokePath(activeStrokePtsRef.current, "#fef3c7", mainWidth);
    }

    // Brief soft ghost fade of the selectively erased off-path tail (amber, NOT red!)
    if (erasedTailPreviewRef.current && erasedTailPreviewRef.current.length > 0) {
      drawStrokePath(erasedTailPreviewRef.current, "rgba(251, 191, 36, 0.35)", mainWidth * 0.9, true);
    }

    ctx.restore();
  }, [completedStrokes]);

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
    activePointerIdRef.current = null;
    activeStrokePtsRef.current = [];
    savedPartialStrokesRef.current = [];
    lastSafeIdxRef.current = -1;
    offPathDistRef.current = 0;
    lastPointRef.current = null;
    erasedTailPreviewRef.current = null;
    reportedResultRef.current = false;
  }, []);

  const selectGlyph = useCallback(
    (nextId: string) => {
      const next = GLYPHS.find((g) => g.id === nextId);
      if (!next) return;
      stopDemo(true);
      resetCanvasRefs();
      setGlyphId(next.id);
      setCompletedStrokes([]);
      setMissCount(0);
      setFinishStatus("none");
      setEraseFlash(false);
      setTeacherCheer(false);
      setSpeechText(
        isHi ? `चलो '${next.label}' बनाओ!` : `Let's draw '${next.label}'!`
      );
    },
    [isHi, resetCanvasRefs, stopDemo]
  );

  // Auto-play animated stroke-order demo shortly after opening or switching glyphs
  useEffect(() => {
    if (!open || reducedMotion) return;
    const t = setTimeout(() => {
      startDemo(null);
    }, 180);
    return () => {
      clearTimeout(t);
      stopDemo(false);
    };
  }, [open, glyph.id, reducedMotion, startDemo, stopDemo]);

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
      if (erasedTailTimerRef.current) clearTimeout(erasedTailTimerRef.current);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, [stopDemo]);

  const triggerSelectiveErase = (tail: Pt[], nextMisses: number) => {
    erasedTailPreviewRef.current = tail;
    if (erasedTailTimerRef.current) clearTimeout(erasedTailTimerRef.current);
    erasedTailTimerRef.current = setTimeout(() => {
      erasedTailPreviewRef.current = null;
      drawInk();
    }, 360);

    setEraseFlash(true);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setEraseFlash(false), 360);

    setMissCount(nextMisses);

    if (nextMisses >= 2 && activeStrokeIdx < glyph.strokes.length) {
      setSpeechText(
        isHi ? "कोई बात नहीं, ऐसे करो!" : "No worries, watch like this!"
      );
      startDemo(activeStrokeIdx);
    } else {
      setSpeechText(
        isHi
          ? "कोई बात नहीं, यहीं से दोबारा करो!"
          : "No worries, try again from right here!"
      );
    }
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (isComplete) return;
    // Accept ONE active pointerId only — ignore palm/multi-touch!
    if (activePointerIdRef.current !== null) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    stopDemo();
    const pt = toGlyphPt(event.clientX, event.clientY);
    if (!pt) return;

    event.currentTarget.setPointerCapture?.(event.pointerId);
    activePointerIdRef.current = event.pointerId;
    activeStrokePtsRef.current = [pt];
    lastPointRef.current = pt;
    offPathDistRef.current = 0;

    const targetStroke = glyph.strokes[activeStrokeIdx];
    if (targetStroke) {
      const { dist } = distanceToPolyline(pt, targetStroke);
      lastSafeIdxRef.current = dist <= bandCfg.tolerance ? 0 : -1;
    } else {
      lastSafeIdxRef.current = -1;
    }

    drawInk();
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== event.pointerId) return;
    if (isComplete) return;

    const pt = toGlyphPt(event.clientX, event.clientY);
    if (!pt) return;

    const prev = lastPointRef.current;
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 0.75) return;

    const stepDist = prev ? Math.hypot(pt.x - prev.x, pt.y - prev.y) : 0;
    lastPointRef.current = pt;
    activeStrokePtsRef.current.push(pt);

    // Let the child finish drawing the FULL stroke comfortably — NO mid-stroke interruption!
    // Gentle evaluation happens only after lifting finger (pointerup).
    const targetStroke = glyph.strokes[activeStrokeIdx];
    if (targetStroke) {
      const { dist } = distanceToPolyline(pt, targetStroke);
      if (dist <= bandCfg.tolerance) {
        lastSafeIdxRef.current = activeStrokePtsRef.current.length - 1;
        offPathDistRef.current = 0;
      } else {
        offPathDistRef.current += stepDist;
      }
    }

    drawInk();
  };

  const handlePointerUpOrCancel = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== event.pointerId) return;
    activePointerIdRef.current = null;
    lastPointRef.current = null;

    const targetStroke = glyph.strokes[activeStrokeIdx];
    const currentPts = activeStrokePtsRef.current;
    if (!targetStroke || currentPts.length === 0) {
      activeStrokePtsRef.current = [];
      drawInk();
      return;
    }

    // Keep only points close enough to contribute cleanly to this stroke
    const savedFlat = savedPartialStrokesRef.current.flat();
    const combined = [...savedFlat, ...currentPts];
    const coverage = computeCoverage(combined, targetStroke, bandCfg.tolerance);
    const strokeCoverageNow = computeCoverage(currentPts, targetStroke, bandCfg.tolerance);

    if (coverage >= bandCfg.coverage) {
      // Stroke mastered! Commit cleanly preserving separate hops
      const strokeHops = [...savedPartialStrokesRef.current, currentPts];
      const updatedCompleted = [...completedStrokes, strokeHops];
      savedPartialStrokesRef.current = [];
      activeStrokePtsRef.current = [];
      setCompletedStrokes(updatedCompleted);
      setTeacherCheer(true);
      setTimeout(() => setTeacherCheer(false), 550);

      if (updatedCompleted.length >= glyph.strokes.length) {
        const tries = missCount + 1;
        if (tries > MAX_TRIES_BEFORE_RETRY) {
          setFinishStatus("retry");
          setSpeechText(
            isHi
              ? "शाबाश! इसे एक बार और पक्का करेंगे!"
              : "Great job! We'll practice this one more time!"
          );
          if (!reportedResultRef.current) {
            reportedResultRef.current = true;
            onNeedsRetry?.(glyph.id);
          }
        } else {
          setFinishStatus("mastered");
          setSpeechText(isHi ? "शाबाश!" : "Awesome!");
          if (!reportedResultRef.current) {
            reportedResultRef.current = true;
            onMastered?.(glyph.id);
          }
        }
      } else {
        setSpeechText(
          isHi
            ? `बहुत बढ़िया! अब अगला निशान बनाओ।`
            : `Nice! Now trace the next stroke.`
        );
      }
    } else if (strokeCoverageNow >= 0.2 && offPathDistRef.current < OFF_PATH_ERASE_DISTANCE) {
      // Partial valid progress saved as a separate hop so kids can lift their finger mid-stroke!
      savedPartialStrokesRef.current = [
        ...savedPartialStrokesRef.current,
        currentPts,
      ];
      activeStrokePtsRef.current = [];
      setSpeechText(
        isHi
          ? "शाबाश, यहीं से आगे बढ़ाओ!"
          : "Nice start, keep tracing from here!"
      );
    } else {
      // Short or stray tap — selectively discard just this attempt
      const tail = [...currentPts];
      activeStrokePtsRef.current = [];
      if (tail.length >= 2) {
        triggerSelectiveErase(tail, missCount + 1);
      }
    }

    offPathDistRef.current = 0;
    lastSafeIdxRef.current = -1;
    drawInk();
  };

  const handleUndo = () => {
    stopDemo();
    if (savedPartialStrokesRef.current.length > 0 || activeStrokePtsRef.current.length > 0) {
      savedPartialStrokesRef.current = [];
      activeStrokePtsRef.current = [];
      drawInk();
      return;
    }
    if (completedStrokes.length > 0) {
      setCompletedStrokes((prev) => prev.slice(0, -1));
      setFinishStatus("none");
      reportedResultRef.current = false;
      setSpeechText(
        isHi ? `चलो '${glyph.label}' बनाओ!` : `Let's draw '${glyph.label}'!`
      );
    }
  };

  const handleClear = () => {
    stopDemo();
    savedPartialStrokesRef.current = [];
    activeStrokePtsRef.current = [];
    setCompletedStrokes([]);
    setFinishStatus("none");
    setMissCount(0);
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
      className="flex h-[100dvh] w-full flex-col bg-[#0f1629] text-slate-50 select-none overflow-hidden"
      style={{
        height: "100dvh",
        width: "100%",
        backgroundColor: "#0f1629",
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

      {/* Top header: title + glyph picker pills + close */}
      <div className="flex shrink-0 flex-col gap-2 border-b border-white/10 bg-[#0d152a] px-2.5 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-4">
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

        {/* Glyph picker pills: 1 2 3 A B C अ आ */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0"
          role="tablist"
          aria-label={isHi ? "अक्षर चुनें" : "Choose letter or number"}
        >
          {GLYPHS.map((g) => {
            const active = g.id === glyph.id;
            return (
              <button
                key={g.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectGlyph(g.id)}
                className="flex h-10 min-w-[40px] shrink-0 items-center justify-center rounded-xl border px-2 text-base font-black transition-colors"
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
        {/* Dual-Canvas Slate */}
        <div
          className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-3xl border-2 transition-colors"
          style={{
            borderColor: eraseFlash
              ? "#fbbf24"
              : finishStatus === "mastered"
                ? "#34d399"
                : finishStatus === "retry"
                  ? "#7dd3fc"
                  : "rgba(255,255,255,0.14)",
            background:
              "radial-gradient(circle at 50% 30%, #17253d 0%, #0f172a 72%, #0a1020 100%)",
            boxShadow: eraseFlash
              ? "inset 0 0 36px rgba(251,191,36,0.28)"
              : "inset 0 0 24px rgba(0,0,0,0.45)",
          }}
        >
          {/* Stroke progress dots */}
          <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-full bg-slate-950/65 px-2.5 py-1.5">
            {glyph.strokes.map((_, idx) => {
              const done = idx < completedStrokes.length;
              const current = idx === completedStrokes.length && !isComplete;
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
              {completedStrokes.length}/{glyph.strokes.length}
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

        {/* Bottom Selected Teacher Dock (real chosen teacher, CSS bounce, full-width slate above!) */}
        <div
          className="flex shrink-0 items-center gap-3 rounded-2xl border border-amber-300/25 px-3 py-2"
          style={{ backgroundColor: "#172038" }}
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

      {/* Bottom controls: Undo, Clear, Demo */}
      <div
        className="flex shrink-0 items-center justify-center gap-2 border-t border-white/10 bg-[#0d152a] px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-2.5"
        style={{ backgroundColor: "#0d152a" }}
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
