# Repository Audit — `sunnyenglishh/teacher-app`

**Audit Date:** December 25, 2026  
**Repository:** https://github.com/sunnyenglishh/teacher-app.git  
**Verified Remote HEAD:** `da13eb4787a5412e9b013f74ffa82532496905ae` (read-only `git ls-remote`)  
**Target Working Branch:** `nikhil-ai-character` (main branch untouched)  
**Test Baseline (`npm test`):** **8 / 8 PASSED** (`tools/run_tests.mjs`)

---

## 1. Executive Summary

`teacher-app` (**वैज्ञानिक अंकल — मज़ेदार 3D लर्निंग गेम**) is a Next.js 16 + React 19 + React Three Fiber educational quiz web application targeting Indian kids aged 3–7 years. It runs **zero runtime AI APIs**, **zero runtime TTS**, and **zero backend services**, serving 100% static assets (GLB models, pre-rendered Maya 2 Native Hindi MP3s, and precomputed Rhubarb Lip Sync JSON cues).

While the product hook and zero-cost static architecture are strong, the **3D character pipeline is severely constrained**: each character has only **7 rigid bones** (no neck, chest, clavicle, elbows, wrists, fingers, jaw, or eyes), **0 PBR textures/images**, **16 basic shape keys**, **rigid 1.0 vertex-group skinning**, **8 short baked clips (1.0–2.0 s)**, and **no conversational AI, VAD, STT, interruption, or layered animation orchestrator**.

Furthermore, existing documentation (`GAME_RD_SUMMARY.md`, `CREDITS.md`) has drifted significantly behind the actual codebase and assets on disk.

---

## 2. Software Architecture & Dependency Audit

| Layer | Technology | Version | Notes |
| --- | --- | --- | --- |
| Framework | Next.js (App Router, Turbopack) | `16.5.3` | `cacheComponents: true`, `partialPrefetching: true` |
| UI Runtime | React / React DOM | `19.3.1` | Client-only scene (`ssr: false` dynamic import) |
| Language | TypeScript | `^5` | Strict mode enabled |
| Styling | Tailwind CSS (`@tailwindcss/turbopack`) | `4.3.3` | Clean split grid layout (44/56 desktop, 46/54 mobile) |
| 3D Engine | Three.js | `^0.188.0` | WebGL2 renderer, `dpr={[1, 1.5]}`, ACES/default |
| React 3D | `@react-three/fiber` / `@react-three/drei` | `^9.8.2` / `^10.7.9` | `Environment`, `ContactShadows`, `useGLTF`, `useAnimations` |
| State | Zustand | `^5.1.1` | Monolithic 997-line `src/store/gameStore.ts` |
| UI Motion | `motion` | `^15.0.3` | SVG tally strokes, banners, screen-shake |
| FX | `canvas-confetti` | `^1.9.4` | Celebration particles |
| Backend / API | None | — | 100% static client-side SPA |
| AI / LLM / STT | None | — | Pure scripted quiz state machine |
| Tests | Node.js custom script | `tools/run_tests.mjs` | 8 structural/asset checks; zero visual/perf/unit tests |

### Key Source Files
- `src/app/page.tsx` (494 lines): Character selection menu (3 SVG avatars), category selector (5 modes), header bar, split layout, question & 4-option buttons.
- `src/components/LabScene3D.tsx` (903 lines): R3F Canvas, `CharacterGLB`, `LabRoomProps`, `ForestGurukulProps`, `SchoolClassroomProps`, `DynamicSceneEffects`, `CameraRig`.
- `src/components/SceneProps3D.tsx` (580 lines): 21 procedural primitive-based floating 3D props (cow, hand, lion, elephant, fish, etc.).
- `src/components/BlackboardOverlay.tsx` (129 lines): Animated SVG chalk tally lines for math addition.
- `src/lib/audioEngine.ts` (430 lines): Web Audio API engine (`GainNode = 2.6`, `DynamicsCompressorNode`), LRU buffer cache (max 36 clips), Rhubarb JSON cue reader, RMS amplitude fallback.
- `src/store/gameStore.ts` (997 lines): Question shuffling, timeline token cancellation, scene FX keyword detection (`detectSceneContext`), Danda Sir demo flow, audio sequencing, `localStorage` persistence (`teacher_app_progress_v1`).

---

## 3. Forensic 3D Asset & Rigging Audit (Parsed Directly from GLB Binaries)

