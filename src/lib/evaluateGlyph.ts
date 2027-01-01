export type Pt = { x: number; y: number }; // 100x100 space
export type Band = "3-4" | "5-6" | "7-8" | "9-10";
export type Stage = 1 | 2 | 3; // 1 = full guide, 2 = faint guide, 3 = memory free-write
export type SlateState =
  | "passed_clean"
  | "passed_approx"
  | "passed_freehand"
  | "missing_shirorekha"
  | "missing_one_stroke"
  | "too_small"
  | "too_messy_scribble"
  | "improved_vs_last"
  | "lifted_early"
  | "not_yet";

const CFG = {
  "3-4": { tol: 20, cov: 0.55, prec: 0.55, ink: 2.4, extra: 30 },
  "5-6": { tol: 16, cov: 0.65, prec: 0.65, ink: 2.1, extra: 24 },
  "7-8": { tol: 13, cov: 0.75, prec: 0.7, ink: 1.9, extra: 18 },
  "9-10": { tol: 13, cov: 0.75, prec: 0.7, ink: 1.9, extra: 18 },
};
const STEP = 2;
type S = Pt & { tx: number; ty: number }; // sample + unit tangent

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const length = (s: Pt[]) => s.reduce((n, p, i) => (i ? n + dist(p, s[i - 1]) : 0), 0);

function smooth(s: Pt[]): Pt[] {
  return s.map((p, i) =>
    i === 0 || i === s.length - 1
      ? p
      : {
          x: (s[i - 1].x + p.x + s[i + 1].x) / 3,
          y: (s[i - 1].y + p.y + s[i + 1].y) / 3,
        }
  );
}

function resample(s: Pt[]): S[] {
  const total = length(s);
  if (total < STEP) return [{ ...s[0], tx: 0, ty: 0 }]; // a dot
  const n = Math.ceil(total / STEP);
  const pts: Pt[] = [];
  let seg = 1;
  let walked = 0;
  for (let i = 0; i <= n; i++) {
    const target = (total * i) / n;
    while (seg < s.length - 1 && walked + dist(s[seg - 1], s[seg]) < target) {
      walked += dist(s[seg - 1], s[seg]);
      seg++;
    }
    const d = dist(s[seg - 1], s[seg]) || 1;
    const k = Math.min(1, (target - walked) / d);
    pts.push({
      x: s[seg - 1].x + (s[seg].x - s[seg - 1].x) * k,
      y: s[seg - 1].y + (s[seg].y - s[seg - 1].y) * k,
    });
  }
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 2)];
    const b = pts[Math.min(pts.length - 1, i + 2)];
    const d = dist(a, b) || 1;
    return { ...p, tx: (b.x - a.x) / d, ty: (b.y - a.y) / d };
  });
}

/** Near AND roughly parallel (either direction). Dots skip the angle check. */
function hit(p: S, set: S[], tol: number): boolean {
  return set.some(
    (q) =>
      dist(p, q) <= tol &&
      ((!p.tx && !p.ty) || (!q.tx && !q.ty) || Math.abs(p.tx * q.tx + p.ty * q.ty) >= 0.5)
  );
}

function box(strokes: Pt[][]) {
  const a = strokes.flat();
  const xs = a.map((p) => p.x);
  const ys = a.map((p) => p.y);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, diag: Math.hypot(x1 - x0, y1 - y0), y0 };
}

export interface SlateEvalResult {
  state: SlateState;
  issue: SlateState; // underlying problem, kept when state is improved_vs_last
  passed: boolean;
  score: number; // 0..1
  schoolOrder: boolean; // praise only, never required
  missing: number[]; // template stroke indexes to highlight
}

