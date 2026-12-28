# 3D Teacher PWA — Native-Android Smoothness Optimization Brief

Copy-paste or attach this single file to Claude and ask for a concrete, step-by-step engineering plan (and code patches) to make this Next.js PWA feel as fast, crisp, and reliable as a native Android app—especially on budget ₹10K Android phones over 4G/flaky networks and on iPhone Safari/Chrome.

---

## Prompt to Claude

> I am building **3D टीचर (`teacher-app-lilac.vercel.app`)**, a bilingual (Hindi + English) kids' learning PWA built with **Next.js 16.5.3 + React 19.3.1 + Three.js (`@react-three/fiber`) + Zustand + Service Worker**.
>
> Below is the exact measured architecture, bottlenecks, and real mobile bugs from our screen recording. Please give me a **practical, prioritized plan** (with minimal code changes, zero bloat, and exact trade-offs) to make this **PWA feel like a native Android app**:
> 1. **Instant tap response** (no blocked buttons, no wait for long intros, no reload jumps)
> 2. **Zero-jank navigation & state persistence** (always stay where the user was, instant screen transitions)
> 3. **Reliable instant audio** on Android Chrome + iOS Safari (zero autoplay silence, zero 20s stalls, instant auto-advance)
> 4. **Fast cold start & caching** (how to shrink/slice our 1.39 MB `manifest.json`, handle 81.9 MB of MP3s + 3.96 MB GLBs, and avoid stale Service Worker issues)
> 5. **Smooth 3D rendering on ₹10K Android phones** (stable FPS, zero OOM, instant teacher switching)
> 6. **Rock-solid mic permission UX** (never show "permission denied" before OS dialog or after Allow)
> 7. **What should stay PWA vs be wrapped as TWA / Capacitor** for Google Play Store?

---

## Current Stack & Versions

- **Frontend:** Next.js `16.5.3` (Turbopack, `cacheComponents: true`, `partialPrefetching: true`), React `19.3.1`, TypeScript `5`, Tailwind `4.3.3`
- **3D:** `three@^0.188.0`, `@react-three/fiber@^9.8.2`, `@react-three/drei@^10.7.9`, `MeshoptDecoder`
- **State / Motion:** `zustand@^5.1.1`, `motion@^15.0.3`, `canvas-confetti@^1.9.4`, `lucide-react@^1.96.0`
- **Backend (optional, Vercel serverless):** Node `>=20`, Supabase (`@supabase/supabase-js@^2.109.0`, `pg@^8.23.1`), Sarvam AI `saaras:v4` stateless STT proxy (`/api/stt`)
- **PWA:** Single root Service Worker (`/sw.js`, caches `teacher-pwa-v4` & `teacher-audio-sw-v6`, bypasses HTTP `Range` requests, skips `.json`), `manifest.json` (`standalone`)

---

## Exact Asset Sizes (Measured)

| Asset | Count | Total Size | Notes |
| :--- | :---: | :---: | :--- |
| Pre-generated Maya 2 MP3s (`public/audio/*.mp3`) | 4,337 | **81.9 MB** | 100% SSOT (`Ahana` for Meethi Madam, `Satvik` for 4 male/robot teachers); 100% HI+EN Q/Exp/Options verified |
| Audio manifest (`public/audio/manifest.json`) | 1 | **1.39 MB** | Fetched with `cache: "no-cache"` on startup |
| Stale legacy Opus (`public/audio/opus/*.opus`) | 3,575 | **33.3 MB** | Unused now (`resolveUrl` forces `.mp3`), still bloats repo/deploy |
| Rhubarb lipsync JSONs (`public/audio/lipsync/*.json`) | 522 | **0.74 MB** | 3,280 non-`opt_` keys lack lipsync JSON (triggers 404s on fetch) |
| 3D GLB Models (`public/models/*.glb`) | 6 | **3.96 MB** | `meethi_madam` 880 KB, `scientist` 796 KB, `gappu_robot` 763 KB, `danda_sir` 757 KB, `aryabhata` 737 KB, `lab` 23 KB |
| Option Artwork (`src/data/optionIcons.json`) | 192 SVGs | **251 KB** | Offline MIT Fluent Emoji Flat SVGs (zero external CDN) |
| Questions (`data/questions.json` + `hard_questions.json`) | 276 | **109 KB** | Math 70, English 60, Hindi 58, Science 62, Colors 26 (Easy 114 / Med 106 / Hard 56) |

---

## Key Architecture Facts

- **Navigation:** Pure in-app React/Zustand state (`started`, `parentOpen`) persisted in `localStorage` (`teacher_app_screen_v1`: `"start" | "play" | "parents"`). **No URL routing.**
  - *Bug:* On reload when `teacher_app_screen_v1 === "play"`, `page.tsx:281` calls `useGameStore.setState({ started: true })` without calling `startGame()`, so audio/timeline never starts.
