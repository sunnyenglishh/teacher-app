"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Lock, RefreshCw, Share2, ShieldCheck, X } from "lucide-react";
import {
  getSkillMasteryPct,
  type ChildLearningProfile,
  type SkillProgress,
} from "@/lib/adaptiveScheduler";
import {
  APP_LOGO_DATA_URL,
  APP_NAME_EN,
  APP_NAME_HI,
  SHARE_FOOTER_EN,
  SHARE_FOOTER_HI,
} from "@/lib/appBrandConfig";

export type ReportCardLang = "hi" | "en";

export interface ParentReportCardBadge {
  titleHi: string;
  titleEn: string;
}

export interface ParentReportCardProps {
  open: boolean;
  lang: ReportCardLang;
  profile?: ChildLearningProfile;
  stars: number;
  levelsCompleted: number;
  daysPractised: number;
  recentBadges: ParentReportCardBadge[];
  onClose: () => void;
  onOpenBugReport?: () => void;
}

interface ParentGateChallenge {
  a: number;
  b: number;
  answer: number;
  options: number[];
}

interface MasteryBarRow {
  labelHi: string;
  labelEn: string;
  pct: number | null;
  accent: string;
  trackGlow: string;
}

const CARD_W = 1080;
const CARD_H = 1920;

const SUBJECT_META: Record<
  string,
  { labelHi: string; labelEn: string; accent: string; trackGlow: string }
> = {
  math: {
    labelHi: "गणित",
    labelEn: "Math",
    accent: "#38bdf8",
    trackGlow: "rgba(56, 189, 248, 0.22)",
  },
  hindi: {
    labelHi: "हिंदी",
    labelEn: "Hindi",
    accent: "#fbbf24",
    trackGlow: "rgba(251, 191, 36, 0.22)",
  },
  english: {
    labelHi: "अंग्रेज़ी",
    labelEn: "English",
    accent: "#f472b6",
    trackGlow: "rgba(244, 114, 182, 0.22)",
  },
  science: {
    labelHi: "विज्ञान",
    labelEn: "Science",
    accent: "#34d399",
    trackGlow: "rgba(52, 211, 153, 0.22)",
  },
  colors: {
    labelHi: "रंग",
    labelEn: "Colors",
    accent: "#a78bfa",
    trackGlow: "rgba(167, 139, 250, 0.22)",
  },
};

const DEFAULT_FALLBACK_SUBJECTS = ["math", "hindi", "english", "science"] as const;

function createGateChallenge(): ParentGateChallenge {
  const a = 6 + Math.floor(Math.random() * 6); // 6..11
  const b = 4 + Math.floor(Math.random() * 6); // 4..9
  const answer = a + b;
  const wrongSet = new Set<number>();
  const offsets = [-3, -2, -1, 1, 2, 3, 4];
  while (wrongSet.size < 2) {
    const off = offsets[Math.floor(Math.random() * offsets.length)] ?? 1;
    const candidate = answer + off;
    if (candidate > 0 && candidate !== answer) wrongSet.add(candidate);
  }
  const options = [answer, ...Array.from(wrongSet)].sort((x, y) => x - y);
  return { a, b, answer, options };
}

function resolveSubjectKey(skillId: string): string | null {
  const s = skillId.toLowerCase();
  if (
    s === "math" ||
    s.startsWith("math") ||
    s.startsWith("count") ||
    s.startsWith("add") ||
    s.startsWith("sub") ||
    s.startsWith("num") ||
    s.startsWith("mul") ||
    s.startsWith("div")
  ) {
    return "math";
  }
  if (
    s === "hindi" ||
    s.startsWith("hindi") ||
    s.startsWith("akshar") ||
    s.startsWith("swar") ||
    s.startsWith("vyanjan") ||
    s.startsWith("matra")
  ) {
    return "hindi";
  }
  if (
    s === "english" ||
    s.startsWith("eng") ||
    s.startsWith("abc") ||
    s.startsWith("word") ||
    s.startsWith("letter") ||
    s.startsWith("phon")
  ) {
    return "english";
  }
  if (
    s === "science" ||
    s.startsWith("sci") ||
    s.startsWith("nature") ||
    s.startsWith("animal") ||
    s.startsWith("plant") ||
    s.startsWith("planet") ||
    s.startsWith("space")
  ) {
    return "science";
  }
  if (
    s === "colors" ||
    s.startsWith("color") ||
    s.startsWith("colour") ||
    s.startsWith("rang") ||
    s.startsWith("shape")
  ) {
    return "colors";
  }
  return null;
}

function formatFallbackSkillLabel(skillId: string): string {
  const cleaned = skillId
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "Skill";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1, 18);
}

