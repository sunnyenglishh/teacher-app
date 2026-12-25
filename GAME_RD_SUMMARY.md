# वैज्ञानिक अंकल & आर्यभट्ट जी — 3D Kids Learning App (Complete R&D Prompt & Architecture Summary)

Use this document as a complete **R&D Brief / Prompt** to brainstorm viral mechanics, monetization, new characters, retention loops, and next-gen 3D/audio upgrades.

---

## 1. Product Vision & Target Audience
- **App Name**: वैज्ञानिक अंकल — मज़ेदार 3D लर्निंग गेम (`teacher-app`)
- **Live URL**: https://teacher-app-lilac.vercel.app/
- **GitHub Repo**: https://github.com/sunnyenglishh/teacher-app
- **Target Audience**: Indian kids aged **3–7 years** (Hindi-first, playful Pixar-style 3D cartoon teachers).
- **Core Hook**: Zero-latency, zero-AI-token-cost interactive 3D cartoon teachers who react with hilarious comedy when kids tap wrong answers, teach step-by-step visually on a blackboard, and spawn live 3D props/weather matching every single question!

---

## 2. Tech Stack & Zero-Cost Architecture
- **Frontend**: Next.js 16.5.3 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4
- **3D Engine**: Three.js + React Three Fiber (`@react-three/fiber`, `@react-three/drei`)
- **State & Motion**: Zustand (`src/store/gameStore.ts`), `motion` (SVG tally animations), `canvas-confetti`
- **Audio Engine**: Pure Web Audio API (`src/lib/audioEngine.ts`) with `4.5x` boosted `GainNode` + `DynamicsCompressorNode` soft limiter + real-time FFT vocal formant lip-sync (`AnalyserNode`) + optional Rhubarb Lip Sync JSON cue loader.
- **Zero Runtime API Cost**:
  - **0 LLM calls**, **0 TTS API calls**, **0 browser `speechSynthesis`**.
  - 100% pre-generated static assets hosted directly on Vercel Edge CDN.

---

## 3. 3D Characters & Environments (Built in Blender 5.3.1)
All GLBs are lightweight (< 5 MB total) for instant mobile loading:
1. **वैज्ञानिक अंकल** (`public/models/scientist.glb`, **2.45 MB**)
   - **Environment**: Bright 3D Science Lab (`public/models/lab.glb`, **105.4 KB**) + spinning glowing 3D Atom sculpture + bubbling chemical particles + spinning globe.
   - **Design**: Smooth subdivided Pixar-style body, white spiky hair, glasses, mustache, white lab coat, wooden pointer stick, layered eyes with catchlights, 3D lips + white teeth + pink tongue.
2. **आर्यभट्ट जी** (`public/models/aryabhata.glb`, **1.88 MB**)
   - **Environment**: 3D Forest Gurukul (thatched hut, sandstone walls, wooden pillars, lush trees, golden sun, brass diya).
   - **Design**: Saffron robe, tilak, top hair bun, beard, ancient palm-leaf scroll (`ताड़पत्र`).
3. **Shared Animation Rig & Shape Keys** (both characters):
   - **8 NLA Clips (30fps)**: `idle`, `talking`, `happy_jump`, `angry`, `counting`, `facepalm`, `celebrate`, `sneeze` (blended smoothly via `crossFadeTo(0.35s)`).
   - **10 Morph Target Shape Keys**: `mouth_closed`, `mouth_aa`, `mouth_ee`, `mouth_oo`, `mouth_uu`, `mouth_m`, `blink`, `angry`, `happy`, `surprised`.
   - **Lip-Sync**: Mutually-exclusive single dominant viseme driven by real-time FFT formant bands (`THREE.MathUtils.damp`) across all multi-material SkinnedMesh primitives (zero overlap, zero jitter).

---

