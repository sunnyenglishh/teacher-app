# Nanhe Guru (3D Bilingual Kids Learning App) — Full Honest Architecture, Audio & Prefetching Audit Report

**App:** Nanhe Guru (`nanheguru.in` / `com.nanheguru.app`)
**Stack:** Next.js 16.5.3 (App Router) + Three.js / React Three Fiber + Zustand + Tailwind + Node 20/Supabase backend on Vercel + Capacitor 7 Android APK.
**Content:** 276 bilingual (Hindi + English) questions across 5 categories, 7 3D teachers (`scientist`, `aryabhata`, `danda_sir`, `meethi_madam`, `gappu_robot`, `guddi`, `sheru`), Writing Slate modal, and `/dhamaal` (1→10→1 voice counting pilot).

We want an **unfiltered, brutal senior-architect review and concrete fix roadmap**. We are tired of patching one bug at a time while new ones keep popping up. Here is EVERY real problem currently in the project:

---

## 1. Systemic Audio & TTS Pronunciation Failures (Biggest User Pain)
We generate voices using **Maya 2 Native (`maya-research/maya2-native`)** on Google Colab T4 GPU (`Satvik`, `Ahana`, `Ritvik`).
- **Bug 1A — 2-digit ASCII numbers mangled by Maya 2 Hindi TTS:**
  - Passing `"25"` or `"56"` in Hindi prompts caused Maya 2 to say `"बोई चीज़"` (for 25) and `"पाँच हिस्से"` (for 56).
  - We regenerated 40 hard-math question clips (`q_8037..8056` + `mq_8037..8056`) using pure Devanagari words (`पच्चीस`, `छप्पन`) and verified they sound crystal clear.
  - **HOWEVER, ALL 41 2+ digit Hindi option number clips (`opt_num_11`..`opt_num_85` male + `hi_opt_f_num_11`..`85` female + `106/150/206/306` = ~78 MP3s)** are STILL broken!
  - Listening directly to `opt_num_27.mp3`, `opt_num_32.mp3`, `opt_num_36.mp3`, `opt_num_42.mp3` reveals the old pipeline **clipped the first syllable or mangled the digits**:
    - `27` (`सत्ताईस`) plays as `"ताईस"` / `"दो साई"`
    - `32` (`बत्तीस`) plays as `"तीस"` / `"बट्वीट्री"`
    - `36` (`छत्तीस`) plays as `"तीस"` / `"तीन सा"`
    - `42` (`बयालीस`) plays as `"बयाल"`
- **Bug 1B — Short English words inside Hindi mode:**
  - `"Sun"` (`opt_ef6572e4.mp3` & `hi_opt_f_ebd556e6df.mp3`) was pronounced `"सुन"` (Hindi "listen") until we manually replaced them with the clean English `Sun` MP3s.
  - `"Cup"` (`en_opt_m_f3f58ee455`, `en_opt_f3f58ee455`) still sounds like `"कपप"` (extra trailing syllable).
- **Bug 1C — ZERO Automated Audio-Content Verification Gate:**
  - Our current `tools/run_tests.mjs` only checks file existence, size > 0, and text scripts — it NEVER verifies what the generated MP3 actually *says* (no Whisper ASR round-trip check, no onset-clipping check, no duration sanity check). So broken MP3s ship straight to users until the founder hears them manually.

---

## 2. Dialogue, Intro & Asset Prefetching Gaps (Noticeable Delays & Missing Intros)
Users notice dialogues taking time to load and intros occasionally not playing or playing late:
- **Gap 2A — 4.8s `NanheGuruLoader` is wasted dead time for audio prefetch:**
  - `NanheGuruLoader.tsx` runs a 4.8s story animation (`DURATION_MS = 4800`) and plays `nanhe_guru_sting.mp3` (5.05s).
  - During those 4.8s, we do NOT preload the active teacher's audio shard, intro clip, core praise/wrong clips, or Question #1 audio!
