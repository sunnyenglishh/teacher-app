# Deep Technical Research Report — Expressive Interactive 3D AI Character

**Project:** `teacher-app` (वैज्ञानिक अंकल, आर्यभट्ट जी, डंडा सर)  
**Branch:** `nikhil-ai-character`  
**Date:** December 25, 2026

---

## 1. Strategic Distinction: Production Real-Time 3D vs. Research / Video Models

A critical engineering mistake in avatar projects is conflating **2D pixel-space talking-head video generators** with **real-time 3D humanoid rigs**. Our application requires interactive 3D characters that run smoothly at **30–60 FPS** in standard mobile & laptop browsers without dedicated server GPUs.

| Category | Examples | Real-Time Browser (No GPU)? | Interactive Full-Body 3D? | Verdict for `teacher-app` |
| --- | --- | :---: | :---: | --- |
| **Native 3D Real-Time Rig + Blendshapes** | Three.js / R3F + VRM/GLB + ARKit 52 + TalkingHead / Custom Orchestrator | **YES (60 FPS)** | **YES** | **PRIMARY PRODUCTION PATH** |
| **Offline Authoring & Retargeting** | Blender + Mixamo + MPFB2 + glTF-Transform / Meshopt | Build-time only | Outputs optimized GLB/VRM | **USE IN ASSET PIPELINE** |
| **Real-Time Browser Audio Lip-Sync** | Rhubarb (offline), wLipSync / HeadAudio (WASM/AudioWorklet), Web Audio FFT | **YES (<2ms CPU)** | Drives 3D visemes | **PRIMARY LIP-SYNC PATH** |
| **Server-Side Neural 3D Audio2Face** | NVIDIA Audio2Face-3D SDK, Audio2Gesture | **NO (Needs RTX/A10G)** | Drives 3D rig remotely | **Optional future Pro tier** |
| **Academic Co-Speech Gesture Models** | PantoMatrix / EMAGE, BEAT / BEAT2 | **NO (Offline Python/PyTorch)** | Outputs SMPL-X/FLAME motion | **Use to bake gesture clips offline only** |
| **2D AI Video / Diffusion Avatars** | Wav2Lip, MuseTalk, LivePortrait, SadTalker | **NO (GPU inference, 2D video)** | **NO (Flat 2D video frame)** | **REJECT for main 3D scene** (only offline Reel export) |

---

## 2. Category-by-Category Technical Research

### A. 3D Character Standard, Rigging & Rendering

1. **Keep Three.js + React Three Fiber + Drei (Score: 9.5/10)**
   - Already integrated cleanly in Next.js 16 with React 19. Switching engines to **Babylon.js** (8/10), **Godot Web** (6.5/10), **Unity WebGL** (5/10), or **Unreal Pixel Streaming** (3/10) would require a total rewrite, massive bundle bloat (10–80 MB WASM), or expensive GPU streaming servers (₹15,000–₹80,000+/mo).
   - **WebGPU note:** Three.js `WebGPURenderer` is maturing, but mobile Safari/Android WebView compatibility in 2026 still mandates WebGL2 as the default with WebGPU as an opt-in enhancement.

2. **Standardize on GLB (with VRM 1.0 conventions + ARKit 52 Blendshapes) (Score: 9.5/10)**
   - **`pixiv/three-vrm` (MIT)** provides standardized humanoid bone mapping (`hips → spine → chest → upperChest → neck → head → leftEye/rightEye → shoulder/upperArm/lowerArm/hand + 15 finger bones per hand`), `expressionManager`, `lookAt`, and `springBone` secondary physics (hair tufts, bow tie, shawl, beard, coat tails!).
   - **ARKit 52 Blend Shapes** are the de facto industry standard across TalkingHead, MediaPipe, NVIDIA Audio2Face, Ready Player Me, VRoid, and Blender rigs. Implementing ARKit 52 **plus** 15 Oculus/VRChat visemes (or mapping cleanly via config JSON) makes every future teacher model drop-in replaceable.

3. **Keep Original Identity, Replace Primitive Assembly with True Subdivided Pixar Mesh**
   - Current models (`build_scientist.py`, `build_aryabhata.py`, `build_danda_sir.py`) assemble disjoint UV spheres with weight `1.0` per bone.
   - **Recommended upgrade:** Re-author **Enhanced v2** models (`public/models/enhanced/*.glb` alongside untouched `public/models/original/*.glb` fallback) in Blender with:
     - Clean quad topology (~12k–22k tris), smooth organic shoulders/elbows/wrists/knees, **articulated 5-finger hands** (at least 3 joints × 5 fingers = 15 bones/hand or optimized 10–15 finger rig for wave/point/count 1–5!).
     - Separate **eyeballs** rotated by `Eye_L` / `Eye_R` bones with glossy clearcoat cornea + painted iris texture + soft catchlight.
     - Proper recessed **eye sockets, curved eyelids & eyelashes**, stylized sculpted hair strands (not raw spheres!), teeth & tongue inside a proper oral cavity.
     - **Baked PBR texture atlases** (BaseColor, Roughness, Normal, Ambient Occlusion) compressed to **KTX2 / Basis Universal** (512px–1024px) reducing draw calls from **19 down to 3–5**.
     - Subtle subsurface-like warm skin shading (diffuse ramp / sheen / roughness variation: matte cheeks, slightly glossier nose/lips).
   - **Bone budget target:** ~**52–65 bones** (Humanoid core 22 + Eyes 2 + Jaw 1 + Fingers 20–30 + SpringBones for hair/shawl/coat 4–6).

