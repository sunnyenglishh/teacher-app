# 3D Teacher Kids Learning App — Complete Project & Audit Prompt (`PROMPT.md`)

> **Instructions for Reviewing AI / Principal Engineer:**
> You are conducting a deep, brutal technical + product + performance audit of **3D Teacher Kids Learning App** (`D:\teacher-app`), a Next.js + Three.js 3D bilingual (**Hindi + English**) educational quiz game for Indian children aged **3–10 years**, targeting **₹10,000 budget Android phones**, mobile web, and **Google Play Store (Android TWA)**.
>
> Please inspect every architecture detail, file path, state flow, and known gap below and deliver:
> 1. **Critical Runtime Breakpoints & Bugs** (audio race conditions, caching traps, WebGL context loss, memory leaks on 2–4 GB RAM Android phones, language/difficulty edge cases).
> 2. **Voice, Lip-Sync & 3D Quality Audit** (Maya 2 Native multi-character voice unification, Rhubarb lip-sync coverage, Hard Math procedural audio gap, Meethi Madam 3D visual appeal).
> 3. **Child UX, Pedagogy & Indian Virality Audit** (3–5 / 6–8 / 8–10 yr progression, parent trust, WhatsApp shareability, ₹99–₹199/mo subscription readiness).
> 4. **Google Play Store (Designed for Families) Compliance Audit** (TWA signed APK/AAB, `assetlinks.json`, Privacy Policy, COPPA/Families policy, offline PWA).
> 5. **Prioritized Fix Roadmap (P0 / P1 / P2)** citing exact file paths.

---

## 1. Project Identity & Live Endpoints
- **Local Workspace:** `D:\teacher-app`
- **GitHub Repository:** `https://github.com/sunnyenglishh/teacher-app` (`main` branch)
- **Live Vercel Production URL:** `https://teacher-app-lilac.vercel.app/`
- **Privacy Policy URL:** `https://teacher-app-lilac.vercel.app/privacy`
- **Web App Manifest:** `https://teacher-app-lilac.vercel.app/manifest.json`
- **Root Service Worker:** `https://teacher-app-lilac.vercel.app/sw.js`
- **Target Hardware:** Low-end ₹10,000 Android phones (2–4 GB RAM, weak GPU, 4G/slow networks) + Desktop + Android TWA.

---

## 2. Tech Stack & Core Guardrails (`package.json`)
- **Framework:** Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript
- **3D Rendering:** Three.js `^0.188.0`, `@react-three/fiber`, `@react-three/drei`, `meshoptimizer` (Meshopt-compressed GLBs)
- **State & UI:** Zustand `^5.1.1`, Motion (`motion`), Tailwind CSS v4, `lucide-react`, `canvas-confetti`
- **Strict Zero-Runtime-AI Guardrail:** ZERO runtime LLM/TTS API calls, ZERO `window.speechSynthesis`, ZERO debug badges, ZERO background music (permanently disabled per user request).

---

## 3. Complete Repository Inventory (Every File, Path, Size & Line Count)

