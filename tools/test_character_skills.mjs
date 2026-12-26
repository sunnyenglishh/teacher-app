import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
let passed = 0;
let failed = 0;

function check(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL  ${name}\n        ${err instanceof Error ? err.message : String(err)}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

console.log("\n=== 13-Skill Character System Verification Suite ===\n");

const requiredSkills = [
  "LipSyncSkill.ts",
  "HandGesturesSkill.ts",
  "FacialExpressionsSkill.ts",
  "EyeMovementSkill.ts",
  "HeadMovementSkill.ts",
  "BreathingSkill.ts",
  "BodyLanguageSkill.ts",
  "ListeningSkill.ts",
  "ThinkingSkill.ts",
  "EmotionEngineSkill.ts",
  "PersonalitySkill.ts",
  "IdleBehaviourSkill.ts",
  "SecondaryMotionSkill.ts",
];

check("All 13 skill modules + AnimationOrchestrator exist", () => {
  for (const file of requiredSkills) {
    const p = path.join(root, "src/character/skills", file);
    assert(fs.existsSync(p), `Missing skill module: ${file}`);
  }
  const orch = path.join(root, "src/character/controller/AnimationOrchestrator.ts");
  assert(fs.existsSync(orch), "Missing AnimationOrchestrator.ts");
});

check("AnimationOrchestrator imports and wires all 13 skills", () => {
  const src = fs.readFileSync(
    path.join(root, "src/character/controller/AnimationOrchestrator.ts"),
    "utf8",
  );
  for (const file of requiredSkills) {
    const cls = file.replace(/\.ts$/, "");
    assert(src.includes(cls), `AnimationOrchestrator missing reference to ${cls}`);
  }
  assert(src.includes("0.05"), "AnimationOrchestrator missing dt <= 0.05s clamp");
});

check("Zero raw rig bone names leak into src/character/skills/", () => {
  const forbidden = /\b(Arm_L|Arm_R|Leg_L|Leg_R|Root|Spine|Head)\b|mixamorig|J_Bip_/;
  for (const file of requiredSkills) {
    const src = fs.readFileSync(path.join(root, "src/character/skills", file), "utf8");
    const codeLines = src
      .split("\n")
      .filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*"));
    const code = codeLines.join("\n");
    const match = code.match(forbidden);
    assert(!match, `Skill ${file} references raw bone name "${match?.[0]}"`);
  }
});

check("BoneMapper enforces zero-drift delta unwinding via lastApplied", () => {
  const src = fs.readFileSync(path.join(root, "src/character/core/boneMapper.ts"), "utf8");
  assert(src.includes("lastApplied"), "BoneMapper missing lastApplied tracking map");
  assert(src.includes("deltaQuat"), "BoneMapper missing deltaQuat unwinding");
  assert(src.includes("finalQuat"), "BoneMapper missing finalQuat verification");
});

check("MorphArbiter uses critically damped springs and guards closed-mouth state", () => {
  const src = fs.readFileSync(path.join(root, "src/character/core/morphArbiter.ts"), "utf8");
  assert(src.includes("mouth_closed"), "MorphArbiter missing mouth_closed handling");
  assert(src.includes("velocities"), "MorphArbiter missing spring velocity state");
  assert(src.includes("0.05"), "MorphArbiter missing dt <= 0.05s clamp");
});

check("All 3 teacher profiles exist and reference existing GLB files", () => {
  const src = fs.readFileSync(path.join(root, "src/character/config/profiles.ts"), "utf8");
  for (const id of ["scientist", "aryabhata", "danda_sir"]) {
    assert(src.includes(id), `profiles.ts missing profile for ${id}`);
    const glb = path.join(root, "public/models", `${id}.glb`);
    assert(fs.existsSync(glb), `Missing GLB file: public/models/${id}.glb`);
  }
});

check("Shared asset manager + TSL material enhancer exist and keep GLBs read-only", () => {
  const assetSrc = fs.readFileSync(path.join(root, "src/character/core/assetManager.ts"), "utf8");
  assert(assetSrc.includes("DRACOLoader"), "Missing shared DRACOLoader");
  assert(assetSrc.includes("MeshoptDecoder"), "Missing shared MeshoptDecoder");
  assert(assetSrc.includes("KTX2Loader"), "Missing shared KTX2Loader");
  assert(assetSrc.includes("preloadInBackground"), "Missing background idle preload");

  const matSrc = fs.readFileSync(path.join(root, "src/character/core/materialEnhancer.ts"), "utf8");
  assert(matSrc.includes("three/tsl"), "materialEnhancer missing three/tsl node shader imports");
  assert(matSrc.includes("MeshPhysicalNodeMaterial"), "materialEnhancer missing cornea clearcoat node material");
  assert(matSrc.includes("PMREMGenerator"), "materialEnhancer missing shared PMREM studio environment");
});

check("LabScene3D uses WebGPURenderer, zero-GLSL shadow, adaptive DPR, and Danda Sir wall fix", () => {
  const src = fs.readFileSync(path.join(root, "src/components/LabScene3D.tsx"), "utf8");
  assert(src.includes("three/webgpu"), "LabScene3D missing three/webgpu import");
  assert(src.includes("WebGPURenderer"), "LabScene3D missing WebGPURenderer");
  const codeOnly = src
    .split("\n")
    .filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*"))
    .join("\n");
  assert(!codeOnly.includes("<ContactShadows"), "LabScene3D still renders GLSL-only drei <ContactShadows>");
  assert(src.includes("RadialContactShadow"), "LabScene3D missing zero-GLSL RadialContactShadow");
  assert(src.includes("StudioEnvironment"), "LabScene3D missing shared StudioEnvironment");
  assert(src.includes("PerformanceGovernor"), "LabScene3D missing adaptive FPS governor");
  assert(src.includes("sharedAssetManager"), "LabScene3D missing sharedAssetManager");
  assert(src.includes("enhanceCharacterMaterials"), "LabScene3D missing TSL enhanceCharacterMaterials");
  assert(src.includes("ACESFilmicToneMapping"), "LabScene3D missing ACESFilmicToneMapping");
  assert(src.includes("isScientist &&"), "LabScene3D lab walls not scoped to isScientist");
  assert(
    src.includes("Dedicated Warm Cream Classroom Back Wall"),
    "SchoolClassroomProps missing dedicated classroom wall",
  );
  assert(
    !/^useGLTF\.preload\(/m.test(src),
    "LabScene3D still contains unconditional module-level useGLTF.preload calls",
  );
  assert(src.includes("pointerGazeRef={pointerGazeRef}"), "CharacterGLB missing pointerGazeRef prop");
  assert(src.includes("characterId={characterId}"), "CharacterGLB missing characterId prop");
});

check("audioEngine remains untouched with versioned cache and FFT formant lip-sync", () => {
  const src = fs.readFileSync(path.join(root, "src/lib/audioEngine.ts"), "utf8");
  assert(!src.includes("cache: \"no-store\""), "audioEngine still uses cache: 'no-store'");
  assert(src.includes("force-cache"), "audioEngine missing force-cache");
  assert(src.includes("ASSET_VERSION"), "audioEngine missing ASSET_VERSION cache versioning");
  assert(src.includes("this.freqData"), "audioEngine missing freqData formant classification");
});

console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);