---

### B. Lip Synchronization (Special Focus: Hindi + English)

Hindi contains phonetic features that English-only recognizers systematically misclassify:
- **Aspirated stops & affricates:** ख, घ, छ, झ, ठ, ढ, थ, ध, फ, भ
- **Retroflex consonants:** ट, ठ, ड, ढ, ण
- **Nasal vowels & chandrabindu:** आँ, हूँ, मैं, चाँद
- **Schwa deletion / inherent 'अ'** timing
- **Bilabial plosives:** प, फ, ब, भ, म (require crisp lip seal `viseme_PP`)
- **Labiodentals:** व, फ (subtle lip-teeth contact `viseme_FF`)

**Three-Tier Hybrid Lip-Sync Strategy (Score: 9.5/10):**

1. **Tier 1 — Pre-authored Hindi/English Clips (Offline, Exact, ₹0 runtime):**
   - Replace English-only Rhubarb phonetic fallback with **Devanagari/Roman grapheme-to-phoneme (G2P) forced alignment** (or improved Hindi-aware phoneme aligner + Rhubarb hybrid) emitting timestamped **Oculus 15 visemes** (`sil, PP, FF, TH, DD, kk, CH, SS, nn, RR, aa, E, I, O, U`) + **jawOpen** weight curves.
   - Generate cues for **ALL 296 audio clips** including the currently missing **126 `opt_*` option voiceovers**!
   - Compress/bundle cues into a single compact binary/JSON index (~120 KB total gzipped) instead of 296 separate HTTP fetches.

2. **Tier 2 — Real-Time Browser Streaming / Live AI Voice (Zero Server Cost):**
   - Use **`met4citizen/HeadAudio` (MIT)** and/or **`mrxz/wLipSync` (MIT, AudioWorklet + WASM MFCC)** to extract real-time visemes directly from any Web Audio stream (`Gemini Live`, `Maya 2`, `Kokoro`, or WebRTC) with **< 5 ms latency** and zero cloud dependency.
   - Use **coarticulation smoothing** (asymmetric attack/release damping: fast close on `PP`, softer decay on vowels) + **jawOpen** coupling + **tongueUp** on `DD`/`nn`/`RR`/`L` + **lipsFunnel/pucker** on `O`/`U`.
   - Enforce **guaranteed silence closure**: when speaking stops or RMS < noise gate for 60 ms, all visemes smoothly decay to `0.0`.

3. **Tier 3 — Optional Server-Side Premium (Not required for v1):**
   - NVIDIA Audio2Face-3D SDK (open model license, but requires GPU server; Audio2Emotion restricted strictly to Audio2Face ecosystem).

**Why we reject Wav2Lip / MuseTalk / LivePortrait / SadTalker for the 3D scene:**
- Wav2Lip has **no commercial license** (LRS2 academic restriction).
- LivePortrait uses InsightFace `buffalo_l` (non-commercial research only).
- All four generate **2D video frames** requiring GPU servers, cannot rotate/interact with 3D props, cannot jump/fall in 3D space, and add 150–600 ms latency.

---

### C. Body Movement, Gestures & Procedural Animation

1. **Layered Hybrid System (Baked Clips + Procedural Skills + IK) — Score: 9.5/10**
   - **Base Layer (Idle / Posture):** Non-repetitive procedural breathing (chest/clavicle/ribcage expansion ~0.22–0.32 Hz), subtle hip weight shift, micro sway using layered Perlin/simplex noise (never simple pure sine!).
   - **Action Layer (Full/Upper Body Clips):** Clean **Mixamo** / custom Blender keyframe clips retargeted onto the standardized humanoid rig (`wave`, `explain_A`, `explain_B`, `explain_C`, `point_left`, `point_board`, `count_1..5`, `shrug`, `nod_yes`, `shake_no`, `think_chin`, `celebrate`, `fall_comedy`, `sneeze`, `yawn`).
   - **Procedural Additive Layer (Always Active):**
     - **Eye Contact & Saccades:** `Eye_L`/`Eye_R` bone lookAt camera / prop / blackboard with micro-saccades every 0.8–2.5 s, natural blinking (random 2.2–5.0 s + double blinks + blink-on-gaze-shift!).
     - **Head Prosody:** Subtle pitch/yaw nods synchronized to audio energy peaks during speech; head tilt during curiosity/listening; thinking look-up-right gaze aversion.
     - **Lightweight IK (`CCDIKSolver` / `THREE.IK`):** Right hand & pointer stick accurately track the **active blackboard tally stroke** or **3D side prop** (`Cow`, `Apple`, `Sun`) instead of waving at empty air!
   - **Secondary Motion Layer (`@pixiv/three-vrm` SpringBones or damped springs):** Soft bounce on Scientist Uncle's white hair curls & bow tie, Aryabhata Ji's saffron shawl & hair bun, and Danda Sir's belly & coat tails.

