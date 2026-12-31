import {
  CanvasTexture,
  Color,
  MeshPhysicalNodeMaterial,
  MeshStandardNodeMaterial,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  Mesh,
  PlaneGeometry,
  MeshBasicMaterial,
  BoxGeometry,
  DoubleSide,
  SRGBColorSpace,
  type Material,
  type Object3D,
  type WebGPURenderer,
} from "three/webgpu";
import {
  color,
  cos,
  dot,
  float,
  normalView,
  oneMinus,
  positionLocal,
  positionViewDirection,
  pow,
  saturate,
  sin,
} from "three/tsl";
import type { CharacterId } from "./types";

export interface EnhancedMaterialBundle {
  /** Live skin materials so angry flush tint animates smoothly without cloning per frame. */
  skinMaterials: MeshStandardNodeMaterial[];
  /** All newly created node materials for proper disposal on character switch. */
  ownedMaterials: Set<Material>;
  /** All procedurally generated canvas textures for proper disposal on character switch. */
  ownedTextures: Set<CanvasTexture>;
  /** Fade opacity support (0..1) for smooth active-character entrance. */
  setFadeOpacity: (opacity: number) => void;
}

interface TeacherLookConfig {
  skinHex: string;
  skinRimHex: string;
  skinRimStrength: number;
  skinRoughness: number;
  cheekHex: string;
  cheekRimHex: string;
  cheekRimStrength: number;
  eyeSparkleHex: string;
  eyeSparkleStrength: number;
  irisHex: string;
  irisRimHex: string;
  fabricWeaveKind: "twill" | "khadi" | "wool";
  fabricRimStrength: number;
  fabricRimTintHex: string;
  hairHex: string;
  hairRimHex: string;
  hairRimStrength: number;
  glassHex: string;
  glassMetalness: number;
  glassRoughness: number;
  metalLuster: number;
}

/**
 * Distinct handcrafted Pixar-grade realism palettes per teacher.
 * Deepened albedos compensate for ACES Filmic highlights so characters never look chalky/washed-out
 * while preserving every teacher's original cartoon identity.
 */