## 4. Content & Voice Pipeline (Maya 2 Native)
- **Voice Model**: **Maya 2 Native** (`maya-research/maya2-native`, Apache 2.0, voice: `Abhay`), generated via `tools/make_audio_maya2.py` on Google Colab T4 GPU.
- **Total Audio Clips**: **289 unique Hindi MP3s** in `public/audio/` + `manifest.json` + `bgm.mp3`:
  - `intro`, `intro_aryabhata`, `outro_high`, `outro_mid`, `sneeze` (Easter egg when tapping teacher's nose!)
  - `count_1` .. `count_10` (preloaded in Web Audio memory buffer for zero-gap counting)
  - `angry_1` .. `angry_20` + `rare_flask` + `rare_chair` (22-reaction shuffle-bag so reactions never repeat back-to-back!)
  - `happy_1` .. `happy_5`, `streak_3`
  - `q_1..60` + `exp_1..60` + `126` deduplicated `opt_*` option voiceovers (teacher reads all 4 options aloud while YouTube-Kids neon highlight rings spotlight each button!).
- **60 Kid-Friendly Questions** (`data/questions.json`, 4 subjects × 15 questions, 4 unique options each):
  - **गणित (Math)**: 15 addition questions (`1+1` to `6+4`) with live animated SVG blackboard tally lines (`1, 2, 3...`).
  - **अंग्रेज़ी (English)**: 15 ABCD + phonics/animals/fruits questions.
  - **हिंदी (Hindi)**: 15 स्वर, व्यंजन, और शब्द पहचान सवाल.
  - **विज्ञान (Science)**: 15 nature, body parts, animals, day/night, weather questions.

---

## 5. Dynamic 3D Visuals & Comedy Physics (`src/components/SceneProps3D.tsx` + `LabScene3D.tsx`)
- **Physical Character Reactions (`charFx`)**:
  - `"धड़ाम"` / `"डोल गया"` → Character physically tips over & falls down on the floor (`rotation.z = -1.22`, bounce)!
  - `"सिर चकरा गया"` / `"चक्कर"` → Character sways & wobbles in circles while golden 3D stars spin around their head!
  - `"धुआँ"` / `"भाप"` → Character trembles with rising fire/steam particles!
  - `"नोट्स उड़ गए"` → 3D paper notes swirl in mid-air!
- **Dynamic Weather & Sky (`sceneEnvFx`)**:
  - Night sky + glowing Moon & twinkling stars (`रात`/`चाँद`), falling 3D Snow (`बर्फ़`), falling 3D Rain (`बारिश`/`छाता`), 7-color 3D Rainbow (`इंद्रधनुष`), Fire embers (`आग`), Golden Sun (`सूरज`).
- **Live 3D Side Props (`sceneProp3D`)**:
  - 3D animated Cow (`गाय`/`भैंस`), 5-finger wiggling Hand (`उंगली`/`हाथ`), Lion, Elephant (waving trunk), swimming Fish, Dog, Cat, Apple, Mango, Tomato, Pomegranate, Grapes, Ball, House, Lotus, Plant Pot, Umbrella, Sailboat, Kite, Eye, Sun.

---

## 6. Automated Quality Verification (`npm test` — 8/8 Checks)
Run `npm test` (`tools/run_tests.mjs`) to verify:
1. All 4 categories have 15 questions each (60 total).
2. Every question has 4 unique options containing the exact answer.
3. All Math prompts & answers (`a + b = answer`) match.
4. All 60 `q_*` and `exp_*` clips exist in `dialogues.json`, `manifest.json`, and `public/audio/`.
5. Math dialogues match exact numbers.
6. All system & counting MP3s exist.
7. Both GLBs contain all 8 clips, 10 shape keys, and are `< 5 MB`.
8. Zero `speechSynthesis` and zero debug labels in `src/`.

---

## 7. Viral Growth & R&D Prompt Questions (For Next Iteration)
Use these prompts with your R&D team / AI:
1. **Reels / Shorts Virality**: Add a 1-tap **"Share Funny Reaction Clip"** button when the teacher falls (`धड़ाम`) or gets dizzy, auto-recording a 5-second 9:16 video with watermark for parents to share on WhatsApp/Instagram Reels.
2. **Sound Effects Layer**: Add real animal SFX (`moo`, `roar`, `meow`, `bark`, `boing`, `crash`) right when 3D props appear or the teacher falls.
3. **Daily Rewards & Sticker Book**: Kids unlock 3D stickers (Cow, Lion, Rocket, Golden Trophy) after every 5 correct answers — drives daily return habit!
4. **Parent Dashboard & Regional Languages**: Expand the exact same zero-token architecture to **Marathi, Gujarati, Tamil, Telugu, Bengali, Punjabi** + English.
5. **Bumblebee / Cocomelon Visual Polish**: High-contrast pastel-neon palettes, bouncy spring micro-interactions, and catchy 15-second celebration jingles on 3-streak / round completion.
