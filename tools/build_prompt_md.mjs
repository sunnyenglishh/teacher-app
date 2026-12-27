import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/audio/manifest.json"), "utf8"));
const qs = JSON.parse(fs.readFileSync(path.join(ROOT, "data/questions.json"), "utf8"));
const hqs = JSON.parse(fs.readFileSync(path.join(ROOT, "data/hard_questions.json"), "utf8"));
const vp = JSON.parse(fs.readFileSync(path.join(ROOT, "data/voice_profiles.json"), "utf8"));

function walk(dir, ignore = new Set(["node_modules", ".next", ".git", "rhubarb"])) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignore.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(full, ignore));
    else out.push(full);
  }
  return out;
}

const srcFiles = walk(path.join(ROOT, "src"));
const toolFiles = walk(path.join(ROOT, "tools"));
const dataFiles = walk(path.join(ROOT, "data"));
const modelFiles = walk(path.join(ROOT, "public/models"));
const iconFiles = fs.existsSync(path.join(ROOT, "public/icons"))
  ? walk(path.join(ROOT, "public/icons"))
  : [];
const audioMp3s = fs.readdirSync(path.join(ROOT, "public/audio")).filter((f) => f.endsWith(".mp3"));
const audioOpus = fs.readdirSync(path.join(ROOT, "public/audio/opus")).filter((f) => f.endsWith(".opus"));
const lipsyncJsons = fs.readdirSync(path.join(ROOT, "public/audio/lipsync")).filter((f) => f.endsWith(".json"));

function fmtFile(f) {
  const st = fs.statSync(f);
  const rel = path.relative(ROOT, f).replace(/\\/g, "/");
  const isText = /\.(ts|tsx|js|mjs|py|css|json|md)$/.test(f);
  const lines = isText ? fs.readFileSync(f, "utf8").split(/\r?\n/).length : null;
  const kb = (st.size / 1024).toFixed(1);
  return `- \`${rel}\` (${kb} KB${lines ? `, ${lines} lines` : ""})`;
}

const mKeys = Object.keys(manifest);
const enKeys = mKeys.filter((k) => k.startsWith("en_"));
const mqKeys = mKeys.filter((k) => k.startsWith("mq_"));
const enOptKeys = mKeys.filter((k) => k.startsWith("en_opt_"));
const hardKeys = mKeys.filter((k) => /80\d\d/.test(k));