- **Gap 2B — `StartScreen` (`src/app/page.tsx` lines 522–551) only prefetches 1 single clip (`[introId]`):**
  - It does NOT prefetch:
    1. Core teacher reactions (`happy_1`, `happy_2`, `wrong_1`/`angry_1`, `intro`/`welcome`).
    2. Question #1 & Question #2 audio (`q_<id>`) + their 4 option audio clips (`opt_*`) for the currently selected category/difficulty!
  - So when the user taps **Free Play** or **Levels → Level 1**, the app has to fetch the question MP3 + 4 option MP3s over the network *after* clicking.
- **Gap 2C — Teacher tap (`StartScreen.tsx` `handleTeacherTap`):**
  - Plays `pick_*` via direct URL and starts GLB preload, but does not immediately warm `audioEngine.loadShard(id, lang)` + that teacher's intro/reaction clips on tap.
- **Gap 2D — Intro occasionally doesn't play:**
  - Race conditions between `NanheGuruLoader` unmount/fade-out, Chrome autoplay unlock, `StartScreen` tap, and `LabScene3D` mounting can cause the teacher's intro voice to get cancelled or skipped.
- **Gap 2E — `audioEngine.ts` decode & queue overhead:**
  - Fetching MP3s on demand + decoding `ArrayBuffer` on main thread / `AudioContext` right when a button is clicked adds 300ms–1200ms lag on mobile networks.

---

## 3. Other Open Codebase & QA Gaps
- **Playwright E2E (`tools/e2e_real_app.mjs`):** Currently only 9 basic smoke tests. Does NOT systematically test all screens, loader timing, all 7 teachers, audio playback events, level progression, WritingSlate, `/dhamaal`, or zero network/console errors.
- **WritingSlate (`src/lib/glyphs.ts`):** Devanagari **`क्ष`** stroke guide path is visually broken/misaligned.
- **`/dhamaal` (1 2 3 Dhamaal voice counting):** Strictly mic-gated on Web (`1b84209`), but Capacitor 7 Android APK needs a native speech plugin (`@capacitor-community/speech-recognition`) since Android WebView lacks reliable Web Speech API.
- **Admin Console Voice Audit (`data/voice_profiles.json` + `backend/src/routes/audio.routes.js`):** Missing `sheru` (`Ritvik` signature + `Satvik` shared) and `guddi` (`Ahana`), causing false `99%` mismatch flags.

---

## Questions for Claude (Give Us a Concrete, Prioritized Engineering Plan)
1. **Prefetching Architecture (Zero-Lag Dialogues & Guaranteed Intros):**
   - Exactly what should be preloaded at **(a) Loader mount (0–4.8s)**, **(b) StartScreen idle & teacher tap**, **(c) Free Play / Level click**, and **(d) In-game Q(n) → Q(n+1)**?
   - How should `audioEngine.ts` handle `fetch` + `decodeAudioData` + `cancelPendingPreloads` so clicking a button NEVER waits on network and intros NEVER get silently swallowed?
2. **Audio Quality & TTS Pipeline (Never Ship a Bad MP3 Again):**
   - What is the exact rule for generating short Hindi numbers (`11`–`306`) and short English words (`Cup`, `Sun`) in Maya 2 so first syllables are NEVER clipped and digits are NEVER misread?
   - How should we build a fast, automated **Whisper / ASR verification script** right inside the Colab notebook (before zipping!) AND in local CI so any mispronounced or clipped MP3 is automatically rejected and regenerated?
3. **Full Playwright E2E + Release Discipline:**
   - What exact scenarios should our expanded Playwright test suite cover so bugs like silent intros, broken loaders, or 404 audio are caught automatically before every push?
4. **Priority Order:**
   - Give us the exact step-by-step execution order (Step 1, Step 2, Step 3...) to clean up this entire project permanently instead of whack-a-mole patching.