2. **Research Co-Speech Gesture Models (`PantoMatrix/EMAGE`, `BEAT/BEAT2`) — Offline Clip Factory Only (Score: 7/10)**
   - **Do NOT run EMAGE on user devices or cheap servers** (requires PyTorch GPU inference).
   - **License caution:** Check BEAT/BEAT2 dataset terms (typically non-commercial research `CC BY-NC-SA`) before deriving commercial training weights; **prefer Mixamo / custom authored Blender gestures** for clean commercial shipping!

---

### D. AI & Conversational Intelligence

To preserve the app's **₹0 core quiz mode** while enabling an **optional live AI tutor ("बात करो" mode)**:

| Architecture Option | Latency | Hindi Quality | Cost (per active min) | Recommended Use |
| --- | :---: | :---: | :---: | --- |
| **Mode A: Zero-Cost Scripted Mode (Existing, Enhanced)** | **0 ms** | Native Maya 2 | **₹0.00 / min** | Default free kids quiz (60+ Qs, offline PWA) |
| **Mode B: Gemini Live API (Speech-to-Speech)** | ~300–600 ms | **Excellent** (Native Hindi/Hinglish) | ~**₹2.00 / min** (audio in `$0.005` + out `$0.018` @ ₹86/$) | **Best Paid Live Tutor Mode** (opt-in behind Parent Gate) |
| **Mode C: OpenAI Realtime API (`gpt-realtime-2.1-mini`)** | ~300–500 ms | Very Good | ~**₹4–₹10 / min** (higher audio token rate) | Alternative enterprise option |
| **Mode D: Self-Hosted Modular (Silero VAD + Faster-Whisper + Ollama/Llama + Kokoro/Maya2)** | ~700–1,400 ms | Very Good (Maya 2 / IndicF5) | GPU server ~**₹15k–₹40k/mo** fixed | Only worthwhile at **>50k min/month** scale |
| **Mode E: Client-Side WebGPU/ONNX (`Silero VAD` + `whisper.cpp` / `Kokoro-82M`)** | ~1.5–4.0 s | Good (English; limited Hindi for Kokoro) | **₹0.00 / min** | Laptop prototype / offline fallback |

**Recommended Orchestration Framework (if Mode B/D enabled):**
- **`pipecat-ai/pipecat` (BSD-2)** or **`livekit/agents` (Apache-2.0)** for turn-taking, barge-in interruption, and WebRTC transport.
- For a simple browser-only Gemini Live integration, a **lightweight Next.js ephemeral token route + WebSocket client** avoids running a separate Python media cluster entirely!

---

### E. Voice & Speech Processing (Hindi-First Assessment)

| Tool | License | Hindi Quality | Browser/Edge? | Notes |
| --- | --- | :---: | :---: | --- |
| **Maya 2 Native** (`maya-research/maya2-native`) | **Apache 2.0** (codec: Kyutai Mimi CC-BY-4.0) | **9.5/10** | Server GPU (offline batch or streaming) | Already powers `teacher-app` (`Abhay`); 11 Indic langs + EN, 80ms streaming! |
| **AI4Bharat IndicF5** (`ai4bharat/IndicF5`) | **MIT** | **9.0/10** | Server GPU | Zero-shot voice cloning across 11 Indian languages — great for distinct voices for Aryabhata & Danda Sir! |
| **AI4Bharat IndicParler-TTS** | **Apache 2.0** | **9.0/10** | Server GPU | Prompt-controlled **emotion/prosody** (happy, angry, stern, whisper)! |
| **Kokoro-82M** (`hexgrad/kokoro`) | **Apache 2.0** | **6.5/10** (limited Indic voices) | **YES (ONNX/WASM)** | Tiny 82M params; strong for English & prototypes; check individual voice pack licenses |
| **Piper TTS** (`OHF-Voice/piper1-gpl`) | **GPL-3.0** (engine!) | **7.0/10** | YES (WASM) | **GPL copyleft warning** if embedded/distributed in closed-source binary! |
| **Silero VAD** (`snakers4/silero-vad`) / **`@ricky0123/vad-web`** | **MIT / ISC** | Lang-agnostic | **YES (ONNX ~2MB)** | Best-in-class browser barge-in & speech start/stop detector! |
| **Faster-Whisper** (`SYSTRAN/faster-whisper`) | **MIT** | **8.5/10** | Server CPU/GPU | 4× faster CTranslate2 inference for Hindi+EN STT |
| **whisper.cpp** (`ggml-org/whisper.cpp`) | **MIT** | **8.0/10** | **YES (WASM)** | Zero-server local STT fallback |
| **ElevenLabs** | Proprietary | **9.5/10** | Cloud API | Expensive (~₹7/min TTS, ~₹7+/min agent base + LLM) — reject for free tier |
| **Coqui XTTS-v2** (`idiap/coqui-ai-TTS`) | MPL-2.0 code / **CPML non-commercial weights!** | 7.5/10 | Server GPU | **Avoid weights for commercial app** |

