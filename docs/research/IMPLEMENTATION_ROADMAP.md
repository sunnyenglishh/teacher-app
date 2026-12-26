# Modular Architecture & 10-Phase Implementation Roadmap

**Target Branch:** `nikhil-ai-character`  
**Rule:** Zero breaking changes to existing UI, quiz logic, or original GLB fallbacks. Every phase is tested independently with small, reversible commits.

---

## 1. Proposed Modular Architecture (Adapted to `teacher-app`)

```text
src/character/
├── core/
│   ├── types.ts                    # BoneMap, MorphMap, SkillContext, SkillOutput, CharacterProfile
│   ├── boneMapper.ts               # Maps VRM/Mixamo/Legacy-7 bones via JSON config (zero hardcoding!)
│   ├── morphArbiter.ts             # Conflict-free blending for ARKit 52 + Oculus 15 + Legacy keys
│   └── configLoader.ts             # Loads teacher profile JSON + Original/Enhanced fallback
├── skills/
│   ├── LipSyncSkill.ts             # Skill 01: Hindi/EN visemes + HeadAudio/wLipSync live + silence gate
│   ├── HandGesturesSkill.ts        # Skill 02: Wave, explain, open palm, point (IK), count 1-5, fingers
│   ├── FacialExpressionsSkill.ts   # Skill 03: 8 emotions + micro-expressions + intensity curve
│   ├── EyeMovementSkill.ts         # Skill 04: Blink + double-blink + saccades + gaze target + eyelids
│   ├── HeadMovementSkill.ts        # Skill 05: Nod yes/no, tilt, speech-prosody nods, neck coupling
│   ├── BreathingSkill.ts           # Skill 06: Non-linear chest/clavicle/rib breathing cycle
│   ├── BodyLanguageSkill.ts        # Skill 07: Weight shift, posture, torso twist, shoulder shrug
│   ├── ListeningSkill.ts           # Skill 08: Eye contact, acknowledgement nods, barge-in stop
│   ├── ThinkingSkill.ts            # Skill 09: Gaze aversion, brow knit, subtle chin/hand cue
│   ├── EmotionEngineSkill.ts       # Skill 10: Valence/arousal model + context-driven transitions
│   ├── PersonalitySkill.ts         # Skill 11: Per-character traits (energy, warmth, strictness, quirks)
│   └── IdleBehaviourSkill.ts       # Skill 12: Seeded non-repetitive idle scheduler (never frozen!)
├── controller/
│   └── AnimationOrchestrator.ts    # Skill 13: Priority stack, bone ownership, crossfade, recovery
├── audio/
│   ├── visemeTimeline.ts           # Compact indexed cue reader + Hindi G2P/coarticulation smoothing
│   ├── liveAudioAdapter.ts         # Optional HeadAudio/wLipSync AudioWorklet wrapper
│   └── vadController.ts            # Optional Silero VAD (`@ricky0123/vad-web`) barge-in controller
├── config/
│   ├── scientist.profile.json      # Bone/morph map, spring params, personality, gesture weights
│   ├── aryabhata.profile.json      # Calm, warm, dignified Guru persona & gestures
│   └── danda_sir.profile.json      # Stern-outside, soft-inside persona & stick-pointing rules
├── components/
│   ├── CharacterRig3D.tsx          # Thin R3F mount consuming AnimationOrchestrator + fallback
│   └── AdaptiveQualityRig.tsx      # 3-point Pixar lighting, tone mapping, device FPS tiering
└── __tests__/
    ├── orchestrator.test.ts        # Bone ownership & morph conflict resolution tests
    ├── lipSync.test.ts             # Hindi viseme mapping & silence closure tests
    └── emotionEngine.test.ts       # Intensity curves & transition tests

public/models/
├── original/                       # Untouched original backups (fallback guarantee!)
│   ├── scientist.glb
│   ├── aryabhata.glb
│   ├── danda_sir.glb
│   └── lab.glb
└── enhanced/                       # Upgraded v2 rigs (Humanoid + fingers + ARKit 52 + KTX2/Meshopt)
    ├── scientist_v2.glb
    ├── aryabhata_v2.glb
    ├── danda_sir_v2.glb
    └── props_v2.glb
```