| Asset | Size | Meshes / Prims | Vertices | Triangles | Bones | Anim Clips | Morph Targets | Textures / Images | Extensions |
| --- | ---: | :---: | ---: | ---: | :---: | :---: | :---: | :---: | --- |
| `scientist.glb` | **3.53 MB** | 1 / 19 | 29,666 | 51,392 | **7** | 8 | 16 | **0 / 0** | `KHR_materials_clearcoat` |
| `danda_sir.glb` | **3.15 MB** | 1 / 18 | 25,150 | 43,524 | **7** | 8 | 16 | **0 / 0** | `KHR_materials_clearcoat` |
| `aryabhata.glb` | **2.90 MB** | 1 / 18 | 22,170 | 38,152 | **7** | 8 | 16 | **0 / 0** | `KHR_materials_clearcoat` |
| `lab.glb` | **0.10 MB** | 16 / 16 | 2,688 | 1,366 | 0 | 0 | 0 | **0 / 0** | None |
| **TOTAL** | **9.68 MB** | **19 / 71** | **79,674** | **134,434** | — | — | — | **0 / 0** | No Draco / Meshopt / KTX2 |

### Exact Skeleton Hierarchy (Identical Across All 3 Characters)
```
Root (0,0,0.75 -> 0,0,1.05)
├── Leg_L (rigid cylinder + shoe sphere)
├── Leg_R (rigid cylinder + shoe sphere)
└── Spine (torso + vest + bow tie + neck!)
    ├── Arm_L (rigid shoulder ball + sleeve + sphere hand!)
    ├── Arm_R (rigid shoulder ball + sleeve + sphere hand + pointer stick!)
    └── Head (head sphere + nose + ears + hair spheres + glasses + eyes + lips)
```

### Critical Rigging & Geometry Deficiencies
1. **No articulated limbs:** Arms are single rigid sticks (`Arm_L`, `Arm_R`) with NO elbows, NO forearms, NO wrists, and **sphere hands with zero fingers**. Legs have NO knees, ankles, or feet.
2. **No Neck or Chest bone:** The neck is fused into `Spine`, preventing independent torso breathing, chest expansion, shoulder shrugs, and natural head-on-neck counter-tilt.
3. **Rigid 1.0 vertex weights:** `build_scientist.py` lines 237–239 assign weight `1.0` per joined primitive object. There is zero organic skin deformation.
4. **Primitive-assembled geometry:** Characters are built in Blender via `bpy.ops.mesh.primitive_uv_sphere_add` + `subsurf=1` joined together (resulting in high triangle counts ~38k–51k tris with **zero texture detail**, high overdraw, and visible seams/ball joints).
5. **18–19 separate material draw calls per character:** Every color swatch is a separate material primitive (no texture atlas / UV mapping).
6. **Zero eye-bone rigging & rigid eyelids:** Eyes are flattened spheres translating sideways inside morph targets (`look_left`, `look_right`, `look_up`) rather than spherical eyeball rotation with corneal refraction. Eyelids are flat skin-colored ovals sliding downward vertically.
7. **Zero compression:** No Draco, Meshopt, or KTX2 compression applied. 9.68 MB raw uncompressed GLBs.
8. **Morph targets missing standard compatibility:** Has Rhubarb 9 (`A, B, C, D, E, F, G, H, X`) + 7 custom keys (`blink`, `look_left`, `look_right`, `look_up`, `angry`, `happy`, `surprised`). Missing `look_down`, `sad`, `confused`, `curious`, `smile`, `jawOpen`, asymmetric L/R controls, and all 52 ARKit blend shapes.

### Animation Clip Inventory (Baked NLA, 30 fps)
| Clip | `scientist.glb` | `aryabhata.glb` | `danda_sir.glb` | Quality Observation |
| --- | ---: | ---: | ---: | --- |
| `idle` | 2.00 s | 2.00 s | 2.00 s | Minimal 2° spine sway + 4° head tilt; visibly repetitive loop |
| `talking` | 1.20 s | 1.20 s | 1.50 s | Fixed cyclic arm flapping; disconnected from speech rhythm |
| `happy_jump` | 1.00 s | 1.00 s | 1.40 s | Full root Z hop + both arms straight up |
| `angry` | 1.13 s | 1.13 s | 1.07 s | Rigid leg stomp + head shake |
| `counting` | 1.00 s | 1.00 s | 1.00 s | Right arm wave towards left; no fingers |
| `facepalm` | 1.40 s | 1.40 s | 1.67 s | Single-bone arm raise near face (clips through glasses/pointer) |
| `celebrate` | 1.60 s | 1.60 s | 1.20 s | Alternating hops, rigid pose reset |
| `sneeze` | 1.07 s | 1.07 s | 1.13 s | Pull back + snap forward |

