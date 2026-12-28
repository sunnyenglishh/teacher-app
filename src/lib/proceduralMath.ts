import type { DifficultyLevel, MathQuestion } from "@/store/gameStore";

/**
 * Procedural Math Question Generator (300-Level Roadmap foundation).
 * - Uses deterministic seed support so level challenges can be reproduced cleanly.
 * - Strictly ensures 4 unique positive integer options with answer included.
 * - Note: Wire into live quiz audio only after spoken question/number clips (0..100)
 *   are merged via tools/merge_audio_batch.mjs so every prompt has pure Maya 2 audio.
 */

export type MathOp = "add" | "sub" | "mul";

export interface ProceduralMathSpec {
  id: number;
  difficulty: DifficultyLevel;
  op: MathOp;
  a: number;
  b: number;
  answer: number;
  options: string[];
  question: MathQuestion;
}

function makeRng(seed?: number): () => number {
  if (typeof seed !== "number" || !Number.isFinite(seed)) {
    return () => {
      if (typeof crypto !== "undefined" && crypto.getRandomValues) {
        const buf = new Uint32Array(1);
        crypto.getRandomValues(buf);
        return buf[0] / 0x100000000;
      }
      return Math.random();
    };
  }
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function buildOptions(answer: number, rng: () => number): string[] {
  const set = new Set<number>([answer]);
  const offsets = [-3, -2, -1, 1, 2, 3, 4, -4, 5];
  while (set.size < 4) {
    const d = offsets[randInt(rng, 0, offsets.length - 1)];
    const candidate = answer + d;
    if (candidate >= 1 && candidate <= 100) set.add(candidate);
  }
  const arr = Array.from(set);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(rng, 0, i);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.map(String);
}

export function generateProceduralMathQuestion(
  difficulty: DifficultyLevel,
  id: number,
  seed?: number,
  allowedAnswers?: ReadonlySet<number>
): ProceduralMathSpec {
  const rng = makeRng(seed);
  const ops: MathOp[] =
    difficulty === "easy"
      ? ["add"]
      : difficulty === "medium"
        ? ["add", "sub"]
        : ["add", "sub", "mul"];

  for (let attempt = 0; attempt < 60; attempt++) {
    const op = ops[randInt(rng, 0, ops.length - 1)];
    let a = 1;
    let b = 1;
    let answer = 2;
    let symbol = "+";

    if (op === "add") {
      if (difficulty === "easy") {
        a = randInt(rng, 1, 5);
        b = randInt(rng, 1, Math.max(1, 10 - a));
      } else if (difficulty === "medium") {
        a = randInt(rng, 4, 15);
        b = randInt(rng, 2, Math.max(2, 20 - a));
      } else {
        a = randInt(rng, 10, 40);
        b = randInt(rng, 5, Math.min(45, 95 - a));
      }
      answer = a + b;
      symbol = "+";
    } else if (op === "sub") {
      if (difficulty === "medium") {
        a = randInt(rng, 5, 20);
        b = randInt(rng, 1, a - 1);
      } else {
        a = randInt(rng, 15, 75);
        b = randInt(rng, 4, Math.min(35, a - 1));
      }
      answer = a - b;
      symbol = "−";
    } else {
      a = randInt(rng, 2, 10);
      b = randInt(rng, 2, 10);
      answer = a * b;
      symbol = "×";
    }

    if (allowedAnswers && !allowedAnswers.has(answer)) continue;

    const options = buildOptions(answer, rng);
    const prompt = `${a} ${symbol} ${b} = ?`;
    return {
      id,
      difficulty,
      op,
      a,
      b,
      answer,
      options,
      question: {
        id,
        category: "math",
        difficulty,
        prompt,
        promptEn: prompt,
        a: op === "add" ? a : undefined,
        b: op === "add" ? b : undefined,
        options,
        optionsEn: [...options],
        answer: String(answer),
      },
    };
  }

  // Guaranteed safe fallback (always fits 1..10 Easy audio!)
  const options = ["2", "3", "4", "5"];
  return {
    id,
    difficulty,
    op: "add",
    a: 2,
    b: 1,
    answer: 3,
    options,
    question: {
      id,
      category: "math",
      difficulty,
      prompt: "2 + 1 = ?",
      promptEn: "2 + 1 = ?",
      a: 2,
      b: 1,
      options,
      optionsEn: [...options],
      answer: "3",
    },
  };
}