---

### F. Visual Quality & Rendering Optimization

1. **Asset Compression Pipeline (`@gltf-transform/cli` + `meshoptimizer`/`gltfpack` + `KTX2/Basis`):**
   - Expected reduction: `scientist.glb` **3.53 MB → ~0.7–1.2 MB** (**65–80% smaller**!).
   - All 3 characters + lab: **9.68 MB → ~2.5–3.2 MB**, and **lazy-load only the selected teacher** (**~1.1 MB initial download** instead of 9.68 MB!).
2. **Material & Lighting Upgrades:**
   - Replace flat solid materials with **baked AO + soft subsurface-tinted skin texture + subtle fabric weave normal/roughness maps** on coat/kurta/shawl.
   - Add **3-point Pixar lighting rig** (warm key + cool sky fill + crisp rim light separating hair/shoulders from background!).
   - Fix `ContactShadows` to `frames={1}` or low-freq update + `resolution={256}` (saves massive mobile GPU fillrate).
   - Enable `ACESFilmicToneMapping` + gentle `toneMappingExposure = 1.05–1.12` + proper `SRGBColorSpace` for rich Pixar colors without blowing out whites.
3. **Environment Fix:**
   - Fix Danda Sir's classroom background so Scientist Lab walls never leak behind the blackboard, and replace primitive box geometry in props/environments with clean stylized meshes + baked textures.
4. **Audio Cache Fix:**
   - Replace `?v=${Date.now()}` & `cache: "no-store"` with content-hash or version-tag URLs (`?v=1.2.0`) and `cache: "force-cache"` (enables instant replay & offline PWA caching!).

---

## 3. Recommended Production Technology Stack

| Subsystem | Recommended Choice | License | Cost |
| --- | --- | --- | --- |
| 3D Engine | **Three.js + React Three Fiber + Drei** (existing) | MIT | ₹0 |
| Character Standard | **GLB + VRM-compatible Humanoid + ARKit 52 + 15 Oculus Visemes** | Open / MIT (`three-vrm`) | ₹0 |
| Rigging & Authoring | **Blender 4.x/5.x + MPFB2 (base ref only) + Mixamo Clips** | GPL tool (outputs yours) / Mixamo royalty-free | ₹0 |
| Compression | **`glTF-Transform` + `Meshopt` (`gltfpack`) + `KTX2`/`Basis`** | MIT / Apache-2.0 | ₹0 |
| Animation Controller | **Custom Modular `AnimationOrchestrator` (Layered Mixers + Bone Masks + Morph Arbiter + `CCDIKSolver`)** | In-house (MIT-safe) | ₹0 |
| Lip Sync (Offline) | **Hindi-aware Phoneme/Rhubarb-15 Viseme Cues (all 296 clips)** | MIT | ₹0 |
| Lip Sync (Live) | **`@met4citizen/headaudio` / `wLipSync` AudioWorklet WASM** | MIT | ₹0 |
| Voice Generation (Offline) | **Maya 2 Native (`Abhay`) + AI4Bharat IndicParler-TTS / IndicF5** (distinct voices per teacher!) | Apache 2.0 / MIT | ₹0 (Colab T4) |
| Live Listening / Barge-in | **`@ricky0123/vad-web` (`Silero VAD` ONNX)** | ISC / MIT | ₹0 |
| Optional Live AI Tutor | **Gemini Live API** (Parent-Gated opt-in; ephemeral token backend) | Google API ToS | ~₹2/active min |
| PWA / Offline | **`@serwist/next` Service Worker + IndexedDB** | MIT | ₹0 |
| Testing | **Node Asset Validator + Vitest (skills unit tests) + Playwright FPS benchmark** | MIT / Apache-2.0 | ₹0 |