const TEACHER_LOOKS: Record<CharacterId, TeacherLookConfig> = {
  scientist: {
    skinHex: "#e3a67d",
    skinRimHex: "#f59e6b",
    skinRimStrength: 0.11,
    skinRoughness: 0.56,
    cheekHex: "#df8a7e",
    cheekRimHex: "#f43f5e",
    cheekRimStrength: 0.13,
    eyeSparkleHex: "#e0f2fe",
    eyeSparkleStrength: 0.16,
    irisHex: "#5f432c",
    irisRimHex: "#b07d4f",
    fabricWeaveKind: "twill",
    fabricRimStrength: 0.08,
    fabricRimTintHex: "#bae6fd",
    hairHex: "#d3dce6", // realistic silver-white with strand contrast (not flat #fff)
    hairRimHex: "#f1f5f9",
    hairRimStrength: 0.12,
    glassHex: "#475569", // brushed titanium frame
    glassMetalness: 0.90,
    glassRoughness: 0.18,
    metalLuster: 0.78,
  },
  aryabhata: {
    skinHex: "#c28056", // rich warm Indian golden-brown skin
    skinRimHex: "#ea9a48",
    skinRimStrength: 0.12,
    skinRoughness: 0.58,
    cheekHex: "#b86b52",
    cheekRimHex: "#d97742",
    cheekRimStrength: 0.11,
    eyeSparkleHex: "#fff7dc",
    eyeSparkleStrength: 0.15,
    irisHex: "#473120", // deep warm brown iris
    irisRimHex: "#9b6b3b",
    fabricWeaveKind: "khadi",
    fabricRimStrength: 0.09,
    fabricRimTintHex: "#f5cb78",
    hairHex: "#1c1512", // deep espresso-black hair/beard/mustache (not washed gray!)
    hairRimHex: "#6e4e35",
    hairRimStrength: 0.14,
    glassHex: "#d49b2c",
    glassMetalness: 0.88,
    glassRoughness: 0.22,
    metalLuster: 0.92, // rich antique hammered gold
  },
  danda_sir: {
    skinHex: "#cc8a5e", // healthy warm wheatish-tan Indian skin
    skinRimHex: "#e6924d",
    skinRimStrength: 0.11,
    skinRoughness: 0.56,
    cheekHex: "#c77463",
    cheekRimHex: "#e11d48",
    cheekRimStrength: 0.13,
    eyeSparkleHex: "#fffbeb",
    eyeSparkleStrength: 0.15,
    irisHex: "#4f3622",
    irisRimHex: "#a16e3c",
    fabricWeaveKind: "wool",
    fabricRimStrength: 0.08,
    fabricRimTintHex: "#fed7aa",
    hairHex: "#1e1918", // glossy rich dark hair
    hairRimHex: "#5c4d45",
    hairRimStrength: 0.13,
    glassHex: "#d49b2c", // gleaming antique gold spectacles
    glassMetalness: 0.92,
    glassRoughness: 0.18,
    metalLuster: 0.88, // polished brass buttons
  },
  meethi_madam: {
    skinHex: "#e6ae88",
    skinRimHex: "#f472b6",
    skinRimStrength: 0.12,
    skinRoughness: 0.52,
    cheekHex: "#e58989",
    cheekRimHex: "#ec4899",
    cheekRimStrength: 0.14,
    eyeSparkleHex: "#fff1f2",
    eyeSparkleStrength: 0.18,
    irisHex: "#472c1a",
    irisRimHex: "#9b6b3b",
    fabricWeaveKind: "twill",
    fabricRimStrength: 0.10,
    fabricRimTintHex: "#fbcfe8",
    hairHex: "#141014",
    hairRimHex: "#4b3845",
    hairRimStrength: 0.13,
    glassHex: "#eab308",
    glassMetalness: 0.85,
    glassRoughness: 0.20,
    metalLuster: 0.92,
  },
  gappu_robot: {
    skinHex: "#f8fafc",
    skinRimHex: "#38bdf8",
    skinRimStrength: 0.14,
    skinRoughness: 0.22,
    cheekHex: "#38bdf8",
    cheekRimHex: "#0ea5e9",
    cheekRimStrength: 0.10,
    eyeSparkleHex: "#e0f2fe",
    eyeSparkleStrength: 0.22,
    irisHex: "#0ea5e9",
    irisRimHex: "#38bdf8",
    fabricWeaveKind: "twill",
    fabricRimStrength: 0.09,
    fabricRimTintHex: "#bae6fd",
    hairHex: "#0284c7",
    hairRimHex: "#38bdf8",
    hairRimStrength: 0.14,
    glassHex: "#94a3b8",
    glassMetalness: 0.88,
    glassRoughness: 0.18,
    metalLuster: 0.92,
  },
  guddi: {
    skinHex: "#A9C4E2",
    skinRimHex: "#D5E3F3",
    skinRimStrength: 0.12,
    skinRoughness: 0.62,
    cheekHex: "#F28FA0",
    cheekRimHex: "#F7B6C2",
    cheekRimStrength: 0.10,
    eyeSparkleHex: "#FFFFFF",
    eyeSparkleStrength: 0.24,
    irisHex: "#2B2342",
    irisRimHex: "#4F6789",
    fabricWeaveKind: "twill",
    fabricRimStrength: 0.08,
    fabricRimTintHex: "#FFF1C7",
    hairHex: "#4CAF50",
    hairRimHex: "#8FD16A",
    hairRimStrength: 0.10,
    glassHex: "#94a3b8",
    glassMetalness: 0.0,
    glassRoughness: 0.55,
    metalLuster: 0.0,
  },
  sheru: {
    skinHex: "#f4b860",
    skinRimHex: "#fde68a",
    skinRimStrength: 0.14,
    skinRoughness: 0.56,
    cheekHex: "#f59e8b",
    cheekRimHex: "#fca5a5",
    cheekRimStrength: 0.10,
    eyeSparkleHex: "#fffbeb",
    eyeSparkleStrength: 0.24,
    irisHex: "#5c3317",
    irisRimHex: "#b45309",
    fabricWeaveKind: "khadi",
    fabricRimStrength: 0.10,
    fabricRimTintHex: "#fef3c7",
    hairHex: "#d97706",
    hairRimHex: "#fbbf24",
    hairRimStrength: 0.16,
    glassHex: "#0f766e",
    glassMetalness: 0.35,
    glassRoughness: 0.18,
    metalLuster: 0.55,
  },
};

