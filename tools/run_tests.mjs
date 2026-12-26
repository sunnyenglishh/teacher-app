import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const questions = JSON.parse(fs.readFileSync(path.join(ROOT, "data/questions.json"), "utf-8"));
const dialogues = JSON.parse(fs.readFileSync(path.join(ROOT, "data/dialogues.json"), "utf-8"));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/audio/manifest.json"), "utf-8"));

const dialogueMap = new Map(dialogues.map((d) => [d.id, d]));

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  PASS  ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL  ${name}\n        ${err.message}`);
    failed++;
  }
}

console.log("\n=== Teacher App Automated Verification Suite ===\n");

// 1. Questions & Categories Integrity
test("Questions cover all 4 categories (math, english, hindi, science) with 15 each (60 total)", () => {
  assert.equal(questions.length, 60);
  const counts = { math: 0, english: 0, hindi: 0, science: 0 };
  for (const q of questions) {
    assert.ok(q.category in counts, `Unknown category: ${q.category}`);
    counts[q.category]++;
  }
  assert.deepEqual(counts, { math: 15, english: 15, hindi: 15, science: 15 });
});

test("Every question has 4 unique options and answer is one of them", () => {
  const ids = new Set();
  for (const q of questions) {
    assert.ok(!ids.has(q.id), `Duplicate question id: ${q.id}`);
    ids.add(q.id);
    assert.equal(q.options.length, 4, `Q${q.id} must have 4 options`);
    assert.equal(new Set(q.options).size, 4, `Q${q.id} has duplicate options`);
    assert.ok(q.options.includes(q.answer), `Q${q.id} answer "${q.answer}" not in options`);
  }
});

test("Every Math question has accurate a + b = answer and matching prompt", () => {
  for (const q of questions.filter((x) => x.category === "math")) {
    assert.equal(typeof q.a, "number", `Q${q.id} missing numeric a`);
    assert.equal(typeof q.b, "number", `Q${q.id} missing numeric b`);
    assert.equal(q.a + q.b, Number(q.answer), `Q${q.id}: ${q.a} + ${q.b} !== ${q.answer}`);
    assert.ok(q.prompt.includes(`${q.a} + ${q.b}`), `Q${q.id} prompt "${q.prompt}" mismatch`);
  }
});

// 2. Dialogues, Audio Manifest & MP3 Disk Sync
test("Every question (1..60) has unique, synced q_<id> & exp_<id> in dialogues, manifest, and MP3 files", () => {
  const seenQTexts = new Set();
  const seenExpTexts = new Set();
  for (const q of questions) {
    for (const prefix of ["q_", "exp_"]) {
      const id = `${prefix}${q.id}`;
      const d = dialogueMap.get(id);
      const m = manifest[id];
      assert.ok(d, `Missing dialogue ${id}`);
      assert.ok(m, `Missing manifest entry ${id}`);
      assert.equal(m.text, d.text, `Stale manifest text for ${id}: manifest="${m.text}" vs dialogue="${d.text}"`);
      assert.ok(m.duration > 0.3, `Invalid duration for ${id}: ${m.duration}`);
      if (prefix === "q_") {
        assert.ok(!seenQTexts.has(d.text), `Duplicate question dialogue text: ${d.text}`);
        seenQTexts.add(d.text);
      } else {
        assert.ok(!seenExpTexts.has(d.text), `Duplicate explanation dialogue text: ${d.text}`);
        seenExpTexts.add(d.text);
      }
      const mp3Path = path.join(ROOT, "public", m.file);
      assert.ok(fs.existsSync(mp3Path), `Missing MP3 on disk: ${mp3Path}`);
      assert.ok(fs.statSync(mp3Path).size > 1000, `MP3 too small/corrupt: ${mp3Path}`);
    }
  }
});

test("Math question dialogues & explanations match exact numbers (a, b, answer)", () => {
  for (const q of questions.filter((x) => x.category === "math")) {
    const qText = manifest[`q_${q.id}`].text;
    const expText = manifest[`exp_${q.id}`].text;
    assert.ok(qText.includes(String(q.a)) && qText.includes(String(q.b)), `q_${q.id} text "${qText}" does not match ${q.a}+${q.b}`);
    assert.ok(
      expText.includes(String(q.a)) && expText.includes(String(q.b)) && expText.includes(q.answer),
      `exp_${q.id} text "${expText}" does not match ${q.a}+${q.b}=${q.answer}`
    );
  }
});

test("All required system & counting MP3s (intro, intro_aryabhata, count_1..10, angry, happy, bgm) exist", () => {
  const requiredIds = [
    "intro", "intro_aryabhata", "outro_high", "outro_mid",
    "streak_3", "sneeze", "rare_flask", "rare_chair",
    ...Array.from({ length: 10 }, (_, i) => `count_${i + 1}`),
    ...Array.from({ length: 5 }, (_, i) => `angry_${i + 1}`),
    ...Array.from({ length: 5 }, (_, i) => `happy_${i + 1}`),
  ];
  for (const id of requiredIds) {
    assert.ok(manifest[id], `Missing manifest clip: ${id}`);
    const mp3Path = path.join(ROOT, "public", manifest[id].file);
    assert.ok(fs.existsSync(mp3Path), `Missing MP3: ${mp3Path}`);
  }
  const bgmPath = path.join(ROOT, "public/audio/bgm.mp3");
  assert.ok(fs.existsSync(bgmPath) && fs.statSync(bgmPath).size > 1000, "Missing bgm.mp3");
});

// 3. 3D GLB Models Verification (Both Characters + Lab)
function parseGlbJson(glbPath) {
  const buf = fs.readFileSync(glbPath);
  assert.equal(buf.toString("ascii", 0, 4), "glTF", `Invalid GLB magic: ${glbPath}`);
  assert.ok(buf.length < 5 * 1024 * 1024, `GLB exceeds 5MB limit: ${glbPath}`);
  const chunkLen = buf.readUInt32LE(12);
  return JSON.parse(buf.subarray(20, 20 + chunkLen).toString("utf-8"));
}

test("All 3 GLBs (scientist, aryabhata, danda_sir) pass clips, Rhubarb A-H/X keys, size (< 5MB), and bounding-box (no lip spikes!)", () => {
  const requiredClips = ["idle", "talking", "happy_jump", "angry", "counting", "facepalm", "celebrate", "sneeze"];
  const rhubarbKeys = ["A", "B", "C", "D", "E", "F", "G", "H", "X", "blink", "look_left", "look_right", "look_up", "angry", "happy", "surprised"];

  for (const fname of ["scientist.glb", "aryabhata.glb", "danda_sir.glb"]) {
    const glbPath = path.join(ROOT, "public/models", fname);
    assert.ok(fs.existsSync(glbPath), `Missing model: ${fname}`);
    const gltf = parseGlbJson(glbPath);
    const clips = new Set((gltf.animations || []).map((a) => a.name));
    for (const c of requiredClips) assert.ok(clips.has(c), `${fname} missing clip: ${c}`);
    const keys = new Set();
    for (const m of gltf.meshes || []) {
      for (const k of m.extras?.targetNames || []) keys.add(k);
    }
    for (const k of rhubarbKeys) assert.ok(keys.has(k), `${fname} missing Rhubarb shape key: ${k}`);
    // Bounding-box sanity check: no rogue vertices shooting > 2.6m into the sky (catches lip spikes!)
    // Note: Skip quantized integer accessors (componentType !== 5126 FLOAT) produced by KHR_mesh_quantization/Meshopt.
    for (const acc of gltf.accessors || []) {
      if (
        acc.type === "VEC3" &&
        acc.componentType === 5126 &&
        !acc.normalized &&
        Array.isArray(acc.max) &&
        acc.max.length === 3
      ) {
        assert.ok(acc.max[1] < 2.6, `${fname} has rogue Y-spike vertex (${acc.max[1]}m)`);
        assert.ok(acc.max[2] < 2.6, `${fname} has rogue Z-spike vertex (${acc.max[2]}m)`);
      }
    }
  }
  assert.ok(fs.existsSync(path.join(ROOT, "public/models/lab.glb")), "Missing lab.glb");

  // Verify Rhubarb phonetic JSON cues exist for intro, counting, and all 7 Danda Sir clips
  const dandaClips = [
    "danda_welcome_1", "danda_question_1", "danda_correct_1",
    "danda_wrong_1", "danda_late_1", "danda_streak_1", "danda_farewell_1",
  ];
  for (const id of ["intro", "count_1", "count_5", "count_10", "q_1", ...dandaClips]) {
    const p = path.join(ROOT, "public/audio/lipsync", `${id}.json`);
    assert.ok(fs.existsSync(p), `Missing Rhubarb JSON cue: ${p}`);
    const parsed = JSON.parse(fs.readFileSync(p, "utf-8"));
    assert.ok(Array.isArray(parsed.mouthCues) && parsed.mouthCues.length > 0, `Empty mouthCues in ${id}.json`);
  }
  for (const id of dandaClips) {
    assert.ok(manifest[id], `Missing Danda Sir clip in manifest.json: ${id}`);
    const mp3 = path.join(ROOT, "public", manifest[id].file);
    assert.ok(fs.existsSync(mp3) && fs.statSync(mp3).size > 5000, `Missing/corrupt Danda Sir MP3: ${mp3}`);
  }

  // Verify Danda Sir teacher JSON has all 7 required states + demoQuestion
  const danda = JSON.parse(fs.readFileSync(path.join(ROOT, "data/teachers/danda_sir.json"), "utf-8"));
  for (const st of ["welcome", "question", "correct", "wrong", "idle_late", "streak_3", "farewell"]) {
    assert.ok(Array.isArray(danda.states[st]) && danda.states[st].length >= 1, `danda_sir.json missing state: ${st}`);
  }
  assert.ok(danda.demoQuestion && danda.demoQuestion.answer, "danda_sir.json missing demoQuestion");
});

// 4. Zero speechSynthesis, zero debug labels, zero broken emojis, and clean character isolation
test("UI & Store Guardrails: zero speechSynthesis, zero debug labels, zero broken emojis, proper charFx reset & labels", () => {
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]
    );
  for (const file of walk(path.join(ROOT, "src"))) {
    const content = fs.readFileSync(file, "utf-8");
    assert.ok(!content.includes("speechSynthesis"), `Found forbidden speechSynthesis in ${file}`);
    assert.ok(!content.includes("Zero-Token Mode"), `Found forbidden debug label in ${file}`);
    assert.ok(!content.includes("3D Clip:"), `Found forbidden debug label in ${file}`);
    assert.ok(!content.includes("मुँह Key:"), `Found forbidden debug badge in ${file}`);
    assert.ok(!content.includes("🪴"), `Found Windows-broken emoji 🪴 in ${file}`);
  }
  const pageSrc = fs.readFileSync(path.join(ROOT, "src/app/page.tsx"), "utf-8");
  assert.ok(pageSrc.includes("डंडा सर") && pageSrc.includes("आर्यभट्ट जी") && pageSrc.includes("वैज्ञानिक अंकल"), "Missing teacher labels in page.tsx");
  const storeSrc = fs.readFileSync(path.join(ROOT, "src/store/gameStore.ts"), "utf-8");
  assert.ok(storeSrc.includes("danda_welcome_1") && storeSrc.includes("clearSceneCache"), "Missing Danda Sir audio isolation or cache clearing in gameStore.ts");
});

console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
