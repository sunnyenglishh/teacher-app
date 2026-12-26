# Repository audit

## A client-side quiz with three teachers

Scope • sunnyenglishh/teacher-app at da13eb4787a5412e9b013f74ffa82532496905ae. The remote default was main. The new nikhil-ai-character branch was published at the same commit before auditing. No tracked CI or deployment workflow surfaced. External host integrations are outside this checkout.

### Runtime map

| Layer | Evidence | Responsibility |
|---|---|---|
| Route | src/app/page.tsx, layout.tsx | Client menu, subject and teacher selection, score, replay, skip, mute, subtitles and a dynamically imported canvas. Geist fonts via Next. |
| Game | src/store/gameStore.ts | Zustand coordinates timers, authored moods, reactions, tally steps, voice playback and localStorage under teacher_app_progress_v1. |
| Content | data/*.json and data/teachers/danda_sir.json | 60 questions, 15 per subject, four choices each. Danda Sir switches to one dedicated demo question after his welcome. |
| Scene | src/components/LabScene3D.tsx | R3F renders a GLB, classroom, lab or forest with effects, animated camera, lighting and a placeholder on failure. |
| Feedback | BlackboardOverlay.tsx and SceneProps3D.tsx | Tally and subject visuals complement voice and answer feedback. Keep UI event ownership unchanged. |
| Audio | src/lib/audioEngine.ts | Singleton loads a manifest, Web Audio buffers and cues. Separate gain and analyser paths support mute, voice, music and effects. |
| Offline tools | tools/build_*.py, make_audio*.py and make_rhubarb_cues.py | Blender generation, precomputed speech and phonetic alignment. No generation job ran in this review. |

### Boundaries to preserve

Next 16.5.3, React 19.3.1, Three 0.188.0, Fiber 9.8.2, Drei 10.7.9, Zustand 5.1.1, Motion 15.0.3 and Tailwind 4.3.3 are locked. TypeScript and canvas-confetti support the UI. No application API routes, database client, microphone path, LLM conversation service or runtime TTS surfaced in src.

A timeline token guards async game progress. Correct and incorrect answers, tally explanations, streaks, scene effects, nose taps, round recovery and the Danda Sir delay must survive a character change. detectSceneContext uses authored rules. The presence of an English subject does not establish English voice support.

## What the exported rigs actually contain

| File | Bytes | Triangles | Vertices | Primitives | Base height |
|---|---|---|---|---|---|
| scientist.glb | 3,700,412 | 51,392 | 29,666 | 19 | 2.312 |
| aryabhata.glb | 3,039,856 | 38,152 | 22,170 | 18 | 2.293 |
| danda_sir.glb | 3,305,636 | 43,524 | 25,150 | 18 | 2.118 |
| lab.glb | 107,936 | 1,366 | 2,688 | 16 | 2.647 |

Primitive counts are minimum draws per model pass, excluding shadow maps, contact shadows, props and effects. Every GLB has zero embedded textures. All teachers use clearcoat and require scene lights. No compression decoder is required.

### Shared motion contract

Each teacher has one skin. Root parents Leg_L, Leg_R and Spine. Spine parents Arm_L, Arm_R and Head. No neck, shoulder chain, elbow, wrist, fingers, jaw or eye bones exist. Each of eight clips writes translation, rotation and scale on all seven joints. The 21 tracks per clip make unmasked simultaneous gestures unsafe.

The clips are idle, talking, happy_jump, angry, counting, facepalm, celebrate and sneeze. Idle loops over two seconds. Talking lasts 1.2 seconds on Scientist and Aryabhata and 1.5 on Danda Sir. The scene fades actions over 350 ms, adds group motion and damps morph weights in useFrame. The three teachers share A through H, X, blink, look_left, look_right, look_up, angry, happy and surprised.

### High-priority defect • exported face bounds

All three mesh weight arrays contain sixteen ones. A default-pose six-view render framed each teacher at about 38 units high, leaving a tiny body above stray geometry. All three declare Y displacements of -7.646 for blink on Skin and -10.441 for D on MouthCavity. Reading the Scientist binary values confirmed both minima. The game drives weights toward selected values, so the standalone view overstates persistent in-game distortion.

tools/run_tests.mjs lines 142-144 check upper Y and Z maxima only. The exporter joins parts to a head object then uses absolute-looking pivot constants on local coordinates. A coordinate-space mismatch is a hypothesis to test in Blender. Resetting defaults alone would leave excessive single-target motion.

## Speech coverage and operational risks

### Measured inventory

| Item | Finding | Consequence |
|---|---|---|
| Audio manifest | 296 entries and all referenced files present | 170 have matching cue JSON, or 57.4%. The other 126 all start with opt_. |
| Files on disk | 298 MP3s, 14,712,583 bytes and about 913 seconds including effects | bgm and kids_laugh sit outside the manifest. Preserve the effects path. |
| Rhubarb data | 171 JSON files including kids_laugh. 4,523 cue intervals across nine labels | Zero adjacent overlaps found. Maximum matching cue metadata versus MP3 length difference was about 64 ms. This does not measure articulation. |
| Voice pipeline | No explicit rhubarb field in the manifest | playClip derives the path for non-options. Generating option JSON alone would leave it unused. Populate the field or revise lookup. |

### Current playback behavior

playClip stops the previous source, waits for both decoded audio and cues and starts an AudioBufferSourceNode. getActiveRhubarbViseme scans intervals against AudioContext.currentTime minus the source start. X damps all mouth weights toward the closed basis. A missing track drives D from RMS amplitude. It cannot distinguish a rounded vowel from a bilabial closure.

stopVoice disconnects playback and resolves the pending promise. The asynchronous fetch before source creation has no equivalent generation guard inside playClip. Test a slow fetch followed by exit or replay. Guard every awaited boundary so stale work cannot restart speech. clearSceneCache keeps counting and background buffers and conditionally clears cue data.

### Load and rendering risks

All four GLBs preload, totaling 10,153,840 bytes before transfer compression. The canvas enables antialiasing, device pixel ratio 1 to 1.5, shadow maps at 1024 square, contact shadows, environment illumination and several lights. Drei requests lebombo_1k.hdr or rooitou_park_1k.hdr remotely. The menu waits up to three seconds for character readiness after starting the game. A slow environment can consume that budget.

The audio engine can start before a delayed model appears. Instrument first visible pose separately from canvas creation and audio onset. Profile remote environments, shader compilation and shadows independently before attributing stalls to polygon count.

## Browser baseline on the original application

### Six runs on the same laptop

| Teacher / pass | Menu s | Canvas s | rAF/s | p95 ms | Over 50 ms | Heap MB | HDR ms |
|---|---|---|---|---|---|---|---|
| Scientist A | 0.75 | 0.99 | 50.7 | 27.2 | 19 | 119.1 | 2,243 |
| Aryabhata A | 0.53 | 0.59 | 40.3 | 91.8 | 32 | 95.9 | 3,149 |
| Danda Sir A | 0.88 | 0.52 | 28.8 | 115.8 | 54 | 94.5 | 1,178 |
| Danda Sir B | 0.73 | 0.69 | 48.8 | 39.6 | 20 | 104.3 | 2,106 |
| Aryabhata B | 0.68 | 0.50 | 46.3 | 50.7 | 24 | 97.9 | 959 |
| Scientist B | 0.55 | 0.67 | 59.9 | 18.2 | 1 | 117.2 | 1,121 |

### How to reproduce

Use the audited commit on the feature branch, Node 26.10.0 on Windows and npm ci --ignore-scripts --no-audit --no-fund. The install completed with ESLint peer warnings. Run npm test, then npm run dev -- --hostname 127.0.0.1 --port 3219 with NEXT_TELEMETRY_DISABLED=1. No keys, external AI endpoint or production build required. Fonts and environment presets can require internet access.

Use fresh headless Chrome 159.0.8154.113 contexts, muted output, AMD Radeon Graphics via ANGLE D3D11, 1280 by 720, DPR 1. Warm the dev server. Record navigation to visible Start, wait 1.5 seconds, choose the teacher and start. Record time until a visible canvas. Wait four seconds, capture the screen, then sample successive performance.now values from requestAnimationFrame for ten seconds. Repeat in reverse order.

Divide callback count by elapsed seconds. Sort gaps and take index floor(0.95 times count). Count gaps over 50 ms. Read performance.memory.usedJSHeapSize and HDR resource duration at the end. JS heap is approximate and excludes GPU memory. Random questions, network and background work varied. The first compilation visit took 8.62 seconds to the menu and was excluded.

### What this establishes

All teachers rendered. Eight repository checks passed via node tools/run_tests.mjs. One run missed even 30 callbacks per second on average. Four of six had p95 intervals above 33.3 ms. Browser callbacks approximate pacing and do not count presented GPU frames. No mobile, sustained thermal, audio output latency, microphone, production or visual improvement claim follows from these samples.