function makeGrayscaleCanvas(
  size: number,
  sample: (x: number, y: number) => number,
  repeat: number
): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const d = img.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const byte = Math.max(0, Math.min(255, Math.round(sample(x, y))));
        const idx = (y * size + x) * 4;
        d[idx] = byte;
        d[idx + 1] = byte;
        d[idx + 2] = byte;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new CanvasTexture(canvas);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.needsUpdate = true;
  return tex;
}

const SHARED_FABRIC_MAPS = new Map<
  TeacherLookConfig["fabricWeaveKind"],
  { roughness: CanvasTexture; bump: CanvasTexture }
>();
const SHARED_SKIN_MAPS = new Map<
  number,
  { roughness: CanvasTexture; bump: CanvasTexture }
>();
let sharedHairMaps: { bump: CanvasTexture; roughness: CanvasTexture } | null = null;

/**
 * Returns globally cached weave roughness + bump maps (zero allocation on teacher switches!).
 */
function getFabricMaps(kind: TeacherLookConfig["fabricWeaveKind"]): {
  roughness: CanvasTexture;
  bump: CanvasTexture;
} {
  const cached = SHARED_FABRIC_MAPS.get(kind);
  if (cached) return cached;
  const roughness = makeGrayscaleCanvas(
    128,
    (x, y) => {
      if (kind === "twill") {
        const diag = (x + y) % 6 < 3 ? 18 : -14;
        const micro = (((x * 17 + y * 31) % 13) - 6) * 1.8;
        return 214 + diag + micro;
      }
      if (kind === "khadi") {
        const warp = Math.sin(x * 1.05) * 18 + Math.sin(x * 0.27 + y * 0.11) * 12;
        const weft = Math.sin(y * 1.12) * 16;
        return 224 + warp + weft;
      }
      const checker = ((x >> 2) + (y >> 2)) & 1 ? 22 : -18;
      const grain = (((x * 23) ^ (y * 19)) % 17) - 8;
      return 218 + checker + grain * 1.8;
    },
    kind === "khadi" ? 5 : 6
  );

  const bump = makeGrayscaleCanvas(
    128,
    (x, y) => {
      if (kind === "twill") {
        return 128 + (((x + y) % 6) < 3 ? 42 : -36) + Math.sin(x * 0.8) * 14;
      }
      if (kind === "khadi") {
        return 128 + Math.sin(x * 1.1) * 48 + Math.sin(y * 1.2) * 42;
      }
      return 128 + (((x >> 2) + (y >> 2)) & 1 ? 48 : -44) + Math.sin(y * 0.9) * 18;
    },
    kind === "khadi" ? 5 : 6
  );

  const bundle = { roughness, bump };
  SHARED_FABRIC_MAPS.set(kind, bundle);
  return bundle;
}

/**
 * Returns globally cached micro-pore skin roughness + bump maps (zero allocation on teacher switches!).
 */
function getSkinMaps(baseLevel: number): {
  roughness: CanvasTexture;
  bump: CanvasTexture;
} {
  const center = Math.round(Math.max(125, Math.min(185, baseLevel * 255)));
  const cached = SHARED_SKIN_MAPS.get(center);
  if (cached) return cached;
  const roughness = makeGrayscaleCanvas(
    128,
    (x, y) => {
      const wave = Math.sin(x * 0.28) * Math.cos(y * 0.31) * 11;
      const pore = (((x * 37 + y * 17) % 13) - 6) * 2.2;
      return center + wave + pore;
    },
    3
  );
  const bump = makeGrayscaleCanvas(
    128,
    (x, y) => {
      const micro = (((x * 41 + y * 29) % 19) - 9) * 2.8;
      const soft = Math.sin(x * 0.4) * Math.cos(y * 0.42) * 12;
      return 128 + micro + soft;
    },
    4
  );
  const bundle = { roughness, bump };
  SHARED_SKIN_MAPS.set(center, bundle);
  return bundle;
}