---

## 4. Audio & Lip-Sync Pipeline Audit

- **Disk footprint:** **298 MP3 files** totaling **14.03 MB** in `public/audio/` (`manifest.json` tracks 296 entries; `opt_*.mp3` = 126 files; `data/option_audio_map.json` = 139 entries).
- **Lip-sync JSON cues:** **171 Rhubarb JSON files** totaling **244.6 KB** in `public/audio/lipsync/`.
  - Generated offline on Windows using `Rhubarb-Lip-Sync-1.13.0` with `-r phonetic` (English phonetic recognizer applied to **Hindi** audio — causes accuracy mismatch on retroflex, aspirated, and nasal Hindi consonants like ट, ठ, ड, ढ, ध, भ, ङ, ण).
  - **0 of 296** manifest entries include an explicit `rhubarb` field; `audioEngine.ts` relies on implicit path fallback `/audio/lipsync/${id}.json`.
  - **126 `opt_*.mp3` option voiceovers have NO Rhubarb JSON cues**, silently falling back to simple RMS time-domain amplitude driving only shape key `D` (open/close flap).
- **Runtime voice chain (`src/lib/audioEngine.ts`):**
  - `voiceGain` = `2.6` (docs incorrectly say `4.5x`).
  - `DynamicsCompressorNode` (`threshold: -12`, `ratio: 4`, `knee: 18`).
  - `bgmGain` = `0.1`.
  - `AnalyserNode` (`fftSize: 512`, `smoothingTimeConstant: 0.45`).
  - **Critical Caching Bug:** Both `loadManifest()` and `fetchBuffer()` append `?v=${Date.now()}` with `{ cache: "no-store" }`, **completely bypassing browser and CDN caching** and re-downloading MP3s on every cache eviction!
  - **FFT Formant Gap:** Comments describe FFT vocal formant bands, yet `getLipSyncFrame()` only computes RMS amplitude (`getByteTimeDomainData`) when Rhubarb cues are absent — `freqData` is allocated but **never read**!

---

## 5. Documentation Drift & Active Bugs Identified

| # | Severity | Finding | Location |
| --- | :---: | --- | --- |
| 1 | **High** | Danda Sir's classroom renders **Scientist Lab walls & glowing blue window** behind his blackboard (`if (!isAryabhata)` instead of `if (!isAryabhata && !isDandaSir)`). | `src/components/LabScene3D.tsx:834` |
| 2 | **High** | All 4 GLBs (**9.68 MB**) are unconditionally preloaded via `useGLTF.preload(...)` at module evaluation, even when the user picks only one teacher. | `src/components/LabScene3D.tsx:899-902` |
| 3 | **High** | `?v=${Date.now()}` + `cache: "no-store"` defeats HTTP/CDN caching for `manifest.json` and every MP3. | `src/lib/audioEngine.ts:63,150` |
| 4 | **Medium** | `danda_sir` demo stops after 1 hardcoded question (`2 + 2 = ?`), lacks multi-question integration, and uses an untracked `setTimeout(..., 9000)` that can leak across rapid interactions. | `src/store/gameStore.ts:472-505` |
| 5 | **Medium** | Rhubarb keys (`A..H, X`) are lerped with frame-rate-dependent `lerp(inf, target, Math.min(1, delta*21))` while legacy/mood keys use exponential `damp()` — inconsistent blending and potential mouth snap on slow devices. | `src/components/LabScene3D.tsx:222-276` |
| 6 | **Medium** | Unused `freqData` buffer allocated in `LabAudioEngine`; code claims FFT formant tracking but uses single-band RMS fallback. | `src/lib/audioEngine.ts:42,96,395` |
| 7 | **Medium** | No animation layering or bone ownership: single `AnimationAction` replaces entire body (`crossFadeTo(0.35s)`), so teacher cannot breathe, gesture, look, and talk independently. | `src/components/LabScene3D.tsx:102-119` |
| 8 | **Low** | Hardcoded Windows paths (`D:/Blender/blender.exe`, `C:/Python312/python.exe`, `rhubarb.exe`) in `tools/*.py` break reproducibility on Linux/macOS CI. | `tools/build_*.py`, `tools/make_rhubarb_cues.py` |
| 9 | **Low** | `GAME_RD_SUMMARY.md` and `CREDITS.md` contain outdated counts (claim 2 characters, 10 shape keys, Piper TTS, 2.45 MB GLB, 4.5× gain). | `GAME_RD_SUMMARY.md`, `CREDITS.md` |
| 10 | **Low** | `react-hooks/exhaustive-deps` / `useGameStore` monolithic coupling (997 lines) mixes audio sequencing, UI state, physics FX, and character logic. | `src/store/gameStore.ts` |