### 3.1 Application Source Code (`src/` — 36 files)
- `src/app/api/models/[name]/route.ts` (2.2 KB, 76 lines)
- `src/app/favicon.ico` (14.7 KB)
- `src/app/globals.css` (16.7 KB, 675 lines)
- `src/app/layout.tsx` (1.8 KB, 53 lines)
- `src/app/page.tsx` (40.2 KB, 913 lines)
- `src/app/privacy/page.tsx` (2.9 KB, 67 lines)
- `src/character/config/profiles.ts` (5.6 KB, 156 lines)
- `src/character/controller/AnimationOrchestrator.ts` (7.6 KB, 215 lines)
- `src/character/core/assetManager.ts` (14.2 KB, 434 lines)
- `src/character/core/boneMapper.ts` (5.1 KB, 152 lines)
- `src/character/core/deviceProfile.ts` (3.9 KB, 131 lines)
- `src/character/core/intentDetector.ts` (1.8 KB, 54 lines)
- `src/character/core/materialEnhancer.ts` (25.9 KB, 777 lines)
- `src/character/core/morphArbiter.ts` (5.6 KB, 163 lines)
- `src/character/core/proceduralTextures.ts` (9.6 KB, 309 lines)
- `src/character/core/reducedMotionStore.ts` (2.0 KB, 80 lines)
- `src/character/core/types.ts` (4.1 KB, 192 lines)
- `src/character/index.ts` (1.1 KB, 38 lines)
- `src/character/skills/BodyLanguageSkill.ts` (2.2 KB, 69 lines)
- `src/character/skills/BreathingSkill.ts` (1.5 KB, 44 lines)
- `src/character/skills/EmotionEngineSkill.ts` (2.6 KB, 67 lines)
- `src/character/skills/EyeMovementSkill.ts` (1.8 KB, 64 lines)
- `src/character/skills/FacialExpressionsSkill.ts` (2.8 KB, 76 lines)
- `src/character/skills/HandGesturesSkill.ts` (2.7 KB, 72 lines)
- `src/character/skills/HeadMovementSkill.ts` (2.3 KB, 62 lines)
- `src/character/skills/IdleBehaviourSkill.ts` (3.2 KB, 102 lines)
- `src/character/skills/LipSyncSkill.ts` (1.7 KB, 64 lines)
- `src/character/skills/ListeningSkill.ts` (0.8 KB, 29 lines)
- `src/character/skills/PersonalitySkill.ts` (1.9 KB, 51 lines)
- `src/character/skills/SecondaryMotionSkill.ts` (2.5 KB, 74 lines)
- `src/character/skills/ThinkingSkill.ts` (0.9 KB, 33 lines)
- `src/components/BlackboardOverlay.tsx` (5.4 KB, 125 lines)
- `src/components/LabScene3D.tsx` (38.0 KB, 1018 lines)
- `src/components/SceneProps3D.tsx` (18.2 KB, 580 lines)
- `src/lib/audioEngine.ts` (38.6 KB, 1205 lines)
- `src/store/gameStore.ts` (51.7 KB, 1410 lines)

### 3.2 Datasets & Character/Voice Configs (`data/` — 8 files)
- `data/dialogues.json` (137.1 KB, 5093 lines)
- `data/hard_questions.json` (16.3 KB, 363 lines)
- `data/option_audio_map.json` (13.9 KB, 407 lines)
- `data/option_audio_map_en.json` (18.0 KB, 495 lines)
- `data/questions.json` (80.8 KB, 4303 lines)
- `data/teachers/danda_sir.json` (2.8 KB, 92 lines)
- `data/teachers/meethi_madam.json` (4.1 KB, 109 lines)
- `data/voice_profiles.json` (1.9 KB, 51 lines)

### 3.3 Blender 3D, Audio, Lip-Sync & Test Scripts (`tools/` — 27 files)
- `tools/.audio_cache/hashes.json` (5.2 KB, 165 lines)
- `tools/.piper_cache/hashes.json` (10.0 KB, 291 lines)
- `tools/.piper_cache/hi_IN-rohan-medium.onnx` (61740.2 KB)
- `tools/.piper_cache/hi_IN-rohan-medium.onnx.json` (6.2 KB, 610 lines)
- `tools/add_bilingual_en.mjs` (13.0 KB, 160 lines)
- `tools/blender/enhance_teachers.py` (8.8 KB, 246 lines)
- `tools/blender/README.md` (2.0 KB, 46 lines)
- `tools/build_aryabhata.py` (24.2 KB, 457 lines)
- `tools/build_danda_sir.py` (23.6 KB, 435 lines)
- `tools/build_enhanced.py` (15.9 KB, 356 lines)
- `tools/build_meethi_madam.py` (28.4 KB, 558 lines)
- `tools/build_prompt_md.mjs` (14.6 KB, 188 lines)
- `tools/build_scientist.py` (28.4 KB, 673 lines)
- `tools/compress_audio.mjs` (2.7 KB, 101 lines)
- `tools/expand_200_questions.py` (44.4 KB, 312 lines)
- `tools/gen_english_options.py` (3.7 KB, 88 lines)
- `tools/gen_english_voices.py` (9.0 KB, 182 lines)
- `tools/gen_hard_voices.py` (3.3 KB, 80 lines)
- `tools/gen_meethi_questions.py` (3.2 KB, 83 lines)
- `tools/make_audio.py` (8.9 KB, 271 lines)
- `tools/make_audio_maya2.py` (2.6 KB, 87 lines)
- `tools/make_rhubarb_cues.py` (2.5 KB, 80 lines)
- `tools/merge_mixamo.py` (4.0 KB, 128 lines)
- `tools/run_tests.mjs` (14.2 KB, 259 lines)
- `tools/sync_option_audio.py` (3.3 KB, 120 lines)
- `tools/test_character_skills.mjs` (6.9 KB, 149 lines)
- `tools/test_enhanced.py` (2.6 KB, 53 lines)