/**
 * Returns globally cached fine strand bump + roughness variation for hair, mustache, and beard.
 */
function getHairMaps(): { bump: CanvasTexture; roughness: CanvasTexture } {
  if (sharedHairMaps) return sharedHairMaps;
  const bump = makeGrayscaleCanvas(
    128,
    (x, y) => {
      const primary = Math.sin(x * 1.85 + Math.sin(y * 0.14) * 2.2) * 58;
      const fine = Math.sin(x * 4.2 + y * 0.08) * 24;
      return 128 + primary + fine;
    },
    4
  );
  const roughness = makeGrayscaleCanvas(
    128,
    (x, y) => 148 + Math.sin(x * 1.7 + Math.sin(y * 0.12) * 2.0) * 34,
    4
  );
  sharedHairMaps = { bump, roughness };
  return sharedHairMaps;
}

export interface EnhanceMaterialOptions {
  /** Uses lighter MeshStandardNodeMaterial on garments/mouth/shoes for smooth FPS on budget phones. */
  liteMaterials?: boolean;
}

/**
 * Programmatically upgrades read-only GLB materials to rich Pixar-style Three.js TSL node materials
 * with deepened albedos, seamless 3D procedural grain/weave/strands, bump maps, glossy eyes,
 * and restrained subsurface edge glow (works identically on WebGPU and WebGL 2 fallback!).
 */
