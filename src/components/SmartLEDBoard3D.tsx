"use client";

import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import smartBoardData from "../../data/smart_board_manifest.json";
import { useGameStore } from "@/store/gameStore";

interface SmartBoardEntry {
  question_id: number;
  subject: string;
  difficulty: string;
  animation_group: string;
  board_template: string;
  prompt_hi: string;
  prompt_en: string;
  correct_answer: string;
  visual_data: {
    operator?: string;
    a?: number;
    b?: number;
    swatch?: string;
    letter?: string | null;
    result: string;
    steps: string[];
    steps_en: string[];
  };
}

const BOARD_MAP = new Map<number, SmartBoardEntry>(
  (smartBoardData.questions as SmartBoardEntry[]).map((q) => [q.question_id, q])
);

function drawSmartBoardCanvas(
  entry: SmartBoardEntry,
  lang: "hi" | "en",
  showAnswer: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext("2d")!;

  // Sleek Smart LED dark slate-emerald gradient background
  const grad = ctx.createLinearGradient(0, 0, 1024, 640);
  grad.addColorStop(0, "#0f172a");
  grad.addColorStop(1, "#064e3b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 640);

  // Subtle LED grid lines
  ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
  ctx.lineWidth = 1;
  for (let x = 0; x < 1024; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 640);
    ctx.stroke();
  }
  for (let y = 0; y < 640; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Top Header Pill
  ctx.fillStyle = "rgba(245, 158, 11, 0.18)";
  ctx.fillRect(36, 28, 952, 58);
  ctx.fillStyle = "#fcd34d";
  ctx.font = "bold 28px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(
    `SMART LED BOARD • ${entry.subject.toUpperCase()} (${entry.difficulty.toUpperCase()})`,
    58,
    67
  );

  // Main Question Prompt
  const prompt = lang === "en" ? entry.prompt_en : entry.prompt_hi;
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 46px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(prompt.slice(0, 38), 512, 168);

  // Template-Specific Visual Area
  const vd = entry.visual_data;
  if (entry.board_template === "color_showcase" && vd.swatch) {
    ctx.beginPath();
    ctx.arc(512, 330, 108, 0, Math.PI * 2);
    ctx.fillStyle = vd.swatch;
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
  } else if (entry.board_template === "counting_addition" && vd.a != null && vd.b != null) {
    // Draw group A (amber dots) + group B (sky dots)
    const drawDots = (count: number, startX: number, color: string) => {
      ctx.fillStyle = color;
      for (let i = 0; i < Math.min(count, 10); i++) {
        const col = i % 5;
        const row = Math.floor(i / 5);
        ctx.beginPath();
        ctx.arc(startX + col * 58, 290 + row * 68, 22, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    drawDots(vd.a, 130, "#fbbf24");
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 64px system-ui, sans-serif";
    ctx.fillText("+", 485, 345);
    drawDots(vd.b, 575, "#38bdf8");
  } else {
    // Step-by-step cards for Hindi / English / Science
    const steps = lang === "en" ? vd.steps_en : vd.steps;
    steps.slice(0, 2).forEach((step, idx) => {
      const y = 245 + idx * 100;
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.fillRect(96, y, 832, 76);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
      ctx.lineWidth = 2;
      ctx.strokeRect(96, y, 832, 76);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 32px system-ui, sans-serif";
      ctx.fillText(step.slice(0, 44), 512, y + 49);
    });
  }

  // Highlighted Answer Banner (only shown during explanation or solved phase)
  if (showAnswer) {
    ctx.fillStyle = "#059669";
    ctx.fillRect(190, 495, 644, 92);
    ctx.strokeStyle = "#6ee7b7";
    ctx.lineWidth = 4;
    ctx.strokeRect(190, 495, 644, 92);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 46px system-ui, sans-serif";
    ctx.fillText(
      `${lang === "en" ? "Answer" : "सही जवाब"}: ${entry.correct_answer}`,
      512,
      556
    );
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 3D Smart LED Teaching Board placed beside the teacher inside the classroom.
 * Responsively adjusts scale and X-offset for narrow mobile portraits vs desktop viewports.
 */
export function SmartLEDBoard3D() {
  const { size } = useThree();
  const roundQuestions = useGameStore((s) => s.roundQuestions);
  const currentIdx = useGameStore((s) => s.currentIdx);
  const lang = useGameStore((s) => s.lang);
  const phase = useGameStore((s) => s.phase);
  const countingActive = useGameStore((s) => s.clip === "counting");

  const currentQ = roundQuestions[currentIdx];
  const entry = currentQ ? BOARD_MAP.get(currentQ.id) : undefined;
  const showAnswer = phase === "explaining" || phase === "solved" || phase === "guide";

  const texture = useMemo(() => {
    if (!entry) return null;
    return drawSmartBoardCanvas(entry, lang, showAnswer);
  }, [entry, lang, showAnswer]);

  useEffect(() => {
    return () => {
      texture?.dispose();
    };
  }, [texture]);

  // Hide during active chalk counting so the 3D tally board stays uncluttered
  if (!entry || !texture || countingActive || !showAnswer) return null;

  const isPortraitMobile = size.width < size.height;
  const boardPos: [number, number, number] = isPortraitMobile
    ? [0.58, 1.92, -0.82]
    : [1.08, 1.72, -0.78];
  const boardScale = isPortraitMobile ? 0.72 : 1.0;

  return (
    <group position={boardPos} scale={boardScale}>
      {/* Brushed Aluminum LED Bezel */}
      <mesh castShadow>
        <boxGeometry args={[1.68, 1.08, 0.06]} />
        <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.28} />
      </mesh>
      {/* Glowing LED Screen */}
      <mesh position={[0, 0, 0.035]}>
        <planeGeometry args={[1.58, 0.98]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      {/* Ambient LED edge accent */}
      <mesh position={[0, -0.56, 0.01]}>
        <boxGeometry args={[1.62, 0.03, 0.04]} />
        <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.8} />
      </mesh>
    </group>
  );
}