### 3.4 3D Character & Scene Models (`public/models/` — 8 files)
- `public/models/aryabhata.glb` (554.5 KB)
- `public/models/danda_sir.glb` (587.0 KB)
- `public/models/enhanced/aryabhata.glb` (711.0 KB)
- `public/models/enhanced/danda_sir.glb` (741.2 KB)
- `public/models/enhanced/scientist.glb` (816.7 KB)
- `public/models/lab.glb` (22.8 KB)
- `public/models/meethi_madam.glb` (314.5 KB)
- `public/models/scientist.glb` (648.6 KB)

### 3.5 PWA & Public Root Files (`public/`)
- `public/manifest.json` (Web App Manifest: `id: "/"`, `display: "standalone"`, `prefer_related_applications: false`, 192px & 512px `any` + `maskable` icons)
- `public/sw.js` (Root PWA Service Worker registered in `src/app/layout.tsx` for Android installability)
- `public/audio-sw.js` (Audio SW v4 — explicitly bypasses `.json` & HTTP Range requests)
- `public/icons/icon-192.png` (76.2 KB)
- `public/icons/icon-512.png` (468.5 KB)

### 3.6 Audio & Lip-Sync Asset Breakdown (`public/audio/`)
- **Total Manifest Entries (`public/audio/manifest.json`):** **2720**
- **MP3 Files:** 2722 | **Opus Files (32 kbps mobile saver):** 2722
- **Rhubarb Lip-Sync JSON Cues (`public/audio/lipsync/`):** 522
- **English Voiceover Clips (`en_*`):** 1479 (includes **409** spoken English option clips `en_opt_*`, all 4 teachers' welcome/ok/no/streak/farewell, 220 base Qs male+female, 36 Hard Qs, counting 1..10)
- **Meethi Madam Female Hindi Question Clips (`mq_*`):** 256
- **Hard 8–10yr Question Clips (`*80xx`):** 259

---

## 4. Detailed Architecture & Runtime Flows

### 4.1 3D Character & Scene Architecture
- **Files:** `src/components/LabScene3D.tsx`, `src/components/SceneProps3D.tsx`, `src/character/config/profiles.ts`, `src/character/core/assetManager.ts`, `src/character/core/deviceProfile.ts`
- **4 Distinct 3D Teachers (Blender 5.3.1 headless Python scripts + Meshopt `gltfpack -cc -vp 14 -vn 12`):**
  1. `scientist` (**वैज्ञानिक अंकल / Scientist Uncle**): Science Lab background, lab coat, glasses, spiky white hair.
  2. `aryabhata` (**आर्यभट्ट जी / Aryabhata Ji**): Gurukul Ashram background, saffron dhoti/angavastram, tilak, beard.
  3. `danda_sir` (**डंडा सर / Danda Sir**): School Classroom background, dhoti-kurta, round gold glasses, wooden cane anchored in right hand, 12s idle yawn timer.
  4. `meethi_madam` (**मीठी मैडम / Meethi Madam**): Pastel Kindergarten Classroom (bunting flags, green board, desk, apple), flared magenta silk saree + gold blouse + pallu + bangles + red bindi + back bun with white jasmine gajra (`/models/meethi_madam.glb?v=3`).
- **Lip-Sync & Expressions:**
  - Basis shape key = 100% closed mouth (teeth & tongue hidden inside head).
  - Exact 9 Rhubarb phonetic shape keys (`A..H, X`) + real 3D eyelids (`blink`), eye gaze (`look_left`, `look_right`, `look_up`), and moods (`happy`, `angry`, `surprised`).
  - Dual-source lip-sync: prefers offline Rhubarb JSON cues when available, falls back smoothly to real-time Web Audio `AnalyserNode` FFT vocal formant bands.
- **Dialogue-Reactive 3D FX (`detectSceneContext` in `src/store/gameStore.ts`):**
  - Dynamically triggers night/stars, falling snow, rain, fire (word-boundary guarded so `आगे` never falsely triggers fire), rainbow, sun, dizzy swirl, fall, ear steam, and 20+ 3D props (cow + moo SFX, lion, elephant, fish, dog, cat, fruits, kite, lotus, sun, etc.).

### 4.2 Game State Machine, Difficulty & Bilingual Routing (`src/store/gameStore.ts`, `src/app/page.tsx`)
- **Strict 3-Tier Zero-Overlap Difficulty Pools:**
  - **Easy (3–5 yrs):** Single-digit sums (`<=9`), `A for Apple`, `क से कमल`, toddler science, pure color swatch matching.
  - **Medium (6–8 yrs):** Larger sums, English opposites/animal babies/calendar, Hindi विलोम & national symbols, intermediate science, object-color matching.
  - **Hard (8–10 yrs):** `data/hard_questions.json` (36 bilingual questions: Mars, Jupiter, Photosynthesis, Gravity, 206 bones, Boiling/Freezing points, Past Tense/Plurals/Synonyms, Hindi मुहावरे/पर्यायवाची, Color mixing) + 25 procedural 2-digit `+ − ×` Hard Math questions (`id: 9000..9024`).
- **Bilingual Hindi/English Switching (`lang: "hi" | "en"`):**
  - Start screen + Header active-pill `हिं | EN` switcher persisted in `localStorage` (`teacher_app_lang_v1`).
  - Dynamically switches UI labels, prompts (`prompt`/`promptEn`), options (`options`/`optionsEn`), funny per-teacher satire subtitles, AND spoken audio (`resolveIntroClip`, `resolveQuestionClip`, `resolveOptionClip`, `resolveExpClip`).
- **Anti-Spam Explanation Lock:**
  - On wrong answer, `isExplaining: true` blocks rapid option mashing while the teacher explains & counts, playing a gentle Web Audio `"टू-टू!"` double beep (`audioEngine.playSpamBeep()`).
- **Audio Engine (`src/lib/audioEngine.ts`):**
  - Progressive `HTMLAudioElement` streaming + Web Audio `GainNode` (2.8x Opus / 3.8x MP3) + `DynamicsCompressorNode` (`-6 dB` limiter).
  - Background music permanently disabled.
  - `manifest.json` fetched with `cache: "no-cache"` (`ASSET_VERSION = "7"`).

### 4.3 Locked Maya 2 Native Voice Profiles (`data/voice_profiles.json`)
```json
{
  "engine": "maya-research/maya2-native",
  "package": "maya3 (Maya3TTS.from_pretrained('maya-research/maya2-native'))",
  "loudnessTarget": "loudnorm=I=-11:TP=-1.0:LRA=6,volume=1.35,alimiter=limit=0.95",
  "allAvailableMaya2Voices": [
    "Ahana",
    "Vaidehi",
    "Malini",
    "Charvi",
    "Jahnavi",
    "Nivedita",
    "Ishwari",
    "Vrinda",
    "Kayal",
    "Tanushree",
    "Abhay",
    "Siddhant",
    "Vasant",
    "Nakul",
    "Anirban",
    "Satvik",
    "Ritvik",
    "Sreekar",
    "Shaunak",
    "Akshat"
  ],
  "teachers": {
    "scientist": {
      "name": "वैज्ञानिक अंकल",
      "nameEn": "Scientist Uncle",
      "mayaVoice": "Ritvik",
      "langs": [
        "hi",
        "en"
      ],
      "fallbackEdgeVoiceHi": "hi-IN-MadhurNeural",
      "fallbackEdgeVoiceEn": "en-IN-PrabhatNeural",
      "tone": "lively, funny, playful male scientist"
    },
    "aryabhata": {
      "name": "आर्यभट्ट जी",
      "nameEn": "Aryabhata Ji",
      "mayaVoice": "Siddhant",
      "langs": [
        "hi",
        "en"
      ],
      "fallbackEdgeVoiceHi": "hi-IN-MadhurNeural",
      "fallbackEdgeVoiceEn": "en-IN-PrabhatNeural",
      "tone": "calm, wise, dignified Gurukul sage"
    },
    "danda_sir": {
      "name": "डंडा सर",
      "nameEn": "Danda Sir",
      "mayaVoice": "Abhay",
      "langs": [
        "hi",
        "en"
      ],
      "ffmpegFilter": "asetrate=24000*0.92,aresample=24000,atempo=1.07,bass=g=4:f=140,loudnorm=I=-11:TP=-1.0:LRA=6",
      "fallbackEdgeVoiceHi": "hi-IN-MadhurNeural",
      "fallbackEdgeVoiceEn": "en-IN-PrabhatNeural",
      "tone": "deep, heavy, booming strict-but-funny schoolmaster"
    },
    "meethi_madam": {
      "name": "मीठी मैडम",
      "nameEn": "Meethi Madam",
      "mayaVoice": "Ahana",
      "langs": [
        "hi",
        "en"
      ],
      "fallbackEdgeVoiceHi": "hi-IN-SwaraNeural",
      "fallbackEdgeVoiceEn": "en-IN-NeerjaNeural",
      "tone": "sweet, gentle, warm young Indian female kindergarten teacher"
    }
  }
}
```

---

## 5. Automated Verification Suite (`tools/run_tests.mjs` — 11/11 PASS)
1. 220 base questions cover all 5 categories (`math:50, english:50, hindi:50, science:50, colors:20`).
2. 4 unique options per question & valid answer.
3. Math `a + b = answer` accuracy.
4. All 220 base `q_<id>` & `exp_<id>` synced in dialogues, manifest, and MP3s.
5. Math dialogues match exact numbers (digits or bilingual Hindi+English).
6. Core system & counting MP3s exist.
7. All 3 original GLBs pass clips, Rhubarb keys, `<5 MB`, zero lip spikes.
8. UI & Store Guardrails: zero `speechSynthesis`, zero debug badges, zero broken emojis, anti-spam lock, `no-cache` manifest, `.json` SW bypass, EN/HI option routing.
9. Strict 3-tier Hard 8–10yr bank (36 questions + 252 bilingual voices).
10. 100% English Voiceover Pack (all 4 teachers + 220 Qs) + Meethi Madam GLB + 220 female Hindi Qs.
11. PWA & Play Store readiness (`manifest.json`, `sw.js`, icons, `/privacy`).

---

## 6. Known Gaps, Tech Debt & Risk Areas (Audit Targets!)
1. **Procedural Hard Math (`id: 9000..9024`) Has No Spoken Audio:** The 25 randomly generated 2-digit Hard Math questions display cleanly on screen but currently have no pre-recorded audio clips (whereas all 36 static Hard Science/English/Hindi/Colors questions DO have full Hindi+English audio).
2. **Mixed Voice Engines (Maya 2 Native vs Edge-TTS):** Base Hindi voices for Scientist/Aryabhata/Danda Sir used Maya 2 Native (Colab T4 GPU), while Meethi Madam's 220 Hindi Qs, all 926 English clips, 252 Hard clips, and 409 English options were generated with `edge-tts` (`SwaraNeural`, `NeerjaNeural`, `PrabhatNeural`, `MadhurNeural`). Goal: unify ALL 4 teachers on official **Maya 2 Native** voices (`Ritvik`, `Siddhant`, `Abhay`, `Ahana`) using parallel GPU batches (Google Colab CLI / Modal / Kaggle T4 x2).
3. **Offline Rhubarb Lip-Sync Coverage:** Core 522 clips have offline Rhubarb JSONs; newly added `mq_*`, `en_*`, `en_opt_*`, and `80xx` clips currently rely on real-time FFT formant fallback until Rhubarb batch processing runs on them.
4. **Meethi Madam 3D Visual Quality:** Built from procedural Blender primitives; user's son wants Meethi Madam to look significantly prettier (more refined Disney/Pixar proportions & hair).
5. **Android TWA Signed APK & `assetlinks.json`:** User needs to download with `Signing key: New` in PWABuilder (under *All Settings*) to obtain `signed.apk` + `assetlinks.json`, then commit `public/.well-known/assetlinks.json` so the Android app runs full-screen with zero browser bar.
6. **Unused Legacy WebGPU File:** `src/character/core/materialEnhancer.ts` (776 lines, imports `three/webgpu` & `three/tsl`) still exists in `src/character/core/` even though `LabScene3D.tsx` uses native `three` `WebGLRenderer` for ₹10K Android phones — verify tree-shaking / consider removing if unused.
7. **Git Repository Bloat from Static Audio:** ~2,720 MP3 + Opus files (~5,400 audio files) live directly in Git under `public/audio/`. Scaling to 5,000+ clips or multi-character Maya batches will require moving audio to object storage / CDN (Cloudflare R2 / Vercel Blob / S3).
8. **No Backend / Auth / Subscription Yet:** Progress, score, language, and difficulty are stored only in `localStorage`; multi-device sync, parent dashboard, and Play Billing / Razorpay subscriptions are planned for Phase 2.

---

## 7. Specific Questions for the Auditing Engine
1. What are the **top 5 places this app will break** on a ₹10,000 Android phone or slow 4G connection?
2. Audit our **Zustand timeline token + AudioEngine streaming + Service Worker** architecture: are there any subtle race conditions, memory leaks, or silent-audio edge cases?
3. Audit our **bilingual Hindi/English + 3-tier difficulty UX**: what confuses 3–10 yr kids or Indian parents, and what grammar/dialogue polish is needed?
4. What is the **cleanest architecture** to migrate ~3,000+ Maya 2 Native audio files out of Git to a free/cheap CDN while keeping 0ms feel and offline PWA support?
5. What exact **Google Play Console (Designed for Families)** rejections could hit this app, and how do we prevent every single one before submission?
