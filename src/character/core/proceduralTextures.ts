import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three/webgpu";

/**
 * Deterministic lightweight PRNG so procedural textures are crisp and consistent across reloads.
 */
function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor = true
): CanvasTexture {
  const tex = new CanvasTexture(canvas);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export interface EnvironmentTexturePack {
  bark: CanvasTexture;
  thatch: CanvasTexture;
  foliage: CanvasTexture;
  sandstone: CanvasTexture;
  grass: CanvasTexture;
  woodPlank: CanvasTexture;
  chalkboard: CanvasTexture;
  wallPlaster: CanvasTexture;
  dispose: () => void;
}

/**
 * Generates a lightweight cached pack of procedural 256×256 environment textures
 * (zero network requests, WebGPU + WebGL 2 compatible, cleanly disposed on unmount).
 */
export function createEnvironmentTexturePack(
  texSize: 128 | 256 = 256
): EnvironmentTexturePack {
  const size = texSize;

  // 1. Tree bark & wooden pillar grain
  const barkCanvas = document.createElement("canvas");
  barkCanvas.width = size;
  barkCanvas.height = size;
  {
    const ctx = barkCanvas.getContext("2d")!;
    const rand = seededRandom(101);
    ctx.fillStyle = "#5c3419";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 180; i++) {
      const x = rand() * size;
      const w = 1.5 + rand() * 5;
      const shade = rand();
      ctx.fillStyle =
        shade > 0.65
          ? `rgba(120, 72, 38, ${0.28 + rand() * 0.35})`
          : `rgba(42, 22, 10, ${0.32 + rand() * 0.4})`;
      ctx.fillRect(x, 0, w, size);
    }
    for (let i = 0; i < 90; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = `rgba(30, 14, 6, ${0.22 + rand() * 0.25})`;
      ctx.fillRect(x, y, 2 + rand() * 3, 18 + rand() * 44);
    }
  }
  const bark = finalizeTexture(barkCanvas, 1.5, 2.2);

  // 2. Layered golden-brown thatched roof (कुटिया)
  const thatchCanvas = document.createElement("canvas");
  thatchCanvas.width = size;
  thatchCanvas.height = size;
  {
    const ctx = thatchCanvas.getContext("2d")!;
    const rand = seededRandom(202);
    ctx.fillStyle = "#8a4b14";
    ctx.fillRect(0, 0, size, size);
    for (let row = 0; row < 10; row++) {
      const y0 = row * (size / 10);
      ctx.fillStyle = "rgba(48, 22, 6, 0.35)";
      ctx.fillRect(0, y0, size, 4);
      for (let s = 0; s < 140; s++) {
        const x = rand() * size;
        const h = size / 10 + rand() * 10;
        const c = rand();
        ctx.strokeStyle =
          c > 0.6
            ? `rgba(217, 152, 62, ${0.42 + rand() * 0.35})`
            : c > 0.25
              ? `rgba(154, 88, 24, ${0.45 + rand() * 0.35})`
              : `rgba(82, 42, 12, ${0.45 + rand() * 0.3})`;
        ctx.lineWidth = 1.2 + rand() * 1.8;
        ctx.beginPath();
        ctx.moveTo(x, y0 + rand() * 4);
        ctx.lineTo(x + (rand() - 0.5) * 6, y0 + h);
        ctx.stroke();
      }
    }
  }
  const thatch = finalizeTexture(thatchCanvas, 3, 2);

  // 3. Lush dappled leaf canopy foliage
  const foliageCanvas = document.createElement("canvas");
  foliageCanvas.width = size;
  foliageCanvas.height = size;
  {
    const ctx = foliageCanvas.getContext("2d")!;
    const rand = seededRandom(303);
    ctx.fillStyle = "#16592b";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 4 + rand() * 10;
      const c = rand();
      ctx.fillStyle =
        c > 0.72
          ? `rgba(74, 178, 72, ${0.42 + rand() * 0.35})`
          : c > 0.32
            ? `rgba(28, 122, 52, ${0.5 + rand() * 0.3})`
            : `rgba(12, 62, 28, ${0.52 + rand() * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.65, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const foliage = finalizeTexture(foliageCanvas, 2, 2);

  // 4. Warm mud-plaster / sandstone wall & plinth
  const sandstoneCanvas = document.createElement("canvas");
  sandstoneCanvas.width = size;
  sandstoneCanvas.height = size;
  {
    const ctx = sandstoneCanvas.getContext("2d")!;
    const rand = seededRandom(404);
    ctx.fillStyle = "#d9ad6c";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 2 + rand() * 14;
      ctx.fillStyle =
        rand() > 0.5
          ? `rgba(242, 208, 152, ${0.06 + rand() * 0.08})`
          : `rgba(146, 94, 42, ${0.06 + rand() * 0.09})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle plaster streaks
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = `rgba(120, 72, 28, ${0.04 + rand() * 0.06})`;
      ctx.fillRect(rand() * size, rand() * size, 30 + rand() * 80, 1 + rand() * 2);
    }
  }
  const sandstone = finalizeTexture(sandstoneCanvas, 2.2, 1.4);

  // 5. Lush sunlit meadow grass
  const grassCanvas = document.createElement("canvas");
  grassCanvas.width = size;
  grassCanvas.height = size;
  {
    const ctx = grassCanvas.getContext("2d")!;
    const rand = seededRandom(505);
    ctx.fillStyle = "#2f7a38";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1100; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 3 + rand() * 10;
      ctx.fillStyle =
        rand() > 0.5
          ? `rgba(76, 156, 56, ${0.14 + rand() * 0.16})`
          : `rgba(24, 82, 32, ${0.16 + rand() * 0.18})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.strokeStyle =
        rand() > 0.45
          ? `rgba(110, 188, 68, ${0.3 + rand() * 0.3})`
          : `rgba(22, 68, 28, ${0.3 + rand() * 0.3})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 4, y - 4 - rand() * 6);
      ctx.stroke();
    }
  }
  const grass = finalizeTexture(grassCanvas, 9, 8);

  // 6. Warm polished wooden planks (Lab & Classroom floor/desk)
  const woodCanvas = document.createElement("canvas");
  woodCanvas.width = size;
  woodCanvas.height = size;
  {
    const ctx = woodCanvas.getContext("2d")!;
    const rand = seededRandom(606);
    const plankCount = 4;
    const ph = size / plankCount;
    for (let p = 0; p < plankCount; p++) {
      const y0 = p * ph;
      const baseR = 112 + Math.round((rand() - 0.5) * 24);
      const baseG = 62 + Math.round((rand() - 0.5) * 16);
      const baseB = 28 + Math.round((rand() - 0.5) * 10);
      ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      ctx.fillRect(0, y0, size, ph);
      for (let g = 0; g < 38; g++) {
        ctx.strokeStyle =
          rand() > 0.45
            ? `rgba(58, 28, 10, ${0.14 + rand() * 0.16})`
            : `rgba(176, 118, 62, ${0.1 + rand() * 0.12})`;
        ctx.lineWidth = 0.8 + rand() * 1.4;
        ctx.beginPath();
        const gy = y0 + rand() * ph;
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(
          size * 0.3,
          gy + (rand() - 0.5) * 6,
          size * 0.7,
          gy + (rand() - 0.5) * 6,
          size,
          gy
        );
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(32, 14, 4, 0.55)";
      ctx.fillRect(0, y0, size, 2.5);
    }
  }
  const woodPlank = finalizeTexture(woodCanvas, 5, 5);

  // 7. Authentic matte green slate chalkboard with soft chalk dust
  const chalkCanvas = document.createElement("canvas");
  chalkCanvas.width = size;
  chalkCanvas.height = size;
  {
    const ctx = chalkCanvas.getContext("2d")!;
    const rand = seededRandom(707);
    ctx.fillStyle = "#163b28";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 180; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = `rgba(220, 238, 224, ${0.015 + rand() * 0.032})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 14 + rand() * 34, 8 + rand() * 20, rand() * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const chalkboard = finalizeTexture(chalkCanvas, 1, 1);

  // 8. Soft matte plaster wall
  const plasterCanvas = document.createElement("canvas");
  plasterCanvas.width = size;
  plasterCanvas.height = size;
  {
    const ctx = plasterCanvas.getContext("2d")!;
    const rand = seededRandom(808);
    ctx.fillStyle = "#e8dcc4";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle =
        rand() > 0.5
          ? `rgba(255, 248, 232, ${0.05 + rand() * 0.08})`
          : `rgba(170, 146, 112, ${0.04 + rand() * 0.07})`;
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, 3 + rand() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const wallPlaster = finalizeTexture(plasterCanvas, 3, 2);

  return {
    bark,
    thatch,
    foliage,
    sandstone,
    grass,
    woodPlank,
    chalkboard,
    wallPlaster,
    dispose: () => {
      bark.dispose();
      thatch.dispose();
      foliage.dispose();
      sandstone.dispose();
      grass.dispose();
      woodPlank.dispose();
      chalkboard.dispose();
      wallPlaster.dispose();
    },
  };
}