export function evaluateGlyphAttempt(
  userStrokes: Pt[][],
  template: Pt[][],
  opts: { band: Band; stage: Stage; isHindi: boolean; lastScore?: number }
): SlateEvalResult {
  const c = CFG[opts.band];
  const done = (
    state: SlateState,
    score = 0,
    missing: number[] = [],
    schoolOrder = false
  ): SlateEvalResult => {
    const passed = state.startsWith("passed");
    const improved = !passed && opts.lastScore !== undefined && score >= opts.lastScore + 0.12;
    return {
      state: improved ? "improved_vs_last" : state,
      issue: state,
      passed,
      score,
      schoolOrder,
      missing,
    };
  };

  let user = userStrokes.filter((s) => s.length > 0).map(smooth);
  if (!user.length) return done("lifted_early");

  const tb = box(template);
  const ub = box(user);
  if (tb.diag > 10 && ub.diag < tb.diag * 0.55) {
    if (user.length >= template.length) return done("too_small");
  }
  const inkRatio =
    user.reduce((n, s) => n + length(s), 0) /
    (template.reduce((n, s) => n + length(s), 0) || 1);
  if (inkRatio > c.ink) return done("too_messy_scribble");

  // From memory there is no guide, so forgive position and size.
  if (opts.stage === 3 && ub.diag > 0 && user.length >= template.length) {
    const k = Math.min(1.5, Math.max(0.7, tb.diag / ub.diag));
    user = user.map((s) =>
      s.map((p) => ({ x: (p.x - ub.cx) * k + tb.cx, y: (p.y - ub.cy) * k + tb.cy }))
    );
  }

  const T = template.map(resample);
  const U = user.map(resample);
  const allT = T.flat();
  const allU = U.flat();
  const strokeCov = T.map((s) => s.filter((p) => hit(p, allU, c.tol)).length / s.length);
  const coverage = allT.filter((p) => hit(p, allU, c.tol)).length / allT.length;
  const precision = allU.filter((p) => hit(p, allT, c.tol)).length / allU.length;
  const score = (2 * coverage * precision) / (coverage + precision || 1);
  const missing = strokeCov.map((v, i) => (v < 0.5 ? i : -1)).filter((i) => i >= 0);

  if (precision < c.prec && inkRatio > 1.4) return done("too_messy_scribble", score);

  // Longest continuous run of ink that belongs nowhere (e.g. E written for F).
  let extra = 0;
  for (const s of U) {
    let run = 0;
    for (const p of s) {
      run = hit(p, allT, c.tol) ? 0 : run + STEP;
      extra = Math.max(extra, run);
    }
  }

  if (missing.length) {
    const isBar = (i: number) => {
      const b = box([template[i]]);
      const ys = template[i].map((p) => p.y);
      const xs = template[i].map((p) => p.x);
      return (
        Math.max(...ys) - Math.min(...ys) < 8 &&
        Math.max(...xs) - Math.min(...xs) >= 12 &&
        b.y0 <= tb.y0 + 10
      );
    };
    if (opts.isHindi && missing.every(isBar)) return done("missing_shirorekha", score, missing);
    if (missing.length === 1 && strokeCov[missing[0]] < 0.3 && precision >= c.prec) {
      return done("missing_one_stroke", score, missing);
    }
    return done(precision >= c.prec ? "lifted_early" : "not_yet", score, missing);
  }
  if (extra > c.extra || precision < c.prec) return done("not_yet", score);
  if (coverage < c.cov) return done("lifted_early", score);

  const order = user.map((_, i) => {
    let best = 0;
    let n = -1;
    T.forEach((t, j) => {
      const h = U[i].filter((p) => hit(p, t, c.tol)).length;
      if (h > n) {
        n = h;
        best = j;
      }
    });
    const t = template[best];
    const s = user[i];
    return { best, forward: dist(s[0], t[0]) <= dist(s[0], t[t.length - 1]) };
  });
  const schoolOrder =
    order.length === template.length && order.every((o, i) => o.best === i && o.forward);

  const state: SlateState =
    opts.stage === 3
      ? "passed_freehand"
      : coverage >= 0.9 && precision >= 0.9
        ? "passed_clean"
        : "passed_approx";
  return done(state, score, [], schoolOrder);
}

/* ---------- 3-stage mastery loop (no name, no ID, no strokes stored) ---------- */
export type SlateProgress = {
  stage: Stage;
  streak: number;
  fails: number;
  last?: number;
  memoryDays: string[];
};
export const freshSlateProgress = (): SlateProgress => ({
  stage: 1,
  streak: 0,
  fails: 0,
  memoryDays: [],
});

export function nextSlateProgress(
  p: SlateProgress,
  r: SlateEvalResult,
  band: Band,
  day: string
): SlateProgress {
  const n: SlateProgress = { ...p, memoryDays: [...p.memoryDays], last: r.score };
  if (r.passed) {
    n.fails = 0;
    n.streak++;
    if (p.stage === 1) {
      n.stage = 2;
      n.streak = 0;
    } else if (
      p.stage === 2 &&
      n.streak >= 2 &&
      (band !== "3-4" || r.state === "passed_clean")
    ) {
      n.stage = 3;
      n.streak = 0;
    } else if (p.stage === 3 && !n.memoryDays.includes(day)) {
      n.memoryDays = [...n.memoryDays, day].slice(-2);
    }
  } else {
    n.streak = 0;
    n.fails++;
    if (n.fails >= 3) {
      n.stage = Math.max(1, p.stage - 1) as Stage;
      n.fails = 0;
    }
  }
  return n;
}

export const isSlateMastered = (p: SlateProgress) => p.memoryDays.length >= 2;

const KEY = "nanhe.slate.v1";
export function loadSlateProgress(glyph: string): SlateProgress {
  try {
    return { ...freshSlateProgress(), ...JSON.parse(localStorage.getItem(KEY) ?? "{}")[glyph] };
  } catch {
    return freshSlateProgress();
  }
}

export function saveSlateProgress(glyph: string, p: SlateProgress): void {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    localStorage.setItem(KEY, JSON.stringify({ ...all, [glyph]: p }));
  } catch {
    /* storage unavailable: keep playing */
  }
}