export function enhanceCharacterMaterials(
  root: Object3D,
  characterId: CharacterId = "scientist",
  options: EnhanceMaterialOptions = {}
): EnhancedMaterialBundle {
  const lite = Boolean(options.liteMaterials);
  const look = TEACHER_LOOKS[characterId] ?? TEACHER_LOOKS.scientist;
  const skinMaterials: MeshStandardNodeMaterial[] = [];
  const ownedMaterials = new Set<Material>();
  // Shared module-level textures are cached across switches (never re-created or prematurely disposed)
  const ownedTextures = new Set<CanvasTexture>();
  const matCache = new Map<Material, Material>();
  const originalOpacity = new Map<Material, number>();

  const fabricMaps = getFabricMaps(look.fabricWeaveKind);
  const skinMaps = getSkinMaps(look.skinRoughness);
  const hairMaps = getHairMaps();

  // Seamless object-space 3D procedural signals (zero UV seams or pole pinching!)
  const p = positionLocal;
  const weave3D = sin(p.x.mul(95.0))
    .mul(cos(p.y.mul(95.0)))
    .mul(0.045)
    .add(sin(p.z.mul(130.0).add(p.y.mul(80.0))).mul(0.025))
    .add(1.0);
  const hairStrand3D = sin(p.x.mul(120.0).add(sin(p.y.mul(22.0)).mul(1.8)))
    .mul(0.11)
    .add(sin(p.z.mul(140.0).add(p.y.mul(18.0))).mul(0.07))
    .add(1.0);
  const woodGrain3D = sin(p.y.mul(14.0).add(sin(p.x.mul(32.0).add(p.z.mul(28.0))).mul(2.4)))
    .mul(0.14)
    .add(0.95);
  // Subtle vertical sculpted shading so lower surfaces sit warmly in soft shadow
  const softSculptAO = normalView.y.mul(0.09).add(0.95).clamp(0.84, 1.06);

  const getOrCreateEnhanced = (srcMat: Material): Material => {
    const existing = matCache.get(srcMat);
    if (existing) return existing;

    const src = srcMat as unknown as {
      name?: string;
      color?: Color;
      metalness?: number;
      map?: unknown;
      normalMap?: unknown;
      roughnessMap?: unknown;
      metalnessMap?: unknown;
      transparent?: boolean;
      opacity?: number;
      side?: number;
      vertexColors?: boolean;
    };

    const name = src.name ?? "";
    const baseColor = src.color ? src.color.clone() : new Color("#e2e8f0");
    const baseMetal = typeof src.metalness === "number" ? src.metalness : 0.0;
    const baseOpacity = typeof src.opacity === "number" ? src.opacity : 1.0;

    // Restrained Fresnel rim term (grazing angles only — prevents front chalkiness)
    const fresnelRim = pow(
      oneMinus(saturate(dot(normalView, positionViewDirection))),
      float(3.4)
    );

    let out: MeshStandardNodeMaterial | MeshPhysicalNodeMaterial;

    if (name === "Skin") {
      // Keep mat.color mutable so LabScene3D smoothly animates warm normal <-> angry flush!
      const mat = new MeshStandardNodeMaterial();
      mat.name = name;
      mat.color = new Color(look.skinHex);
      mat.roughness = 1.0;
      mat.roughnessMap = skinMaps.roughness;
      mat.bumpMap = skinMaps.bump;
      mat.bumpScale = 0.008;
      mat.metalness = 0.0;
      mat.envMapIntensity = 0.42;

      // Subtle warm subsurface bounce ONLY at the grazing edge
      mat.emissiveNode = color(look.skinRimHex)
        .mul(fresnelRim)
        .mul(float(look.skinRimStrength));

      out = mat;
      skinMaterials.push(mat);
    } else if (name === "Cheek") {
      const mat = new MeshStandardNodeMaterial();
      mat.name = name;
      mat.color = new Color(look.cheekHex);
      mat.roughness = 1.0;
      mat.roughnessMap = skinMaps.roughness;
      mat.bumpMap = skinMaps.bump;
      mat.bumpScale = 0.006;
      mat.metalness = 0.0;
      mat.envMapIntensity = 0.35;
      mat.emissiveNode = color(look.cheekRimHex)
        .mul(fresnelRim)
        .mul(float(look.cheekRimStrength));
      out = mat;
    } else if (name === "EyeWhite") {
      const mat = new MeshPhysicalNodeMaterial();
      mat.name = name;
      mat.color = new Color("#ebe8e0"); // natural off-white sclera (never glowing harsh #fff)
      mat.roughness = 0.08;
      mat.metalness = 0.0;
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.03;
      mat.envMapIntensity = 0.95;
      mat.colorNode = color("#ebe8e0").mul(softSculptAO);
      out = mat;
    } else if (name === "Iris") {
      // Deep warm amber/brown radial iris with dark limbal edge + glossy cornea clearcoat
      const mat = new MeshPhysicalNodeMaterial();
      mat.name = name;
      mat.color = new Color(look.irisHex);
      mat.roughness = 0.09;
      mat.metalness = 0.0;
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.02;
      mat.envMapIntensity = 1.3;

      const irisRadial = sin(p.x.mul(160.0).add(p.y.mul(140.0))).mul(0.08).add(1.0);
      mat.colorNode = color(look.irisHex).mul(irisRadial);

      const limbalGlow = pow(
        oneMinus(saturate(dot(normalView, positionViewDirection))),
        float(2.4)
      );
      mat.emissiveNode = color(look.irisRimHex)
        .mul(limbalGlow)
        .mul(float(0.18))
        .add(color(look.eyeSparkleHex).mul(limbalGlow).mul(float(look.eyeSparkleStrength)));
      out = mat;
    } else if (name === "Pupil") {
      const mat = new MeshPhysicalNodeMaterial();
      mat.name = name;
      mat.color = new Color("#07080d"); // crisp deep obsidian pupil
      mat.roughness = 0.04;
      mat.metalness = 0.0;
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.02;
      mat.envMapIntensity = 1.2;
      out = mat;
    } else if (name === "Catchlight") {
      const mat = new MeshStandardNodeMaterial();
      mat.name = name;
      mat.color = new Color("#ffffff");
      mat.roughness = 0.0;
      mat.metalness = 0.0;
      mat.emissive = new Color(look.eyeSparkleHex);
      mat.emissiveIntensity = 1.15;
      out = mat;
    } else if (name === "Lips" || name === "Tongue" || name === "Teeth") {
      const targetHex =
        name === "Teeth" ? "#edeae1" : name === "Lips" ? "#c26c6c" : "#cf6e7e";
      const mat = lite ? new MeshStandardNodeMaterial() : new MeshPhysicalNodeMaterial();
      mat.name = name;
      mat.color = new Color(targetHex);
      mat.roughness = name === "Teeth" ? 0.16 : 0.28;
      mat.metalness = 0.0;
      if (mat instanceof MeshPhysicalNodeMaterial) {
        mat.clearcoat = name === "Teeth" ? 0.55 : 0.42;
        mat.clearcoatRoughness = 0.18;
      }
      mat.envMapIntensity = 0.72;
      out = mat;
    } else if (name === "MouthCavity") {
      const mat = new MeshStandardNodeMaterial();
      mat.name = name;
      mat.color = new Color("#471722");
      mat.roughness = 0.98;
      mat.metalness = 0.0;
      mat.envMapIntensity = 0.08;
      out = mat;
    } else if (name === "Tilak") {
      const mat = new MeshStandardNodeMaterial();
      mat.name = name;
      mat.color = new Color("#c42018"); // rich sacred kumkum vermilion
      mat.roughness = 0.62;
      mat.metalness = 0.0;
      mat.envMapIntensity = 0.25;
      out = mat;
    } else if (name === "ScholarHair" || name === "DarkHair" || name === "WhiteHair") {
      // Deep natural hair/beard/mustache with crisp 3D strand contrast + brushed bump map
      const mat = new MeshStandardNodeMaterial();
      mat.name = name;
      mat.color = new Color(look.hairHex);
      mat.roughness = 1.0;
      mat.roughnessMap = hairMaps.roughness;
      if (!lite) {
        mat.bumpMap = hairMaps.bump;
        mat.bumpScale = 0.018;
      }
      mat.metalness = 0.0;
      mat.envMapIntensity = 0.42;
      mat.colorNode = color(look.hairHex).mul(hairStrand3D).mul(softSculptAO);
      mat.emissiveNode = color(look.hairRimHex)
        .mul(fresnelRim)
        .mul(float(look.hairRimStrength));
      out = mat;
    } else if (name === "GlassFrame" || name === "GoldTrim" || name === "Button") {
      const targetHex =
        name === "GlassFrame"
          ? look.glassHex
          : name === "GoldTrim"
            ? "#d49b2c"
            : characterId === "scientist"
              ? "#64748b"
              : "#d49b2c";
      const mat = new MeshStandardNodeMaterial();
      mat.name = name;
      mat.color = new Color(targetHex);
      mat.metalness = name === "GlassFrame" ? look.glassMetalness : look.metalLuster;
      mat.roughness = name === "GlassFrame" ? look.glassRoughness : 0.22;
      mat.envMapIntensity = 1.35;
      out = mat;
    } else if (name === "PointerWood") {
      const mat = lite ? new MeshStandardNodeMaterial() : new MeshPhysicalNodeMaterial();
      mat.name = name;
      mat.color = new Color("#7c4a21");
      mat.roughness = 0.38;
      if (mat instanceof MeshPhysicalNodeMaterial) {
        mat.clearcoat = 0.42;
        mat.clearcoatRoughness = 0.22;
      }
      mat.colorNode = color("#7c4a21").mul(woodGrain3D).mul(softSculptAO);
      out = mat;
    } else if (name === "Tadpatra") {
      const mat = new MeshStandardNodeMaterial();
      mat.name = name;
      mat.color = new Color("#c9a96e");
      mat.roughness = 0.78;
      if (!lite) {
        mat.bumpMap = fabricMaps.bump;
        mat.bumpScale = 0.01;
      }
      const leafLine = sin(p.y.mul(130.0)).mul(0.08).add(0.96);
      mat.colorNode = color("#c9a96e").mul(leafLine).mul(softSculptAO);
      out = mat;
    } else if (name === "BowTie") {
      const mat = lite ? new MeshStandardNodeMaterial() : new MeshPhysicalNodeMaterial();
      mat.name = name;
      mat.color = new Color("#c42348");
      mat.roughness = 0.38;
      if (mat instanceof MeshPhysicalNodeMaterial) {
        mat.clearcoat = 0.28;
        mat.clearcoatRoughness = 0.28;
      }
      mat.colorNode = color("#c42348").mul(weave3D).mul(softSculptAO);
      out = mat;
    } else if (name === "Shoe" || name === "Sandal") {
      const targetHex = name === "Shoe" ? "#3b271c" : "#7c4a20";
      const mat = lite ? new MeshStandardNodeMaterial() : new MeshPhysicalNodeMaterial();
      mat.name = name;
      mat.color = new Color(targetHex);
      mat.roughness = name === "Shoe" ? 0.26 : 0.62;
      if (!lite) {
        mat.bumpMap = skinMaps.bump;
        mat.bumpScale = 0.012;
      }
      mat.metalness = 0.0;
      if (mat instanceof MeshPhysicalNodeMaterial) {
        mat.clearcoat = name === "Shoe" ? 0.62 : 0.06;
        mat.clearcoatRoughness = 0.2;
      }
      mat.colorNode = color(targetHex).mul(softSculptAO);
      out = mat;
    } else {
      // Richly deepened woven garments (Kurta, CreamKurta, Dhoti, SaffronShawl, NehruJacket, LabCoat, Vest, Pants)
      let garmentHex = `#${baseColor.getHexString()}`;
      let rimHex = look.fabricRimTintHex;
      let rimStrength = look.fabricRimStrength;

      if (name === "SaffronShawl") {
        garmentHex = "#d46a12"; // rich traditional saffron-amber!
        rimHex = "#f59e0b";
        rimStrength = 0.12;
      } else if (name === "CreamKurta" || name === "Dhoti") {
        garmentHex = "#dcd0b8"; // warm unbleached raw-cotton cream (holds real shadows!)
      } else if (name === "Kurta") {
        garmentHex = "#ded3bc";
      } else if (name === "LabCoat") {
        garmentHex = "#d8e1eb"; // crisp lab coat with real shadow depth
      } else if (name === "NehruJacket") {
        garmentHex = "#6b1d24"; // regal classic maroon wool jacket
        rimHex = "#c2414c";
        rimStrength = 0.10;
      } else if (name === "Vest") {
        garmentHex = "#2b5c94"; // rich academic navy-blue knit vest
        rimHex = "#60a5fa";
        rimStrength = 0.08;
      } else if (name === "Pants") {
        garmentHex = characterId === "scientist" ? "#334155" : "#3f3f46";
      }

      const mat = new MeshStandardNodeMaterial();
      mat.name = name;
      mat.color = new Color(garmentHex);
      mat.roughness = 1.0;
      mat.roughnessMap = fabricMaps.roughness;
      mat.bumpMap = fabricMaps.bump;
      mat.bumpScale = name === "NehruJacket" || name === "Vest" ? 0.018 : 0.013;
      mat.metalness = baseMetal;
      mat.envMapIntensity = 0.34;
      mat.colorNode = color(garmentHex).mul(weave3D).mul(softSculptAO);
      mat.emissiveNode = color(rimHex).mul(fresnelRim).mul(float(rimStrength));
      out = mat;
    }

    // Preserve any embedded maps or double-sided flags if future textured GLBs are dropped in
    if (src.map) out.map = src.map as MeshStandardNodeMaterial["map"];
    if (src.normalMap) out.normalMap = src.normalMap as MeshStandardNodeMaterial["normalMap"];
    if (src.roughnessMap && !out.roughnessMap) {
      out.roughnessMap = src.roughnessMap as MeshStandardNodeMaterial["roughnessMap"];
    }
    if (src.metalnessMap) out.metalnessMap = src.metalnessMap as MeshStandardNodeMaterial["metalnessMap"];
    if (src.vertexColors) out.vertexColors = true;
    if (src.side !== undefined) out.side = src.side as MeshStandardNodeMaterial["side"];

    out.transparent = Boolean(src.transparent);
    out.opacity = baseOpacity;
    originalOpacity.set(out, baseOpacity);
    matCache.set(srcMat, out);
    ownedMaterials.add(out);
    return out;
  };

  root.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => getOrCreateEnhanced(m));
    } else if (mesh.material) {
      mesh.material = getOrCreateEnhanced(mesh.material);
    }
  });

  const setFadeOpacity = (fade: number) => {
    const clamped = Math.max(0, Math.min(1, fade));
    for (const m of ownedMaterials) {
      const base = originalOpacity.get(m) ?? 1;
      const needsFade = clamped < 0.995;
      m.transparent = needsFade || base < 0.995;
      m.opacity = base * clamped;
      m.depthWrite = clamped > 0.2;
    }
  };

  return {
    skinMaterials,
    ownedMaterials,
    ownedTextures,
    setFadeOpacity,
  };
}