### Orchestrator Priority Stack (Zero Animation Conflicts)
| Priority | Layer | Bone / Morph Ownership | Blend Mode |
| :---: | --- | --- | --- |
| 1 (Base) | `IdleBehaviour` + `Breathing` | Hips sway, Spine/Chest breath, subtle shoulders | Override / Base |
| 2 (Locomotion/Pose) | `BodyLanguage` (Clip Action) | Full skeleton base posture & reactions (`fall`, `jump`) | Crossfade (`0.25–0.40s`) |
| 3 (Gesture) | `HandGestures` + `IK` | UpperArm, Forearm, Hand, Fingers (masked!) | Masked Blend + IK |
| 4 (Attention) | `HeadMovement` + `EyeMovement` | Neck, Head, Eye_L/R, Blink morphs | Additive / Override |
| 5 (Affect) | `FacialExpressions` + `EmotionEngine` | Brow, Cheek, Nose, Squint morphs (**zero mouth overlap!**) | Weighted Blend |
| 6 (Speech - Highest) | `LipSync` | Jaw bone + Oculus 15 / Rhubarb 9 / ARKit mouth morphs | Exclusive Override (decays to `0` on silence) |

---

## 2. 10-Phase Incremental Implementation Roadmap

*Estimated effort: 10 modular phases; each phase ends with passing automated checks & visual verification.*

| Phase | Milestone | Concrete Deliverables | Acceptance Criteria |
| :---: | --- | --- | --- |
| **1** | **Character Rigging & Model Compatibility** | Config-driven `boneMapper`, `morphArbiter`, `original/` backup folder, lazy GLB loading (fix preload bloat!), Danda Sir classroom wall bug fix, audio cache `?v=` fix. | All 3 original models still pass 100% unchanged; initial GLB download drops **9.68 MB → <3.6 MB**; Danda Sir shows zero lab walls. |
| **2** | **Visual Quality Improvements (v2 Enhanced Assets)** | Upgraded `scientist_v2.glb`, `aryabhata_v2.glb`, `danda_sir_v2.glb` with proper humanoid rig (neck, chest, elbows, wrists, 5-finger hands, jaw, eye bones), sculpted hair/lips/teeth/lashes, KTX2 PBR textures, 3-point Pixar lighting, `ACESFilmicToneMapping`. Fallback to `original/`. | `<25k` tris, `3–6` draw calls, `<1.5 MB` Meshopt+KTX2 each; crisp close-up facial detail; recognizable character identity preserved. |
| **3** | **Advanced Lip Sync (Skill 01)** | Generate Hindi-aware **Oculus 15 + jaw** cues for ALL 296 MP3s (including 126 missing `opt_*`!), compact cue bundle, coarticulation smoother, plus optional `HeadAudio`/`wLipSync` AudioWorklet live adapter. | Mouth closes 100% during silence; bilabials (`प, ब, म`) seal cleanly; zero lip jitter across 30/60 FPS. |
| **4** | **Eye Movement & Facial Expressions (Skills 03–04)** | Spherical `Eye_L`/`Eye_R` rotation, random + double blinks, saccades, gaze target switching (camera / blackboard / props), 8 expressions (`happy`, `sad`, `surprised`, `confused`, `curious`, `excited`, `confident`, `concerned`) + micro-expressions. | Natural eye contact during talk, believable blink curve, zero uncanny wide-stare or mouth-expression clashes. |
| **5** | **Breathing & Idle Behaviour (Skills 06 & 12)** | Procedural multi-frequency chest/shoulder breathing synced with speech pauses + non-repetitive seeded idle scheduler (weight shift, sigh, glance, glasses adjust). | Zero frozen frames or obvious 2s loop repetition over a 60-second idle soak test. |
| **6** | **Hand Gestures & Body Language (Skills 02 & 07)** | Articulated gesture library (wave, explain A/B/C, open palm, count 1–5 fingers, shrug, thumbs-up) + `CCDIKSolver` pointing directly at blackboard tallies & 3D side props + posture/weight shifts. | Right hand & pointer accurately track tally strokes & side props; no clipping through glasses or torso. |
| **7** | **Listening, Thinking & Emotion Engine (Skills 08–10)** | Valence/arousal emotion state machine, intensity curves, thinking gaze aversion + brow knit, listening acknowledgement nods, and `@ricky0123/vad-web` barge-in stop/listen transition hook. | Smooth emotion blending (`0.25–0.5s`); zero harsh snapping between opposing moods. |
| **8** | **Personality & Conversation Integration (Skill 11)** | Move all 3 teachers (`scientist`, `aryabhata`, `danda_sir`) onto declarative JSON profiles; dialogue-intent tagger maps greetings, explanations, confusion, agreement, & comedy falls to synchronized gestures/face/voice. Optional Parent-Gated Gemini Live adapter design. | Distinct unmistakable personality feel per teacher; zero hardcoded character branches in `gameStore.ts`. |
| **9** | **Animation Orchestrator (Skill 13)** | Unified `AnimationOrchestrator` coordinating all 12 skills simultaneously via priority stack, bone masks, morph arbiter, crossfading, interruption & neutral-pose recovery. | Character simultaneously speaks, blinks, breathes, smiles, nods, and gestures with **zero bone or morph conflicts**. |
| **10** | **Performance Optimization, QA & Sign-Off** | Automated unit tests (Vitest), Playwright headless FPS/memory benchmark (before vs. after), bundle audit, KTX2/Meshopt pass, offline PWA check, updated docs, final before/after screenshots & video previews. | **≥30 FPS** on low-end target, **60 FPS** capable desktop, **<2.0s** active 3D boot on 4G, 100% tests passing. |

