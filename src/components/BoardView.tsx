"use client";

import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import optionIconsJson from "@/data/optionIcons.json";

const OPTION_ICONS = optionIconsJson as Record<string, { w: number; h: number; b: string }>;

export type Stage = "before" | "explain" | "reveal";
export type Zone = "title" | "main" | "note" | "badge";
export type BoardItem =
  | { kind: "text"; zone: Zone; text: string; bg?: string; color?: string }
  | { kind: "icon"; zone: Zone; src?: string; iconId?: string }
  | { kind: "swatch"; zone: Zone; color: string; label?: string };
export type Board = Record<Stage, BoardItem[]>;

/** Build-time check: the "before" board must never contain the answer. */
export function spoils(board: Board, answerTexts: string[], answerAssets: string[]) {
  const norm = (s: string) => s.toLowerCase().trim();
  const ansT = answerTexts.map(norm).filter((t) => t.length > 0);
  const ansA = answerAssets.map(norm).filter((a) => a.length > 0);
  return board.before.some((i) => {
    if (i.kind === "text") {
      const text = norm(i.text);
      return ansT.some((a) => {
        if (a.length <= 2) {
          // Exact token match for short answers (e.g. "4", "D", "ई") so "24" or "ID" won't false-flag
          const tokens = text.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
          return tokens.includes(a);
        }
        return text.includes(a);
      });
    }
    if (i.kind === "icon") {
      const key = norm(i.iconId ?? i.src ?? "");
      return key.length > 0 && ansA.includes(key);
    }
    return ansA.includes(norm(i.color));
  });
}

// World units: [left, bottom, right, top] — sits safely to the RIGHT of the teacher (x = -0.84)
const ZONES: Record<Zone, [number, number, number, number]> = {
  title: [-0.1, 2.11, 1.24, 2.31],
  main: [-0.1, 1.52, 1.24, 2.07],
  note: [-0.1, 1.24, 0.82, 1.48],
  badge: [0.86, 1.24, 1.24, 1.48],
};
const AREA = { left: -0.14, bottom: 1.2, width: 1.42, height: 1.15 };
const PX = { w: 1024, h: 832 };
const FONT = '"Noto Sans Devanagari", "Segoe UI", system-ui, sans-serif';

function rect(zone: Zone) {
  const [l, b, r, t] = ZONES[zone];
  const sx = PX.w / AREA.width;
  const sy = PX.h / AREA.height;
  return {
    x: (l - AREA.left) * sx,
    y: (AREA.bottom + AREA.height - t) * sy,
    w: (r - l) * sx,
    h: (t - b) * sy,
  };
}

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadCachedImage(key: string, url: string): Promise<HTMLImageElement | null> {
  let p = imageCache.get(key);
  if (!p) {
    p = new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
    imageCache.set(key, p);
  }
  return p;
}

function loadBoardIcon(item: Extract<BoardItem, { kind: "icon" }>): Promise<HTMLImageElement | null> {
  if (item.iconId && OPTION_ICONS[item.iconId]) {
    const { w, h, b } = OPTION_ICONS[item.iconId];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${b}</svg>`;
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    return loadCachedImage(`fluent:${item.iconId}`, dataUrl);
  }
  if (item.src) {
    return loadCachedImage(`src:${item.src}`, item.src);
  }
  return Promise.resolve(null);
}

function drawRoundedRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

export function BoardView({ items }: { items: BoardItem[] }) {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = PX.w;
    c.height = PX.h;
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return { canvas: c, texture: t };
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [images] = await Promise.all([
        Promise.all(items.map((i) => (i.kind === "icon" ? loadBoardIcon(i) : null))),
        document.fonts?.load?.(`80px ${FONT}`, "क").catch(() => []) ?? Promise.resolve([]),
      ]);
      if (cancelled) return;

      const g = canvas.getContext("2d");
      if (!g) return;
      g.clearRect(0, 0, PX.w, PX.h);

      for (const zone of Object.keys(ZONES) as Zone[]) {
        const list = items.map((item, n) => ({ item, n })).filter((e) => e.item.zone === zone);
        if (list.length === 0) continue;
        const r = rect(zone);

        list.forEach(({ item, n }, k) => {
          const w = r.w / list.length;
          const cx = r.x + w * (k + 0.5);
          const cy = r.y + r.h / 2;
          const size = Math.min(w, r.h) * 0.84;

          if (item.kind === "text") {
            if (item.bg || zone === "badge") {
              const padX = 16;
              const pillW = Math.min(w - 6, w * 0.94 + padX);
              const pillH = r.h * 0.86;
              drawRoundedRect(g, cx - pillW / 2, cy - pillH / 2, pillW, pillH, pillH / 2);
              g.fillStyle = item.bg ?? "#059669";
              g.fill();
              g.lineWidth = 5;
              g.strokeStyle = "rgba(255,255,255,0.65)";
              g.stroke();
            }
            const fontSize = Math.round(r.h * (zone === "main" ? 0.56 : 0.54));
            g.font = `900 ${fontSize}px ${FONT}`;
            g.fillStyle = item.color ?? "#fffbea";
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillText(item.text, cx, cy + 2, w * 0.92);
          } else if (item.kind === "swatch") {
            const radius = size / 2;
            g.fillStyle = item.color;
            g.beginPath();
            g.arc(cx, cy, radius, 0, Math.PI * 2);
            g.fill();
            // High-contrast chalk ring so white/dark colors stay crisp on the green board
            g.lineWidth = 10;
            g.strokeStyle = "rgba(255,255,255,0.92)";
            g.stroke();
            if (item.label) {
              g.font = `900 ${Math.round(radius * 0.55)}px ${FONT}`;
              g.fillStyle = item.color.toLowerCase() === "#f8fafc" || item.color.toLowerCase() === "#facc15" ? "#0f172a" : "#ffffff";
              g.textAlign = "center";
              g.textBaseline = "middle";
              g.fillText(item.label, cx, cy + 2, radius * 1.6);
            }
          } else if (images[n]) {
            g.drawImage(images[n]!, cx - size / 2, cy - size / 2, size, size);
          }
        });
      }
      texture.needsUpdate = true;
    })();
    return () => {
      cancelled = true;
    };
  }, [items, canvas, texture]);

  if (items.length === 0) return null;

  return (
    // z = -1.465 sits cleanly in front of the green board plane (-1.475) and behind 3D tally sticks (-1.40)
    <mesh position={[0.57, 1.775, -1.465]}>
      <planeGeometry args={[AREA.width, AREA.height]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  );
}