/**
 * Richer zero-GLSL radial contact shadow decal (anchors feet firmly to the deck/floor).
 */
export function createRadialContactShadowTexture(): CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.05,
      size / 2,
      size / 2,
      size * 0.46
    );
    grad.addColorStop(0.0, "rgba(10, 8, 14, 0.62)");
    grad.addColorStop(0.42, "rgba(10, 8, 14, 0.30)");
    grad.addColorStop(0.76, "rgba(10, 8, 14, 0.08)");
    grad.addColorStop(1.0, "rgba(10, 8, 14, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Calibrated procedural studio PMREM environment: crisp specular eye/metal highlights
 * with deeper darks so hair, folds, and shadows never wash out.
 */
export function createStudioEnvironmentMap(renderer: WebGPURenderer): {
  texture: ReturnType<PMREMGenerator["fromScene"]>["texture"];
  dispose: () => void;
} {
  const pmrem = new PMREMGenerator(renderer);
  const envScene = new Scene();
  envScene.background = new Color("#334155");

  // Warm key softbox panel (front-right 3/4) for crisp specular catchlights
  const keyPanel = new Mesh(
    new PlaneGeometry(7, 5),
    new MeshBasicMaterial({ color: new Color(2.2, 1.95, 1.55), side: DoubleSide })
  );
  keyPanel.position.set(5.5, 5, 4.5);
  keyPanel.lookAt(0, 1.2, 0);
  envScene.add(keyPanel);

  // Soft cool overhead dome strip
  const topPanel = new Mesh(
    new PlaneGeometry(10, 10),
    new MeshBasicMaterial({ color: new Color(0.75, 0.9, 1.15), side: DoubleSide })
  );
  topPanel.position.set(0, 8, 0);
  topPanel.rotation.x = Math.PI / 2;
  envScene.add(topPanel);

  // Crisp silhouette rim panel (back-left)
  const rimPanel = new Mesh(
    new PlaneGeometry(5.5, 4.5),
    new MeshBasicMaterial({ color: new Color(1.4, 1.55, 1.9), side: DoubleSide })
  );
  rimPanel.position.set(-5.5, 3.5, -5);
  rimPanel.lookAt(0, 1.2, 0);
  envScene.add(rimPanel);

  // Ground bounce box
  const floorBounce = new Mesh(
    new BoxGeometry(16, 0.2, 16),
    new MeshBasicMaterial({ color: new Color(0.28, 0.22, 0.16) })
  );
  floorBounce.position.set(0, -3, 0);
  envScene.add(floorBounce);

  const rt = pmrem.fromScene(envScene, 0.04);

  envScene.traverse((o) => {
    const m = o as Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as Material).dispose();
    }
  });
  pmrem.dispose();

  return {
    texture: rt.texture,
    dispose: () => rt.dispose(),
  };
}