---

## 6. Character Skills Readiness Matrix (Baseline vs. Target)

| Skill | Name | Current Status | Gap Summary |
| --- | --- | :---: | --- |
| 01 | Advanced Lip Sync | **Partial (40%)** | Rhubarb JSON on 171/298 clips (English phonetic model on Hindi); RMS-only flap on 126 option clips; no jaw bone, no streaming visemes. |
| 02 | Hand Gestures | **Minimal (15%)** | Rigid stick arms, sphere hands with zero fingers; only 1.2s cyclic `talking` loop. No pointing/counting/wave/palm gestures. |
| 03 | Facial Expressions | **Partial (35%)** | Only 3 moods (`angry`, `happy`, `surprised`) + red skin tint; missing sadness, confusion, curiosity, excitement, smile, micro-expressions. |
| 04 | Eye Movement | **Partial (35%)** | Random 1.3–2.8s saccades + blink oval; no gaze targeting, no `look_down`, no corneal catchlight rotation, no natural eyelid curves. |
| 05 | Head Movement | **Minimal (20%)** | Baked into short clips + tiny sine sway on whole `groupRef`; no neck bone, no agree nod, no disagree shake, no speech prosody nod. |
| 06 | Breathing | **Minimal (10%)** | No chest/clavicle bone; only tiny 0.02m spine bounce in 2s `idle` clip. |
| 07 | Body Language | **Minimal (15%)** | No weight shifting, hips, knees, torso twist, or relaxed posture variations. |
| 08 | Listening Behaviour | **Missing (0%)** | Zero microphone, VAD, interruption handling, or acknowledgement nods. |
| 09 | Thinking Behaviour | **Minimal (20%)** | Static gaze up-right (`gx=0.85, gy=0.9`) when `faceMood === "thinking"`; no brow knit, hand-to-chin, or transition easing. |
| 10 | Emotion Engine | **Minimal (25%)** | Simple keyword match (`detectSceneContext`) + binary right/wrong reaction; no intensity scaling, arousal/valence model, or smooth blending. |
| 11 | Personality Engine | **Partial (30%)** | `danda_sir.json` prototypes persona rules & 7 states, but scientist & aryabhata remain hardcoded in `gameStore.ts`. |
| 12 | Idle Behaviour | **Minimal (15%)** | Single 2-second loop; visibly robotic after 4–6 seconds. |
| 13 | Animation Orchestrator | **Missing (5%)** | Single `crossFadeTo` clip player; no priority stack, bone masks, morph arbiter, additive layers, or interruption recovery. |

---

## 7. Performance Baseline (Measured Static & Architectural Profile)

*Note: Headless browser FPS profiling requires a live browser GPU/SwiftShader runtime; exact static budgets & draw-call bottlenecks measured directly from the repository are below.*

| Metric | Current Value | Target (Mid-Range Laptop / Android) | Status |
| --- | --- | --- | :---: |
| Initial GLB Preload Payload | **9.68 MB** (all 4 GLBs upfront) | **< 2.5 MB** active character + room (Meshopt/Draco) | Over Budget (3.9×) |
| Active Character Triangles | 38,152 – **51,392 tris** | 12,000 – 25,000 tris (mobile-safe Pixar topology) | High (no LOD) |
| Material / Draw Calls (Character) | **18–19** primitives/mats | **3–6** atlased PBR materials | High |
| Texture Memory | 0 MB (flat colors) | 4–8 MB KTX2/Basis (512–1024px) | Unoptimized look |
| Audio Payload (Full Repo) | 14.03 MB (298 MP3s) | Stream/lazy-load + browser cache enabled | Cache broken |
| `useFrame` Allocations | Clean (refs reused) | Zero GC churn per frame | Good |
| Dynamic Shadow Map | `1024×1024` + `ContactShadows` | Baked/throttled `ContactShadows` (`frames={1}` or `resolution={256}`) | Expensive on mobile |
| Runtime API / LLM Cost | **₹0 / month** | **₹0** (core quiz) + opt-in AI mode | Excellent |