- **Audio Engine (`src/lib/audioEngine.ts`):**
  - Reusable `HTMLAudioElement` routed through `AudioContext.createMediaElementSource` → `AnalyserNode` → `DynamicsCompressorNode` (gain `3.8x`).
  - Just patched locally: `STALL_TIMEOUT_MS` `7500 → 3000`, `MAX_RETRIES` `2 → 1`, silent WAV `play()/pause()` priming inside user gesture, removed hardcoded `meethi_madam/hi` backend manifest override, safety timer `fallbackMs + 2500`, missing-clip wait `700 → 250ms`.
  - Still open: `audioStatus.error` is subscribed in `page.tsx:230,266` but **never rendered** in UI; `manifest.json` is still 1.39 MB un-sliced.
- **Game Loop (`src/store/gameStore.ts`):**
  - Just patched locally: `preloadQuestionAudio()` prefetches upcoming Q + 4 options, removed `isBusy: true` lock while Q1 options read aloud, wrapped happy-clip wait with `Promise.race([audioEngine.playClip(clipId), sleep(4500)])`.
  - Still open: full start sequence (model load + 3–5.8s intro + 2.2–3s Q + 4 options) takes **~13–19 seconds** before child can comfortably play.
- **3D Stage (`src/components/LabScene3D.tsx` + `assetManager.ts` + `deviceProfile.ts`):**
  - Uses `MeshoptDecoder`, `teacher-glb-cache-v2` Cache API, device-tier quality scaling (`low`: `dpr: 1`, `shadows: false`, `antialias: false`, `preloadOthers: false`).
  - *Bug:* `LabScene3D.tsx:283–286` preloads `?v=5` and `gappu_robot.glb?v=2`, while `profiles.ts:151` uses `gappu_robot.glb?v=4` and `StartScreen.tsx` / `page.tsx` omit `?v=5` → duplicate cache keys / extra downloads.
  - *Bug:* `src/app/api/models/[name]/route.ts` doesn't allowlist `meethi_madam.glb` or `gappu_robot.glb` (only used as fallback).
- **Microphone (`src/lib/useMicAnswer.ts`):**
  - OFF by default behind 1.1s press-and-hold Parent Settings + consent modal.
  - *Bugs (NOT yet fixed):*
    1. `BACKEND_URL` defaults to `"http://localhost:4000"` instead of `getBackendBaseUrl()` → every mobile user wastes `1.2s` probing localhost before falling back to Web Speech API.
    2. Auto-listen calls `SpeechRecognition.start()` AND `getUserMedia()` concurrently inside `setTimeout(250)` (outside user gesture) → triggers `"माइक की अनुमति बंद है"` **before** the OS permission popup.
    3. `listenOnce()` never calls `setMicConn("connected")` on success; `connectMic()` never resets `micState` from `"denied"` to `"idle"` on success.
    4. iOS Safari lacks `permissions.query({ name: "microphone" })`, so initial state shows `"disconnected"`.
- **Content / Data Quirks:**
  - `gappu_robot` has **9 referenced clips missing** in `manifest.json`: `gappu_welcome_1`, `en_gappu_robot_welcome`, `en_gappu_robot_streak`, `en_gappu_robot_ok_1..3`, `en_gappu_robot_no_1..3`.
  - Visual spoiler: `optionIconMap.json:202–206` maps `calf→cow-face`, `kitten→cat-face`, `puppy→dog-face` (`id: 121–123`).
  - Text spoilers: `id: 124, 211, 213, 215, 216`.
  - Duplicate math Qs: `id: 1/91, 5/94, 9/92, 10/95, 12/93`.
- **Privacy & Admin Caveats:**
  - `privacy/page.tsx` says zero data leaves device, yet `backendClient.ts` sends `childName` as `childId` when `NEXT_PUBLIC_BACKEND_URL` is configured.
  - `backend/src/admin/auth.js` uses an in-memory `Set()` for sessions (resets across Vercel serverless instances).
  - No centralized error logging (only 4 `console.warn` calls in `src/`).

---

## Specific Questions for Claude

1. **Exact architecture changes** to make taps, transitions, reloads, and audio feel indistinguishable from a native Android app (especially removing the 1.39 MB manifest block and the 13–19s intro wait).
2. **Service Worker + Caching strategy** for 81.9 MB of MP3s + 3.96 MB GLBs + versioned cache busting without breaking HTTP `206` Range requests on iOS Safari and Android Chrome.
3. **Hard-reload / state persistence pattern** in Next.js App Router (pure in-app state vs URL/hash vs `sessionStorage` + safe re-hydration).
4. **Budget Android (`₹10K`, 2–4 GB RAM) Three.js checklist** (what to disable/keep for locked 30–60 FPS and fast teacher switching without OOM).
5. **PWA vs TWA (PWABuilder) vs Capacitor**: for Play Store launch on ₹0–₹2,300 budget, which gives the smoothest native feel with the least rework?
6. **Clean 1-week stabilization roadmap** ranked by impact vs effort.