---

## 3. Technical Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
| --- | :---: | :---: | --- |
| **Hindi phoneme mismatch** in auto-generated lip-sync | High | Medium | Combine Hindi-aware grapheme/phoneme rules + energy envelope + `PP/FF/aa/O/U` anchors; spot-check top 20 Hindi lines visually. |
| **Mobile GPU lag** from ARKit 52 morphs + shadows | Medium | High | Meshopt quantization + bake `ContactShadows` (`frames={1}`) + adaptive quality tier (`low/med/high`) + KTX2 textures. |
| **Skin tearing / prop clipping** during IK or falls | Medium | Medium | Soft weight painting in Blender + joint angle clamps + collision margin on facepalm/glasses-adjust clips. |
| **Breaking existing quiz UX** | Low | High | Feature flag (`useEnhancedRig: true/false`) + untouched `original/` GLB fallback + full `npm test` regression gate each phase. |
| **License tainting** from voice/detector weights | Low | High | Reject Wav2Lip, Coqui XTTS-v2, and InsightFace `buffalo_l`; document every weight/codec attribution in `CREDITS.md`. |
| **API cost overrun / child privacy** | Low | High | Keep core 60-Q quiz 100% static (₹0, zero-PII). Live AI strictly opt-in behind Parent Gate with rate caps. |

---

## 4. Testing & Acceptance Criteria

1. **Automated Unit Tests:** Bone mapper fallback, morph conflict clamping (`sum <= 1.0` where mutually exclusive), silence lip closure (`weight === 0` after 120 ms silence), emotion smoothing continuity, interruption recovery.
2. **Asset Integrity Tests (Extended `tools/run_tests.mjs`):** GLB size budget (`<1.8 MB` enhanced), triangle budget (`<25k`), valid humanoid bones, all ARKit/Oculus keys present, zero rogue vertex spikes, all 296 MP3s mapped to valid cue timelines.
3. **Visual QA Matrix (All 3 Teachers):** Greeting wave, talking close-up (bilabials `प/ब/म` + open `आ`), happy smile, confused shrug, angry comedy reaction, idle 60s soak, blackboard IK pointing.
4. **Performance Benchmarks:** Cold load time (4G throttled), JS heap stability over 10 min, frame time p50/p95/FPS across desktop & mobile viewport profiles.

---

## 5. Git Branch & Delivery Status

- **Approved working branch name:** `nikhil-ai-character`
- **Remote repository:** `https://github.com/sunnyenglishh/teacher-app.git` (read-only HEAD verified: `da13eb4787a5412e9b013f74ffa82532496905ae`)
- **Safety guarantee:** Zero modifications to `main`, zero pushes to `main`, zero production deployments, and zero changes to existing app source files (`src/`, `public/`, `data/`) during this research phase.
- **Note on pushing from sandbox:** This cloud workspace contains no `.git` directory or GitHub write token. Push these 6 reports exclusively to `nikhil-ai-character` from an authenticated terminal using:
  ```bash
  git clone https://github.com/sunnyenglishh/teacher-app.git
  cd teacher-app
  git checkout -b nikhil-ai-character
  # copy docs/research/* into the cloned repo
  git add docs/research/
  git commit -m "docs(research): add AI character audit, research, 47 repos, comparison, roadmap & PDF"
  git push -u origin nikhil-ai-character
  ```