function buildMasteryRows(profile?: ChildLearningProfile): MasteryBarRow[] {
  const skillEntries = Object.entries(profile?.skills ?? {});
  if (skillEntries.length === 0) {
    return DEFAULT_FALLBACK_SUBJECTS.map((key) => {
      const meta = SUBJECT_META[key];
      return {
        labelHi: meta.labelHi,
        labelEn: meta.labelEn,
        pct: getSkillMasteryPct(undefined),
        accent: meta.accent,
        trackGlow: meta.trackGlow,
      };
    });
  }

  // Prefer skills with more recorded attempts so the card highlights active practice.
  const sorted = [...skillEntries].sort(
    ([, a], [, b]) => (b?.r?.length ?? 0) - (a?.r?.length ?? 0)
  );

  const usedLabels = new Set<string>();
  const rows: MasteryBarRow[] = [];

  for (const [skillId, skill] of sorted) {
    if (rows.length >= 4) break;
    const subjectKey = resolveSubjectKey(skillId);
    const meta = subjectKey ? SUBJECT_META[subjectKey] : undefined;
    const labelEn = meta ? meta.labelEn : formatFallbackSkillLabel(skillId);
    if (usedLabels.has(labelEn)) continue;
    usedLabels.add(labelEn);

    const typedSkill: SkillProgress | undefined = skill;
    rows.push({
      labelHi: meta ? meta.labelHi : labelEn,
      labelEn,
      pct: getSkillMasteryPct(typedSkill),
      accent: meta ? meta.accent : "#2dd4bf",
      trackGlow: meta ? meta.trackGlow : "rgba(45, 212, 191, 0.22)",
    });
  }

  return rows;
}

function getEffortStamp(
  daysPractised: number,
  lang: ReportCardLang
): { title: string; subtitle: string; goal: string } {
  const safeDays = Math.max(0, Math.floor(daysPractised));
  if (safeDays >= 6) {
    return {
      title: lang === "hi" ? "हफ़्ते भर का हीरो" : "Daily Practice Hero",
      subtitle: lang === "hi" ? "लगातार लगन और मुस्कान" : "Consistent effort & smiles",
      goal:
        lang === "hi"
          ? "अगला लक्ष्य: मज़ेदार सीखना यूँ ही जारी रखें"
          : "Next goal: Keep the joyful habit going",
    };
  }
  if (safeDays >= 3) {
    const nextTarget = Math.min(7, safeDays + 1);
    return {
      title: lang === "hi" ? "लगातार सीखने वाला" : "Steady Explorer",
      subtitle: lang === "hi" ? "हर दिन छोटे-छोटे कदम" : "Small cheerful steps each day",
      goal:
        lang === "hi"
          ? `अगला लक्ष्य: ${nextTarget} दिन साथ अभ्यास करें`
          : `Next goal: Practise together ${nextTarget} days`,
    };
  }
  if (safeDays >= 1) {
    const nextTarget = Math.min(7, safeDays + 1);
    return {
      title: lang === "hi" ? "कोशिश करने वाला" : "Brave Starter",
      subtitle: lang === "hi" ? "अच्छी शुरुआत, शानदार हौसला" : "Warm start, wonderful spirit",
      goal:
        lang === "hi"
          ? `अगला लक्ष्य: इस हफ़्ते ${nextTarget} दिन खेलकर सीखें`
          : `Next goal: Play & learn ${nextTarget} days this week`,
    };
  }
  return {
    title: lang === "hi" ? "सफ़र की शुरुआत" : "Ready to Explore",
    subtitle: lang === "hi" ? "पहला कदम कभी भी शुरू करें" : "Every joyful journey starts gently",
    goal:
      lang === "hi"
        ? "अगला लक्ष्य: आज एक छोटा लेवल साथ खेलें"
        : "Next goal: Play one short level together today",
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawStarIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string
): void {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * rad;
    const py = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function drawCalendarIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
): void {
  ctx.save();
  const half = size / 2;
  drawRoundedRect(ctx, cx - half, cy - half + 4, size, size - 4, 8);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - half, cy - half + 18);
  ctx.lineTo(cx + half, cy - half + 18);
  ctx.stroke();

  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - half + 12, cy - half - 2);
  ctx.lineTo(cx - half + 12, cy - half + 10);
  ctx.moveTo(cx + half - 12, cy - half - 2);
  ctx.lineTo(cx + half - 12, cy - half + 10);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy + 8, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTrophyIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const w = size * 0.56;
  const h = size * 0.44;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy - size * 0.36);
  ctx.lineTo(cx + w / 2, cy - size * 0.36);
  ctx.lineTo(cx + w * 0.34, cy - size * 0.36 + h);
  ctx.quadraticCurveTo(cx, cy + size * 0.16, cx - w * 0.34, cy - size * 0.36 + h);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.12);
  ctx.lineTo(cx, cy + size * 0.32);
  ctx.moveTo(cx - size * 0.24, cy + size * 0.34);
  ctx.lineTo(cx + size * 0.24, cy + size * 0.34);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx - w / 2, cy - size * 0.18, size * 0.14, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + w / 2, cy - size * 0.18, size * 0.14, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();
  ctx.restore();
}

function drawMascotBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();

  // Warm ambient halo
  const halo = ctx.createRadialGradient(cx, cy, 24, cx, cy, 118);
  halo.addColorStop(0, "rgba(251, 191, 36, 0.34)");
  halo.addColorStop(0.6, "rgba(245, 158, 11, 0.12)");
  halo.addColorStop(1, "rgba(245, 158, 11, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.fill();

  // Soft outer ring
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(253, 224, 71, 0.5)";
  ctx.stroke();

  // Cheerful sun-star body
  const bodyGrad = ctx.createLinearGradient(cx - 56, cy - 56, cx + 56, cy + 56);
  bodyGrad.addColorStop(0, "#fef08a");
  bodyGrad.addColorStop(0.55, "#fbbf24");
  bodyGrad.addColorStop(1, "#f59e0b");
  drawStarIcon(ctx, cx, cy, 68, 46, "#f59e0b");

  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Rosy cheeks
  ctx.fillStyle = "rgba(244, 114, 182, 0.42)";
  ctx.beginPath();
  ctx.ellipse(cx - 21, cy + 7, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + 21, cy + 7, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sparkling eyes
  ctx.fillStyle = "#1e1b4b";
  ctx.beginPath();
  ctx.arc(cx - 14, cy - 5, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + 14, cy - 5, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx - 12.2, cy - 6.8, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + 15.8, cy - 6.8, 2, 0, Math.PI * 2);
  ctx.fill();

  // Warm smile
  ctx.strokeStyle = "#78350f";
  ctx.lineWidth = 4.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy + 2, 16, 0.22 * Math.PI, 0.78 * Math.PI);
  ctx.stroke();

  // Little celebratory sparkles
  drawStarIcon(ctx, cx - 96, cy - 36, 13, 5, "#fde68a");
  drawStarIcon(ctx, cx + 98, cy - 22, 11, 4, "#a7f3d0");
  drawStarIcon(ctx, cx + 82, cy + 48, 8, 3, "#f9a8d4");

  ctx.restore();
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let truncated = text;
  while (truncated.length > 1 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated}…`;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function sanitizeNickname(raw: string | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 16);
}

interface RenderParams {
  lang: ReportCardLang;
  stars: number;
  levelsCompleted: number;
  daysPractised: number;
  recentBadges: ParentReportCardBadge[];
  masteryRows: MasteryBarRow[];
  nickname: string | null;
  logoImage: HTMLImageElement | null;
  fontFamily: string;
}

function renderReportCardCanvas(canvas: HTMLCanvasElement, params: RenderParams): void {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const {
    lang,
    stars,
    levelsCompleted,
    daysPractised,
    recentBadges,
    masteryRows,
    nickname,
    logoImage,
    fontFamily,
  } = params;

  const f = (size: number, weight = 700) => `${weight} ${size}px ${fontFamily}`;

  // Background — warm twilight gradient spanning 0..1920px
  const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  bg.addColorStop(0, "#121830");
  bg.addColorStop(0.35, "#192042");
  bg.addColorStop(0.7, "#1e1b3c");
  bg.addColorStop(1, "#14162c");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Subtle ambient warm glows (stays tasteful behind safe bands)
  const topGlow = ctx.createRadialGradient(240, 420, 40, 240, 420, 560);
  topGlow.addColorStop(0, "rgba(251, 191, 36, 0.16)");
  topGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  const midGlow = ctx.createRadialGradient(880, 1080, 40, 880, 1080, 520);
  midGlow.addColorStop(0, "rgba(52, 211, 153, 0.12)");
  midGlow.addColorStop(1, "rgba(52, 211, 153, 0)");
  ctx.fillStyle = midGlow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  const botGlow = ctx.createRadialGradient(540, 1580, 40, 540, 1580, 460);
  botGlow.addColorStop(0, "rgba(167, 139, 250, 0.14)");
  botGlow.addColorStop(1, "rgba(167, 139, 250, 0)");
  ctx.fillStyle = botGlow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // =========================================================================
  // BAND 1: 0–200px — EMPTY dark/warm margin (WhatsApp Status header overlay)
  // =========================================================================

  // =========================================================================
  // BAND 2: 200–340px — [LOGO] slot (120×120) + APP_NAME from appBrandConfig
  // =========================================================================
  const appName = lang === "hi" ? APP_NAME_HI : APP_NAME_EN;
  ctx.font = f(58, 800);
  const nameWidth = ctx.measureText(appName).width;
  const logoSize = 120;
  const brandGap = 28;
  const totalBrandW = logoSize + brandGap + nameWidth;
  const brandStartX = Math.max(64, (CARD_W - totalBrandW) / 2);
  const logoY = 210; // centered vertically inside 200..340px

  if (logoImage) {
    ctx.save();
    drawRoundedRect(ctx, brandStartX, logoY, logoSize, logoSize, 28);
    ctx.clip();
    ctx.drawImage(logoImage, brandStartX, logoY, logoSize, logoSize);
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, brandStartX, logoY, logoSize, logoSize, 28);
    ctx.strokeStyle = "rgba(253, 224, 71, 0.55)";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.save();
    drawRoundedRect(ctx, brandStartX, logoY, logoSize, logoSize, 28);
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fill();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = "rgba(253, 224, 71, 0.52)";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = f(24, 800);
    ctx.fillStyle = "#fde68a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("[LOGO]", brandStartX + logoSize / 2, logoY + logoSize / 2);
    ctx.restore();
  }

  ctx.save();
  ctx.font = f(58, 800);
  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(
    fitText(ctx, appName, CARD_W - (brandStartX + logoSize + brandGap) - 64),
    brandStartX + logoSize + brandGap,
    logoY + logoSize / 2
  );
  ctx.restore();

  // =========================================================================
  // BAND 3: 340–640px — Cheerful mascot header + headline + optional nickname
  // =========================================================================
  drawMascotBadge(ctx, CARD_W / 2, 434);

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = f(58, 800);
  ctx.fillStyle = "#fde68a";
  const headline = lang === "hi" ? "इस हफ़्ते की मेहनत!" : "This Week's Effort!";
  ctx.fillText(fitText(ctx, headline, 920), CARD_W / 2, 558);

  if (nickname) {
    const nickLabel = nickname;
    ctx.font = f(32, 700);
    const pillW = Math.min(540, ctx.measureText(nickLabel).width + 64);
    const pillH = 52;
    const pillX = (CARD_W - pillW) / 2;
    const pillY = 588;
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 26);
    ctx.fillStyle = "rgba(255, 255, 255, 0.11)";
    ctx.fill();
    ctx.strokeStyle = "rgba(253, 224, 71, 0.36)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#fef3c7";
    ctx.fillText(fitText(ctx, nickLabel, pillW - 36), CARD_W / 2, pillY + pillH / 2 + 1);
  }
  ctx.restore();

  // =========================================================================
  // BAND 4: 640–880px — 3 stat pills (Stars, Days Practised, Levels Finished)
  // =========================================================================
  const sidePad = 64;
  const pillGap = 24;
  const statW = (CARD_W - sidePad * 2 - pillGap * 2) / 3;
  const statH = 196;
  const statY = 662;

  const stats: Array<{
    value: number;
    label: string;
    accent: string;
    bg: string;
    border: string;
    kind: "stars" | "days" | "levels";
  }> = [
    {
      value: Math.max(0, Math.floor(stars)),
      label: lang === "hi" ? "सितारे" : "Stars",
      accent: "#fbbf24",
      bg: "rgba(251, 191, 36, 0.12)",
      border: "rgba(251, 191, 36, 0.38)",
      kind: "stars",
    },
    {
      value: Math.max(0, Math.floor(daysPractised)),
      label: lang === "hi" ? "दिन अभ्यास" : "Days Practised",
      accent: "#34d399",
      bg: "rgba(52, 211, 153, 0.12)",
      border: "rgba(52, 211, 153, 0.38)",
      kind: "days",
    },
    {
      value: Math.max(0, Math.floor(levelsCompleted)),
      label: lang === "hi" ? "लेवल पूरे" : "Levels Done",
      accent: "#38bdf8",
      bg: "rgba(56, 189, 248, 0.12)",
      border: "rgba(56, 189, 248, 0.38)",
      kind: "levels",
    },
  ];

  stats.forEach((stat, idx) => {
    const x = sidePad + idx * (statW + pillGap);
    ctx.save();
    drawRoundedRect(ctx, x, statY, statW, statH, 32);
    ctx.fillStyle = stat.bg;
    ctx.fill();
    ctx.strokeStyle = stat.border;
    ctx.lineWidth = 3;
    ctx.stroke();

    const cx = x + statW / 2;
    if (stat.kind === "stars") drawStarIcon(ctx, cx, statY + 46, 22, 10, stat.accent);
    else if (stat.kind === "days") drawCalendarIcon(ctx, cx, statY + 46, 38, stat.accent);
    else drawTrophyIcon(ctx, cx, statY + 46, 42, stat.accent);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = f(62, 800);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(String(stat.value), cx, statY + 114);

    ctx.font = f(26, 700);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(fitText(ctx, stat.label, statW - 24), cx, statY + 162);
    ctx.restore();
  });

  // =========================================================================
  // BAND 5: 880–1320px — Up to 4 subject mastery bars (no red scores!)
  // =========================================================================
  const panelX = sidePad;
  const panelY = 892;
  const panelW = CARD_W - sidePad * 2;
  const panelH = 408;

  ctx.save();
  drawRoundedRect(ctx, panelX, panelY, panelW, panelH, 36);
  ctx.fillStyle = "rgba(255, 255, 255, 0.055)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = f(30, 800);
  ctx.fillStyle = "#fde68a";
  ctx.fillText(
    lang === "hi" ? "विषयों की बढ़त" : "Subject Progress",
    panelX + 42,
    panelY + 48
  );

  const visibleRows = masteryRows.slice(0, 4);
  const contentTop = panelY + 92;
  const contentHeight = panelH - 122;
  const rowSlot = contentHeight / Math.max(1, visibleRows.length);

  visibleRows.forEach((row, idx) => {
    const rowCenterY = contentTop + rowSlot * idx + rowSlot / 2;
    const labelY = rowCenterY - 18;
    const barY = rowCenterY + 6;
    const barX = panelX + 42;
    const barW = panelW - 84;
    const barH = 26;

    const label = lang === "hi" ? row.labelHi : row.labelEn;
    const statusText =
      row.pct === null
        ? lang === "hi"
          ? "शुरुआत हुई"
          : "Getting started"
        : `${row.pct}%`;

    // Positive non-red palette even for lower mastery values
    const fillColor =
      row.pct === null
        ? row.accent
        : row.pct >= 75
          ? "#34d399"
          : row.pct >= 45
            ? "#38bdf8"
            : "#fbbf24";

    ctx.textAlign = "left";
    ctx.font = f(30, 700);
    ctx.fillStyle = "#f8fafc";
    ctx.fillText(fitText(ctx, label, barW * 0.56), barX, labelY);

    ctx.textAlign = "right";
    ctx.font = f(26, 700);
    ctx.fillStyle = row.pct === null ? "#fde68a" : fillColor;
    ctx.fillText(statusText, barX + barW, labelY);

    // Track
    drawRoundedRect(ctx, barX, barY, barW, barH, 13);
    ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Fill (gentle 24% sprout bar when pct is null so it never looks like 0% failure)
    const visualRatio = row.pct === null ? 0.24 : Math.max(0.12, Math.min(1, row.pct / 100));
    const fillW = Math.max(26, barW * visualRatio);
    drawRoundedRect(ctx, barX, barY, fillW, barH, 13);
    ctx.fillStyle = fillColor;
    ctx.globalAlpha = row.pct === null ? 0.7 : 0.95;
    ctx.fill();
    ctx.globalAlpha = 1;
  });
  ctx.restore();

  // =========================================================================
  // BAND 6: 1320–1500px — Up to 3 newest earned badges
  // =========================================================================
  const badgesToShow = recentBadges.slice(0, 3);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = f(28, 800);
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText(
    lang === "hi" ? "ताज़ा बैज" : "Recent Badges",
    CARD_W / 2,
    1352
  );

  if (badgesToShow.length === 0) {
    const emptyText =
      lang === "hi" ? "पहला बैज जल्द मिलने वाला है!" : "First badge is on the way!";
    ctx.font = f(28, 700);
    const w = Math.min(720, ctx.measureText(emptyText).width + 96);
    const h = 76;
    const x = (CARD_W - w) / 2;
    const y = 1392;
    drawRoundedRect(ctx, x, y, w, h, 38);
    ctx.fillStyle = "rgba(251, 191, 36, 0.12)";
    ctx.fill();
    ctx.strokeStyle = "rgba(251, 191, 36, 0.36)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    drawStarIcon(ctx, x + 40, y + h / 2, 14, 6, "#fde047");
    ctx.fillStyle = "#fef3c7";
    ctx.textAlign = "center";
    ctx.fillText(fitText(ctx, emptyText, w - 92), CARD_W / 2 + 12, y + h / 2 + 1);
  } else {
    const gap = 20;
    const count = badgesToShow.length;
    const maxTotalW = CARD_W - sidePad * 2;
    const chipW = Math.min(340, (maxTotalW - gap * (count - 1)) / count);
    const totalW = chipW * count + gap * (count - 1);
    const startX = (CARD_W - totalW) / 2;
    const chipY = 1390;
    const chipH = 82;

    badgesToShow.forEach((badge, idx) => {
      const bx = startX + idx * (chipW + gap);
      drawRoundedRect(ctx, bx, chipY, chipW, chipH, 28);
      ctx.fillStyle = "rgba(251, 191, 36, 0.14)";
      ctx.fill();
      ctx.strokeStyle = "rgba(253, 224, 71, 0.45)";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      drawStarIcon(ctx, bx + 34, chipY + chipH / 2, 14, 6, "#fbbf24");

      ctx.textAlign = "left";
      ctx.font = f(26, 700);
      ctx.fillStyle = "#fef9c3";
      const title = lang === "hi" ? badge.titleHi : badge.titleEn;
      ctx.fillText(fitText(ctx, title, chipW - 72), bx + 58, chipY + chipH / 2 + 1);
    });
  }
  ctx.restore();

  // =========================================================================
  // BAND 7: 1500–1700px — Effort Stamp + one gentle "अगला लक्ष्य" line + footer
  // =========================================================================
  const stamp = getEffortStamp(daysPractised, lang);
  const stampX = sidePad + 26;
  const stampY = 1510;
  const stampW = CARD_W - (sidePad + 26) * 2;
  const stampH = 122;

  ctx.save();
  drawRoundedRect(ctx, stampX, stampY, stampW, stampH, 34);
  const stampGrad = ctx.createLinearGradient(stampX, stampY, stampX + stampW, stampY + stampH);
  stampGrad.addColorStop(0, "rgba(52, 211, 153, 0.18)");
  stampGrad.addColorStop(1, "rgba(167, 139, 250, 0.18)");
  ctx.fillStyle = stampGrad;
  ctx.fill();
  ctx.strokeStyle = "rgba(110, 231, 183, 0.5)";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Soft badge seal inside stamp
  ctx.beginPath();
  ctx.arc(stampX + 66, stampY + stampH / 2, 34, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(253, 224, 71, 0.22)";
  ctx.fill();
  ctx.strokeStyle = "rgba(253, 224, 71, 0.6)";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  drawStarIcon(ctx, stampX + 66, stampY + stampH / 2, 18, 8, "#fde047");

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = f(38, 800);
  ctx.fillStyle = "#ecfdf5";
  ctx.fillText(fitText(ctx, stamp.title, stampW - 142), stampX + 122, stampY + 46);

  ctx.font = f(26, 600);
  ctx.fillStyle = "#d1fae5";
  ctx.fillText(fitText(ctx, stamp.goal, stampW - 142), stampX + 122, stampY + 88);

  // Subtle encouraging brand footer (inside 1500–1700px band)
  ctx.textAlign = "center";
  ctx.font = f(26, 600);
  ctx.fillStyle = "rgba(226, 232, 240, 0.72)";
  const footerLine = lang === "hi" ? SHARE_FOOTER_HI : SHARE_FOOTER_EN;
  ctx.fillText(fitText(ctx, footerLine, 920), CARD_W / 2, 1668);
  ctx.restore();

  // =========================================================================
  // BAND 8: 1700–1920px — EMPTY footer margin (WhatsApp Status reply overlay)
  // =========================================================================
}

export function ParentReportCard(props: ParentReportCardProps) {
  if (!props.open) return null;
  return <ParentReportCardModal {...props} />;
}

function ParentReportCardModal({
  lang,
  profile,
  stars,
  levelsCompleted,
  daysPractised,
  recentBadges,
  onClose,
  onOpenBugReport,
}: ParentReportCardProps) {
  const [gateUnlocked, setGateUnlocked] = useState(false);
  const [gateInput, setGateInput] = useState("");
  const [gateError, setGateError] = useState(false);
  const [challenge, setChallenge] = useState<ParentGateChallenge>(() => createGateChallenge());
  const [customNickname, setCustomNickname] = useState(() => profile?.nickname ?? "");
  const [includeNickname, setIncludeNickname] = useState(false); // OFF by default (DPDP-safe!)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const blobRef = useRef<Blob | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const safeNickname = useMemo(() => sanitizeNickname(customNickname), [customNickname]);
  const masteryRows = useMemo(() => buildMasteryRows(profile), [profile]);
  const isGenerating = gateUnlocked && !previewUrl && !previewFailed;

  const revokePreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    blobRef.current = null;
  }, []);

  // Escape key closes modal.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  // Cleanup blob URL on unmount (modal resets cleanly every time open toggles).
  useEffect(() => {
    return () => {
      revokePreview();
    };
  }, [revokePreview]);

  // Generate crisp 1080×1920 PNG on-device strictly AFTER parent gate is unlocked.
  useEffect(() => {
    if (!gateUnlocked) return;
    let cancelled = false;

    const generate = async () => {
      try {
        if (typeof document !== "undefined" && document.fonts?.ready) {
          await document.fonts.ready;
        }
      } catch {
        // Proceed with system fallback fonts if font loading API rejects
      }

      const logoImage = APP_LOGO_DATA_URL ? await loadImage(APP_LOGO_DATA_URL) : null;
      if (cancelled) return;

      const canvas = canvasRef.current ?? document.createElement("canvas");
      canvasRef.current = canvas;

      const computedFont =
        typeof window !== "undefined" && document.body
          ? window.getComputedStyle(document.body).fontFamily
          : "";
      const fontFamily =
        computedFont && computedFont.trim().length > 0
          ? computedFont
          : '"Noto Sans Devanagari", "Plus Jakarta Sans", system-ui, sans-serif';

      renderReportCardCanvas(canvas, {
        lang,
        stars,
        levelsCompleted,
        daysPractised,
        recentBadges,
        masteryRows,
        nickname: includeNickname && safeNickname ? safeNickname : null,
        logoImage,
        fontFamily,
      });

      canvas.toBlob(
        (blob) => {
          if (cancelled) return;
          if (previewUrlRef.current) {
            URL.revokeObjectURL(previewUrlRef.current);
          }
          if (!blob) {
            blobRef.current = null;
            previewUrlRef.current = null;
            setPreviewUrl(null);
            setPreviewFailed(true);
            return;
          }
          const url = URL.createObjectURL(blob);
          blobRef.current = blob;
          previewUrlRef.current = url;
          setPreviewFailed(false);
          setPreviewUrl(url);
        },
        "image/png"
      );
    };

    void generate();

    return () => {
      cancelled = true;
    };
  }, [
    gateUnlocked,
    lang,
    stars,
    levelsCompleted,
    daysPractised,
    recentBadges,
    masteryRows,
    includeNickname,
    safeNickname,
  ]);

  const handleGateSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = gateInput.trim();
    if (!cleaned) {
      setGateError(true);
      return;
    }
    const picked = Number(cleaned);
    if (Number.isFinite(picked) && picked === challenge.answer) {
      setGateError(false);
      setPreviewFailed(false);
      setStatusNote(null);
      setGateUnlocked(true);
    } else {
      setGateInput("");
      setGateError(true);
    }
  };

  const handleToggleNickname = () => {
    setStatusNote(null);
    setPreviewFailed(false);
    setIncludeNickname((prev) => !prev);
  };

  const handleNewQuestion = () => {
    setGateInput("");
    setGateError(false);
    setChallenge(createGateChallenge());
  };

  const handleDownload = useCallback(() => {
    const url = previewUrlRef.current;
    if (!url) return;
    const link = document.createElement("a");
    link.href = url;
    link.download = "weekly-effort-card.png";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setStatusNote(
      lang === "hi"
        ? "कार्ड सेव हो गया! अब WhatsApp Status पर लगाएँ।"
        : "Card saved! You can share it to WhatsApp Status."
    );
  }, [lang]);

  const handleShare = useCallback(async () => {
    const blob = blobRef.current;
    if (!blob) return;

    const fileName = "weekly-effort-card.png";
    const file = new File([blob], fileName, { type: "image/png" });
    const title = lang === "hi" ? APP_NAME_HI : APP_NAME_EN;
    const text = lang === "hi" ? "इस हफ़्ते की मेहनत!" : "This week's effort!";

    try {
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        await navigator.share({ files: [file], title, text });
        return;
      }
      handleDownload();
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      handleDownload();
    }
  }, [lang, handleDownload]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={lang === "hi" ? "पेरेंट रिपोर्ट कार्ड" : "Parent Report Card"}
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[94dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-white/15 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
              {gateUnlocked ? (
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Lock className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 className="text-base font-extrabold leading-tight text-amber-100">
                {gateUnlocked
                  ? lang === "hi"
                    ? "हफ़्ते का रिपोर्ट कार्ड"
                    : "Weekly Effort Card"
                  : lang === "hi"
                    ? "माता-पिता जाँच"
                    : "Parent Check"}
              </h2>
              <p className="text-xs font-medium text-slate-400">
                {gateUnlocked
                  ? lang === "hi"
                    ? "निजी डेटा सुरक्षित • फ़ोन पर बना"
                    : "Privacy-safe • Made on this device"
                  : lang === "hi"
                    ? "शेयर करने से पहले छोटा सवाल"
                    : "Quick check before sharing"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === "hi" ? "बंद करें" : "Close"}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        {!gateUnlocked ? (
          <div className="flex flex-col items-center gap-5 px-5 py-7 text-center">
            <p className="max-w-xs text-sm font-medium leading-relaxed text-slate-300">
              {lang === "hi"
                ? "यह कार्ड माता-पिता के लिए है। कृपया सही उत्तर लिखें:"
                : "This report card is for parents. Please type the right answer:"}
            </p>

            <div className="rounded-2xl border border-amber-300/30 bg-amber-400/10 px-7 py-4 text-3xl font-black tracking-wide text-amber-200 tabular-nums">
              {challenge.a} + {challenge.b} = ?
            </div>

            <form onSubmit={handleGateSubmit} className="flex w-full max-w-[260px] items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                value={gateInput}
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^0-9]/g, "").slice(0, 3);
                  setGateInput(digits);
                  if (gateError) setGateError(false);
                }}
                placeholder={lang === "hi" ? "उत्तर लिखें" : "Answer"}
                aria-label={lang === "hi" ? "सही उत्तर लिखें" : "Type the right answer"}
                className="min-h-14 w-full rounded-2xl border-2 border-white/20 bg-slate-800 px-4 py-2 text-center text-2xl font-black text-white tabular-nums outline-none focus:border-amber-300"
              />
              <button
                type="submit"
                className="min-h-14 shrink-0 rounded-2xl bg-amber-400 px-5 text-sm font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                {lang === "hi" ? "खोलें" : "Unlock"}
              </button>
            </form>

            {gateError ? (
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <span>
                  {lang === "hi"
                    ? "दोबारा कोशिश करें, या नया सवाल लें।"
                    : "Try again, or pick a new question."}
                </span>
                <button
                  type="button"
                  onClick={handleNewQuestion}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300/30 bg-amber-400/10 px-2 py-1 text-amber-200 hover:bg-amber-400/20"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  {lang === "hi" ? "नया" : "New"}
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4 sm:px-5">
            {/* Hidden backing canvas used for crisp 1080×1920 PNG generation */}
            <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

            {/* 9:16 Preview */}
            <div className="flex justify-center">
              <div className="relative aspect-[9/16] w-full max-w-[235px] overflow-hidden rounded-2xl border border-white/15 bg-slate-950 shadow-xl sm:max-w-[255px]">
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt={
                      lang === "hi"
                        ? "9:16 WhatsApp स्टेटस रिपोर्ट कार्ड"
                        : "9:16 WhatsApp Status report card preview"
                    }
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-4 text-center text-xs font-semibold text-slate-400">
                    {isGenerating
                      ? lang === "hi"
                        ? "कार्ड तैयार हो रहा है…"
                        : "Creating card…"
                      : lang === "hi"
                        ? "प्रीव्यू उपलब्ध नहीं"
                        : "Preview unavailable"}
                  </div>
                )}
              </div>
            </div>

            {/* Optional nickname input + toggle — strictly OFF by default */}
            <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-100">
                    {lang === "hi" ? "निकनेम दिखाएँ (वैकल्पिक)" : "Show nickname (optional)"}
                  </p>
                  <p className="truncate text-[11px] font-medium text-slate-400">
                    {safeNickname
                      ? lang === "hi"
                        ? `केवल "${safeNickname}" दिखेगा — पूरा नाम नहीं`
                        : `Shows "${safeNickname}" only — no full name`
                      : lang === "hi"
                        ? "नीचे छोटा निकनेम लिखकर चालू करें"
                        : "Type a short nickname below to enable"}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={includeNickname && Boolean(safeNickname)}
                  disabled={!safeNickname}
                  onClick={handleToggleNickname}
                  className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                    includeNickname && safeNickname
                      ? "border-emerald-300/60 bg-emerald-500"
                      : "border-white/15 bg-slate-700"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5.5 w-5.5 rounded-full bg-white shadow transition-transform ${
                      includeNickname && safeNickname ? "translate-x-5.5" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
              <input
                type="text"
                maxLength={16}
                value={customNickname}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomNickname(val);
                  if (!val.trim()) setIncludeNickname(false);
                  else {
                    revokePreview();
                    setPreviewUrl(null);
                  }
                }}
                placeholder={lang === "hi" ? "प्यारा निकनेम (जैसे: चिंटू)" : "Short nickname (e.g., Chintu)"}
                aria-label={lang === "hi" ? "छोटा निकनेम" : "Short nickname"}
                className="w-full rounded-xl border border-white/15 bg-slate-900/90 px-3 py-1.5 text-xs font-bold text-white outline-none focus:border-amber-300"
              />
            </div>

            {/* DPDP Privacy Assurance */}
            <p className="text-center text-[11px] font-medium leading-snug text-slate-400">
              {lang === "hi"
                ? "उम्र, स्कूल, फ़ोन, फ़ोटो, QR या रैंक नहीं जोड़ा जाता।"
                : "No age, school, phone, photo, QR code, or rank is ever added."}
            </p>

            {/* Subtle Parent-Gated Bug Report / Support Trigger */}
            {onOpenBugReport ? (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={onOpenBugReport}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-bold text-slate-300 transition hover:border-amber-400/40 hover:bg-amber-400/10 hover:text-amber-200 cursor-pointer"
                >
                  <span aria-hidden="true">🛠️</span>
                  <span>{lang === "hi" ? "बग रिपोर्ट / Support" : "Bug Report / Support"}</span>
                </button>
              </div>
            ) : null}

            {statusNote ? (
              <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-center text-xs font-semibold text-emerald-200">
                {statusNote}
              </div>
            ) : null}

            {/* Action Buttons (sticky at bottom so Share & Save PNG stay always visible!) */}
            <div className="sticky bottom-0 z-10 -mx-4 grid grid-cols-2 gap-2.5 border-t border-white/10 bg-slate-900/95 px-4 py-3 backdrop-blur sm:-mx-5 sm:px-5">
              <button
                type="button"
                disabled={!previewUrl || isGenerating}
                onClick={() => void handleShare()}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-3 text-sm font-extrabold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Share2 className="h-4.5 w-4.5" aria-hidden="true" />
                {lang === "hi" ? "शेयर करें" : "Share"}
              </button>
              <button
                type="button"
                disabled={!previewUrl || isGenerating}
                onClick={handleDownload}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-slate-800 px-3 text-sm font-extrabold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download className="h-4.5 w-4.5" aria-hidden="true" />
                {lang === "hi" ? "PNG सेव करें" : "Download PNG"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