const md = `# 3D Teacher Kids Learning App — Complete Project & Audit Prompt (\`PROMPT.md\`)

> **Instructions for Reviewing AI / Principal Engineer:**
> You are conducting a deep, brutal technical + product + performance audit of **3D Teacher Kids Learning App** (\`D:\\teacher-app\`), a Next.js + Three.js 3D bilingual (**Hindi + English**) educational quiz game for Indian children aged **3–10 years**, targeting **₹10,000 budget Android phones**, mobile web, and **Google Play Store (Android TWA)**.
>
> Please inspect every architecture detail, file path, state flow, and known gap below and deliver:
> 1. **Critical Runtime Breakpoints & Bugs** (audio race conditions, caching traps, WebGL context loss, memory leaks on 2–4 GB RAM Android phones, language/difficulty edge cases).
> 2. **Voice, Lip-Sync & 3D Quality Audit** (Maya 2 Native multi-character voice unification, Rhubarb lip-sync coverage, Hard Math procedural audio gap, Meethi Madam 3D visual appeal).
> 3. **Child UX, Pedagogy & Indian Virality Audit** (3–5 / 6–8 / 8–10 yr progression, parent trust, WhatsApp shareability, ₹99–₹199/mo subscription readiness).
> 4. **Google Play Store (Designed for Families) Compliance Audit** (TWA signed APK/AAB, \`assetlinks.json\`, Privacy Policy, COPPA/Families policy, offline PWA).
> 5. **Prioritized Fix Roadmap (P0 / P1 / P2)** citing exact file paths.

---

## 1. Project Identity & Live Endpoints
- **Local Workspace:** \`D:\\teacher-app\`
- **GitHub Repository:** \`https://github.com/sunnyenglishh/teacher-app\` (\`main\` branch)
- **Live Vercel Production URL:** \`https://teacher-app-lilac.vercel.app/\`
- **Privacy Policy URL:** \`https://teacher-app-lilac.vercel.app/privacy\`
- **Web App Manifest:** \`https://teacher-app-lilac.vercel.app/manifest.json\`
- **Root Service Worker:** \`https://teacher-app-lilac.vercel.app/sw.js\`
- **Target Hardware:** Low-end ₹10,000 Android phones (2–4 GB RAM, weak GPU, 4G/slow networks) + Desktop + Android TWA.

---

## 2. Tech Stack & Core Guardrails (\`package.json\`)
- **Framework:** Next.js \`${pkg.dependencies.next}\` (App Router, Turbopack), React \`${pkg.dependencies.react}\`, TypeScript
- **3D Rendering:** Three.js \`${pkg.dependencies.three}\`, \`@react-three/fiber\`, \`@react-three/drei\`, \`meshoptimizer\` (Meshopt-compressed GLBs)
- **State & UI:** Zustand \`${pkg.dependencies.zustand}\`, Motion (\`motion\`), Tailwind CSS v4, \`lucide-react\`, \`canvas-confetti\`
- **Strict Zero-Runtime-AI Guardrail:** ZERO runtime LLM/TTS API calls, ZERO \`window.speechSynthesis\`, ZERO debug badges, ZERO background music (permanently disabled per user request).

---

## 3. Complete Repository Inventory (Every File, Path, Size & Line Count)

### 3.1 Application Source Code (\`src/\` — ${srcFiles.length} files)
${srcFiles.map(fmtFile).join("\n")}

### 3.2 Datasets & Character/Voice Configs (\`data/\` — ${dataFiles.length} files)
${dataFiles.map(fmtFile).join("\n")}

### 3.3 Blender 3D, Audio, Lip-Sync & Test Scripts (\`tools/\` — ${toolFiles.length} files)
${toolFiles.map(fmtFile).join("\n")}

### 3.4 3D Character & Scene Models (\`public/models/\` — ${modelFiles.length} files)
${modelFiles.map(fmtFile).join("\n")}

### 3.5 PWA & Public Root Files (\`public/\`)
- \`public/manifest.json\` (Web App Manifest: \`id: "/"\`, \`display: "standalone"\`, \`prefer_related_applications: false\`, 192px & 512px \`any\` + \`maskable\` icons)
- \`public/sw.js\` (Root PWA Service Worker registered in \`src/app/layout.tsx\` for Android installability)
- \`public/audio-sw.js\` (Audio SW v4 — explicitly bypasses \`.json\` & HTTP Range requests)
${iconFiles.map(fmtFile).join("\n")}

### 3.6 Audio & Lip-Sync Asset Breakdown (\`public/audio/\`)
- **Total Manifest Entries (\`public/audio/manifest.json\`):** **${mKeys.length}**
- **MP3 Files:** ${audioMp3s.length} | **Opus Files (32 kbps mobile saver):** ${audioOpus.length}
- **Rhubarb Lip-Sync JSON Cues (\`public/audio/lipsync/\`):** ${lipsyncJsons.length}
- **English Voiceover Clips (\`en_*\`):** ${enKeys.length} (includes **${enOptKeys.length}** spoken English option clips \`en_opt_*\`, all 4 teachers' welcome/ok/no/streak/farewell, 220 base Qs male+female, 36 Hard Qs, counting 1..10)
- **Meethi Madam Female Hindi Question Clips (\`mq_*\`):** ${mqKeys.length}
- **Hard 8–10yr Question Clips (\`*80xx\`):** ${hardKeys.length}

---

## 4. Detailed Architecture & Runtime Flows

### 4.1 3D Character & Scene Architecture
- **Files:** \`src/components/LabScene3D.tsx\`, \`src/components/SceneProps3D.tsx\`, \`src/character/config/profiles.ts\`, \`src/character/core/assetManager.ts\`, \`src/character/core/deviceProfile.ts\`
- **4 Distinct 3D Teachers (Blender 5.3.1 headless Python scripts + Meshopt \`gltfpack -cc -vp 14 -vn 12\`):**
  1. \`scientist\` (**वैज्ञानिक अंकल / Scientist Uncle**): Science Lab background, lab coat, glasses, spiky white hair.
  2. \`aryabhata\` (**आर्यभट्ट जी / Aryabhata Ji**): Gurukul Ashram background, saffron dhoti/angavastram, tilak, beard.
  3. \`danda_sir\` (**डंडा सर / Danda Sir**): School Classroom background, dhoti-kurta, round gold glasses, wooden cane anchored in right hand, 12s idle yawn timer.
  4. \`meethi_madam\` (**मीठी मैडम / Meethi Madam**): Pastel Kindergarten Classroom (bunting flags, green board, desk, apple), flared magenta silk saree + gold blouse + pallu + bangles + red bindi + back bun with white jasmine gajra (\`/models/meethi_madam.glb?v=3\`).
- **Lip-Sync & Expressions:**
  - Basis shape key = 100% closed mouth (teeth & tongue hidden inside head).
  - Exact 9 Rhubarb phonetic shape keys (\`A..H, X\`) + real 3D eyelids (\`blink\`), eye gaze (\`look_left\`, \`look_right\`, \`look_up\`), and moods (\`happy\`, \`angry\`, \`surprised\`).
  - Dual-source lip-sync: prefers offline Rhubarb JSON cues when available, falls back smoothly to real-time Web Audio \`AnalyserNode\` FFT vocal formant bands.
- **Dialogue-Reactive 3D FX (\`detectSceneContext\` in \`src/store/gameStore.ts\`):**
  - Dynamically triggers night/stars, falling snow, rain, fire (word-boundary guarded so \`आगे\` never falsely triggers fire), rainbow, sun, dizzy swirl, fall, ear steam, and 20+ 3D props (cow + moo SFX, lion, elephant, fish, dog, cat, fruits, kite, lotus, sun, etc.).

### 4.2 Game State Machine, Difficulty & Bilingual Routing (\`src/store/gameStore.ts\`, \`src/app/page.tsx\`)
- **Strict 3-Tier Zero-Overlap Difficulty Pools:**
  - **Easy (3–5 yrs):** Single-digit sums (\`<=9\`), \`A for Apple\`, \`क से कमल\`, toddler science, pure color swatch matching.
  - **Medium (6–8 yrs):** Larger sums, English opposites/animal babies/calendar, Hindi विलोम & national symbols, intermediate science, object-color matching.
  - **Hard (8–10 yrs):** \`data/hard_questions.json\` (${hqs.length} bilingual questions: Mars, Jupiter, Photosynthesis, Gravity, 206 bones, Boiling/Freezing points, Past Tense/Plurals/Synonyms, Hindi मुहावरे/पर्यायवाची, Color mixing) + 25 procedural 2-digit \`+ − ×\` Hard Math questions (\`id: 9000..9024\`).
- **Bilingual Hindi/English Switching (\`lang: "hi" | "en"\`):**
  - Start screen + Header active-pill \`हिं | EN\` switcher persisted in \`localStorage\` (\`teacher_app_lang_v1\`).
  - Dynamically switches UI labels, prompts (\`prompt\`/\`promptEn\`), options (\`options\`/\`optionsEn\`), funny per-teacher satire subtitles, AND spoken audio (\`resolveIntroClip\`, \`resolveQuestionClip\`, \`resolveOptionClip\`, \`resolveExpClip\`).
- **Anti-Spam Explanation Lock:**
  - On wrong answer, \`isExplaining: true\` blocks rapid option mashing while the teacher explains & counts, playing a gentle Web Audio \`"टू-टू!"\` double beep (\`audioEngine.playSpamBeep()\`).
- **Audio Engine (\`src/lib/audioEngine.ts\`):**
  - Progressive \`HTMLAudioElement\` streaming + Web Audio \`GainNode\` (2.8x Opus / 3.8x MP3) + \`DynamicsCompressorNode\` (\`-6 dB\` limiter).
  - Background music permanently disabled.
  - \`manifest.json\` fetched with \`cache: "no-cache"\` (\`ASSET_VERSION = "7"\`).

### 4.3 Locked Maya 2 Native Voice Profiles (\`data/voice_profiles.json\`)
\`\`\`json
${JSON.stringify(vp, null, 2)}
\`\`\`

---

## 5. Automated Verification Suite (\`tools/run_tests.mjs\` — 11/11 PASS)
1. 220 base questions cover all 5 categories (\`math:50, english:50, hindi:50, science:50, colors:20\`).
2. 4 unique options per question & valid answer.
3. Math \`a + b = answer\` accuracy.
4. All 220 base \`q_<id>\` & \`exp_<id>\` synced in dialogues, manifest, and MP3s.
5. Math dialogues match exact numbers (digits or bilingual Hindi+English).
6. Core system & counting MP3s exist.
7. All 3 original GLBs pass clips, Rhubarb keys, \`<5 MB\`, zero lip spikes.
8. UI & Store Guardrails: zero \`speechSynthesis\`, zero debug badges, zero broken emojis, anti-spam lock, \`no-cache\` manifest, \`.json\` SW bypass, EN/HI option routing.
9. Strict 3-tier Hard 8–10yr bank (36 questions + 252 bilingual voices).
10. 100% English Voiceover Pack (all 4 teachers + 220 Qs) + Meethi Madam GLB + 220 female Hindi Qs.
11. PWA & Play Store readiness (\`manifest.json\`, \`sw.js\`, icons, \`/privacy\`).

---

## 6. Known Gaps, Tech Debt & Risk Areas (Audit Targets!)
1. **Procedural Hard Math (\`id: 9000..9024\`) Has No Spoken Audio:** The 25 randomly generated 2-digit Hard Math questions display cleanly on screen but currently have no pre-recorded audio clips (whereas all 36 static Hard Science/English/Hindi/Colors questions DO have full Hindi+English audio).
2. **Mixed Voice Engines (Maya 2 Native vs Edge-TTS):** Base Hindi voices for Scientist/Aryabhata/Danda Sir used Maya 2 Native (Colab T4 GPU), while Meethi Madam's 220 Hindi Qs, all 926 English clips, 252 Hard clips, and 409 English options were generated with \`edge-tts\` (\`SwaraNeural\`, \`NeerjaNeural\`, \`PrabhatNeural\`, \`MadhurNeural\`). Goal: unify ALL 4 teachers on official **Maya 2 Native** voices (\`Ritvik\`, \`Siddhant\`, \`Abhay\`, \`Ahana\`) using parallel GPU batches (Google Colab CLI / Modal / Kaggle T4 x2).
3. **Offline Rhubarb Lip-Sync Coverage:** Core 522 clips have offline Rhubarb JSONs; newly added \`mq_*\`, \`en_*\`, \`en_opt_*\`, and \`80xx\` clips currently rely on real-time FFT formant fallback until Rhubarb batch processing runs on them.
4. **Meethi Madam 3D Visual Quality:** Built from procedural Blender primitives; user's son wants Meethi Madam to look significantly prettier (more refined Disney/Pixar proportions & hair).
5. **Android TWA Signed APK & \`assetlinks.json\`:** User needs to download with \`Signing key: New\` in PWABuilder (under *All Settings*) to obtain \`signed.apk\` + \`assetlinks.json\`, then commit \`public/.well-known/assetlinks.json\` so the Android app runs full-screen with zero browser bar.
6. **Unused Legacy WebGPU File:** \`src/character/core/materialEnhancer.ts\` (776 lines, imports \`three/webgpu\` & \`three/tsl\`) still exists in \`src/character/core/\` even though \`LabScene3D.tsx\` uses native \`three\` \`WebGLRenderer\` for ₹10K Android phones — verify tree-shaking / consider removing if unused.
7. **Git Repository Bloat from Static Audio:** ~2,720 MP3 + Opus files (~5,400 audio files) live directly in Git under \`public/audio/\`. Scaling to 5,000+ clips or multi-character Maya batches will require moving audio to object storage / CDN (Cloudflare R2 / Vercel Blob / S3).
8. **No Backend / Auth / Subscription Yet:** Progress, score, language, and difficulty are stored only in \`localStorage\`; multi-device sync, parent dashboard, and Play Billing / Razorpay subscriptions are planned for Phase 2.

---

## 7. Specific Questions for the Auditing Engine
1. What are the **top 5 places this app will break** on a ₹10,000 Android phone or slow 4G connection?
2. Audit our **Zustand timeline token + AudioEngine streaming + Service Worker** architecture: are there any subtle race conditions, memory leaks, or silent-audio edge cases?
3. Audit our **bilingual Hindi/English + 3-tier difficulty UX**: what confuses 3–10 yr kids or Indian parents, and what grammar/dialogue polish is needed?
4. What is the **cleanest architecture** to migrate ~3,000+ Maya 2 Native audio files out of Git to a free/cheap CDN while keeping 0ms feel and offline PWA support?
5. What exact **Google Play Console (Designed for Families)** rejections could hit this app, and how do we prevent every single one before submission?
`;

fs.writeFileSync(path.join(ROOT, "PROMPT.md"), md, "utf8");
console.log(
  `Generated PROMPT.md (${(fs.statSync(path.join(ROOT, "PROMPT.md")).size / 1024).toFixed(1)} KB, ${md.split(/\r?\n/).length} lines)`
);
