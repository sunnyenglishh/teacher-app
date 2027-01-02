import assert from "node:assert/strict";
import crypto from "node:crypto";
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
test("Questions cover all 5 categories (math:50, english:50, hindi:50, science:50, colors:20 = 220 total)", () => {
  assert.equal(questions.length, 220);
  const counts = { math: 0, english: 0, hindi: 0, science: 0, colors: 0 };
  for (const q of questions) {
    assert.ok(q.category in counts, `Unknown category: ${q.category}`);
    counts[q.category]++;
  }
  assert.deepEqual(counts, { math: 50, english: 50, hindi: 50, science: 50, colors: 20 });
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
test("Every question (1..220) has synced q_<id> & exp_<id> in dialogues, manifest, and MP3 files", () => {
  for (const q of questions) {
    for (const prefix of ["q_", "exp_"]) {
      const id = `${prefix}${q.id}`;
      const d = dialogueMap.get(id);
      const m = manifest[id];
      assert.ok(d, `Missing dialogue ${id}`);
      assert.ok(m, `Missing manifest entry ${id}`);
      assert.equal(m.text, d.text, `Stale manifest text for ${id}: manifest="${m.text}" vs dialogue="${d.text}"`);
      assert.ok(m.duration > 0.3, `Invalid duration for ${id}: ${m.duration}`);
      const mp3Path = path.join(ROOT, "public", m.file);
      assert.ok(fs.existsSync(mp3Path), `Missing MP3 on disk: ${mp3Path}`);
      assert.ok(fs.statSync(mp3Path).size > 1000, `MP3 too small/corrupt: ${mp3Path}`);
    }
  }
});

test("Math question dialogues & explanations match exact numbers (digits or bilingual Hindi+English)", () => {
  const numWords = { 1: "एक", 2: "दो", 3: "तीन", 4: "चार", 5: "पाँच", 6: "छह", 7: "सात", 8: "आठ", 9: "नौ", 10: "दस" };
  const hasNum = (txt, n) => txt.includes(String(n)) || (numWords[n] && txt.includes(numWords[n]));
  for (const q of questions.filter((x) => x.category === "math")) {
    const qText = manifest[`q_${q.id}`].text;
    const expText = manifest[`exp_${q.id}`].text;
    assert.ok(hasNum(qText, q.a) && hasNum(qText, q.b), `q_${q.id} text "${qText}" does not match ${q.a}+${q.b}`);
    assert.ok(
      hasNum(expText, q.a) && hasNum(expText, q.b) && hasNum(expText, Number(q.answer)),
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
  // Background music files must stay permanently deleted so mobile/iPhone never plays BGM
  assert.ok(!fs.existsSync(path.join(ROOT, "public/audio/bgm.mp3")), "bgm.mp3 must stay deleted!");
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
  assert.ok(pageSrc.includes("जादू सर") && pageSrc.includes("आर्यभट्ट जी") && pageSrc.includes("वैज्ञानिक अंकल") && pageSrc.includes("मीठी मैडम"), "Missing teacher labels in page.tsx");
  const storeSrc = fs.readFileSync(path.join(ROOT, "src/store/gameStore.ts"), "utf-8");
  assert.ok(storeSrc.includes("danda_welcome_1") && storeSrc.includes("clearSceneCache"), "Missing Danda Sir audio isolation or cache clearing in gameStore.ts");
  assert.ok(storeSrc.includes("isExplaining") && storeSrc.includes('phase === "guide"'), "Missing anti-spam lock & guide phase in gameStore.ts");
  assert.ok(!storeSrc.includes("OPT_AUDIO_MAP_HI_FEMALE[hiLabel] ?? OPT_AUDIO_MAP"), "Meethi Madam must NEVER fall back to male Hindi option clips!");
  assert.ok(storeSrc.includes('resolveFarewellClip') && storeSrc.includes('state.characterId !== "meethi_madam" && zone === "nose"'), "Meethi Madam must NEVER fall back to male outro/sneeze clips!");
  assert.ok(storeSrc.includes("resolveOptionClip") && storeSrc.includes("OPT_AUDIO_MAP_EN"), "English & Hindi option audio routing must be wired in gameStore.ts!");
  const engineSrc = fs.readFileSync(path.join(ROOT, "src/lib/audioEngine.ts"), "utf-8");
  assert.ok(engineSrc.includes('cache: "no-cache"'), "manifest.json must not use force-cache!");
  const swSrc = fs.readFileSync(path.join(ROOT, "public/sw.js"), "utf-8");
  assert.ok(swSrc.includes('endsWith(".json")'), "sw.js must never cache-first .json files!");
});

// 5. Strict 3-Tier Difficulty Sync (Hard 8-10yr Bank + All Bilingual Voices)
test("Strict 3-Tier Difficulty & Hard 8-10yr Bank (36 questions + 252 HI/EN voices)", () => {
  const hardQs = JSON.parse(fs.readFileSync(path.join(ROOT, "data/hard_questions.json"), "utf-8"));
  assert.ok(hardQs.length >= 36, `Expected >= 36 hard questions, got ${hardQs.length}`);
  const cats = new Set(hardQs.map((q) => q.category));
  for (const c of ["science", "english", "hindi", "colors"]) {
    assert.ok(cats.has(c), `hard_questions.json missing category: ${c}`);
  }
  for (const q of hardQs) {
    assert.ok(q.prompt && q.promptEn, `Hard Q${q.id} missing prompt or promptEn`);
    assert.equal(q.options.length, 4, `Hard Q${q.id} must have 4 options`);
    assert.equal(q.optionsEn.length, 4, `Hard Q${q.id} must have 4 optionsEn`);
    assert.ok(q.options.includes(q.answer), `Hard Q${q.id} answer not in options`);
    for (const prefix of ["q_", "mq_", "exp_", "en_q_", "en_mq_", "en_exp_", "en_mexp_"]) {
      const id = `${prefix}${q.id}`;
      assert.ok(manifest[id], `Missing Hard manifest clip: ${id}`);
      const mp3 = path.join(ROOT, "public", manifest[id].file);
      assert.ok(fs.existsSync(mp3) && fs.statSync(mp3).size > 1000, `Missing Hard MP3: ${mp3}`);
    }
  }
});

// 6. Complete English + Meethi Madam Female Voiceover & 4th GLB Verification
test("100% English Voiceover Pack (all 4 teachers + 220 Qs) & Meethi Madam GLB + 220 Female Hindi Qs", () => {
  for (const q of questions) {
    assert.ok(q.promptEn && Array.isArray(q.optionsEn) && q.optionsEn.length === 4, `Q${q.id} missing English translation`);
    for (const id of [`mq_${q.id}`, `en_q_${q.id}`, `en_mq_${q.id}`, `en_exp_${q.id}`, `en_mexp_${q.id}`]) {
      assert.ok(manifest[id], `Missing bilingual manifest entry: ${id}`);
      const mp3 = path.join(ROOT, "public", manifest[id].file);
      assert.ok(fs.existsSync(mp3) && fs.statSync(mp3).size > 1000, `Missing bilingual MP3: ${mp3}`);
    }
  }
  for (const charId of ["scientist", "aryabhata", "danda_sir", "meethi_madam"]) {
    for (const suffix of ["welcome", "ok_1", "ok_2", "ok_3", "no_1", "no_2", "no_3", "streak", "farewell"]) {
      const id = `en_${charId}_${suffix}`;
      assert.ok(manifest[id], `Missing English character clip: ${id}`);
    }
  }
  // Guardrail: ZERO broken/awkward English TTS strings (no '', no ', ,', no '/', no 'for ...')
  for (const [k, v] of Object.entries(manifest)) {
    if (!k.startsWith("en_")) continue;
    const t = v.text || "";
    assert.ok(!/''|,\s*,|,\s*\?|\/|for \.\.\./.test(t), `Broken English TTS text in ${k}: "${t}"`);
  }
  const meethiGlb = parseGlbJson(path.join(ROOT, "public/models/meethi_madam.glb"));
  const mKeys = new Set();
  for (const m of meethiGlb.meshes || []) for (const k of m.extras?.targetNames || []) mKeys.add(k);
  for (const k of ["A", "B", "C", "D", "E", "F", "G", "H", "X", "blink", "happy", "angry"]) {
    assert.ok(mKeys.has(k), `meethi_madam.glb missing shape key: ${k}`);
  }
});

// 7. PWA & Play Store Readiness
test("PWA & Play Store Readiness (manifest.json, sw.js, 192/512 icons, /privacy)", () => {
  const pwa = JSON.parse(fs.readFileSync(path.join(ROOT, "public/manifest.json"), "utf-8"));
  assert.ok(pwa.id && pwa.name && pwa.start_url === "/", "Invalid public/manifest.json");
  assert.ok(fs.existsSync(path.join(ROOT, "public/sw.js")), "Missing public/sw.js");
  assert.ok(fs.existsSync(path.join(ROOT, "public/icons/icon-192.png")), "Missing icon-192.png");
  assert.ok(fs.existsSync(path.join(ROOT, "public/icons/icon-512.png")), "Missing icon-512.png");
  assert.ok(fs.existsSync(path.join(ROOT, "src/app/privacy/page.tsx")), "Missing /privacy page");
});

// 8. Strict Meethi Madam Voice Isolation, Guide-Phase Anti-Loop & Clean Text Guardrails
test("Meethi Madam isolation (no male fallback, no explanation loop, no beep, clean CO2/O2, ASSET_VERSION >= 10)", () => {
  const storeSrc = fs.readFileSync(path.join(ROOT, "src/store/gameStore.ts"), "utf-8");
  const engineSrc = fs.readFileSync(path.join(ROOT, "src/lib/audioEngine.ts"), "utf-8");
  const pageSrc = fs.readFileSync(path.join(ROOT, "src/app/page.tsx"), "utf-8");

  // 1) Never fall back to male clips for Meethi Madam
  assert.ok(storeSrc.includes("resolveCountClip") && storeSrc.includes('if (charId === "meethi_madam")'), "Missing strict Meethi counting guard");
  assert.ok(storeSrc.includes("resolveFarewellClip"), "Missing strict Meethi farewell resolver");
  assert.ok(!storeSrc.includes("OPT_AUDIO_MAP_HI_FEMALE[hiLabel] ?? OPT_AUDIO_MAP"), "Meethi HI option must not fall back to male map");
  assert.ok(!storeSrc.includes('if (charId === "meethi_madam" && audioEngine.getEntry(`mq_${qId}`)) return `mq_${qId}`;'), "Meethi question must not fall back to male q_");

  // 2) No endless wrong-answer explanation loop
  assert.ok(storeSrc.includes('state.phase === "guide" && value !== q.answer'), "Missing guide-phase anti-loop guard in gameStore.ts");
  assert.ok(pageSrc.includes('phase === "guide" && opt === currentQ.answer'), "Missing pulsing right-answer guide state in page.tsx");

  // 3) No harsh audible spam beep
  assert.ok(!engineSrc.includes("createOscillator"), "Audible spam beep oscillator must stay removed");

  // 4) ASSET_VERSION >= 10 so stale cached audio never plays
  const verMatch = engineSrc.match(/ASSET_VERSION\s*=\s*"(\d+)"/);
  assert.ok(verMatch && Number(verMatch[1]) >= 10, `ASSET_VERSION must be >= 10, got ${verMatch?.[1]}`);

  // 5) No broken chemical formula text like "(CO )" or "(O )"
  for (const [k, v] of Object.entries(manifest)) {
    const t = v.text || "";
    assert.ok(!/\(CO\s*\)|\(O\s*\)/.test(t), `Broken chemical text in ${k}: "${t}"`);
  }
});

// 9. Per-Speaker Audio Isolation Gate (zero cross-speaker hashes or disallowed voice mixing)
test("Audio speaker isolation: versioned public/audio/v/* obeys strict speaker folders & unique hashes", () => {
  const versionedDir = path.join(ROOT, "public/audio/v");
  const allowedSpeakers = new Set(["satvik", "meethi", "guddi", "gappu", "scientist", "aryabhata", "danda_sir", "sheru"]);
  if (fs.existsSync(versionedDir)) {
    const hashOwner = new Map();
    for (const speaker of fs.readdirSync(versionedDir)) {
      const spDir = path.join(versionedDir, speaker);
      if (!fs.statSync(spDir).isDirectory()) continue;
      assert.ok(allowedSpeakers.has(speaker), `Disallowed speaker folder: public/audio/v/${speaker}`);
      for (const lang of fs.readdirSync(spDir)) {
        const langDir = path.join(spDir, lang);
        if (!fs.statSync(langDir).isDirectory()) continue;
        assert.ok(lang === "hi" || lang === "en", `Invalid lang folder: v/${speaker}/${lang}`);
        for (const f of fs.readdirSync(langDir)) {
          if (!f.endsWith(".mp3")) continue;
          const bytes = fs.readFileSync(path.join(langDir, f));
          const digest = crypto.createHash("sha256").update(bytes).digest("hex");
          const prev = hashOwner.get(digest);
          assert.ok(!prev || prev === speaker, `Cross-speaker duplicate audio detected: v/${speaker}/${lang}/${f} matches speaker "${prev}"`);
          hashOwner.set(digest, speaker);
        }
      }
    }
  }
  assert.ok(fs.existsSync(path.join(ROOT, "tools/merge_audio_batch.mjs")), "Missing tools/merge_audio_batch.mjs");
});

// 10. No raw math operator symbols (-, ×, ÷, +) in TTS question scripts (prevents TTS dropping minus/times/divide!)
test("TTS spoken-math safety: zero raw math operator symbols in question audio scripts", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/audio/manifest.json"), "utf-8"));
  const bad = [];
  for (const [id, v] of Object.entries(manifest)) {
    if (!/^(en_)?m?q_\d+$/.test(id)) continue;
    const t = String(v?.text || "");
    if (/\d\s*[-−×÷*\/+=]\s*\d/.test(t)) bad.push(`${id}: "${t}"`);
  }
  assert.equal(bad.length, 0, `Raw math symbols in TTS text: ${bad.slice(0, 5).join(", ")}`);
});

console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
