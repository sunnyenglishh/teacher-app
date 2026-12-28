# 3D Teacher App — Prefetching & Zero-Stall Audit Report

**Date:** 28 December 2026  
**Scope:** `D:\teacher-app` (Next.js frontend, `audioEngine.ts`, `gameStore.ts`, `StartScreen.tsx`, `page.tsx`, `assetManager.ts`, `LabScene3D.tsx`, `sw.js`)  
**Status:** Verified directly from source code and disk measurements.

---

## 1. Executive Summary (छोटा सार)

App ke total audio library ka size **81.91 MB (4,337 MP3 files, avg 19.3 KB/file)** hai — isliye sab kuch ek saath download karna galat hoga. Lekin **smart, staged prefetching** se har tap, har agla sawaal, counting aur galat/sahi reaction **bina atke (~0–30ms)** chal sakta hai.

Abhi **StartScreen teacher-tap delay fixed** kar diya gaya hai (`audioEngine.ts` + `StartScreen.tsx` me direct `rawAudioCache` + `preloadDirectUrls` + `playDirectUrl` + `MAX_BUFFERS: 24 -> 48` + `clearSceneCache` me `pick_*` preserve). Neeche **har woh jagah** list ki hai jahaan abhi prefetch missing ya galat hai, priority aur exact data cost ke saath.

---

## 2. Verified Asset Sizes (Disk Measurements)

| Asset Group | Count | Size | Notes |
|---|---:|---:|---|
| `pick_*_hi.mp3` (all 5 teachers) | 5 | **281.5 KB** | 51.5–61.1 KB each (`4.32–5.12s`) |
| `pick_*_en.mp3` (all 5 teachers) | 5 | **244.9 KB** | 44.2–53.5 KB each (`3.68–4.48s`) |
| Audio shard (`*_en.json` male) | 4 | **105.5 KB** | Per teacher+lang metadata |
| Audio shard (`*_hi.json` male) | 4 | **159.2–162.1 KB** | Per teacher+lang metadata |
| Audio shard (`meethi_madam_en.json`) | 1 | **147.6 KB** | Female EN metadata |
| Audio shard (`meethi_madam_hi.json`) | 1 | **184.5 KB** | Female HI metadata |
| Full `manifest.json` (fallback!) | 1 | **1,423.8 KB** | **Avoid on critical path!** |
| `aryabhata.glb` | 1 | **0.70 MB** | 3D teacher model |
| `danda_sir.glb` | 1 | **0.72 MB** | 3D teacher model |
| `gappu_robot.glb` | 1 | **0.73 MB** | 3D teacher model |
| `scientist.glb` | 1 | **0.76 MB** | 3D teacher model |
| `meethi_madam.glb` | 1 | **0.84 MB** | 3D teacher model |
| `lab.glb` | 1 | **0.02 MB** | Scientist Uncle room prop |
| Entire `/public/audio/*.mp3` library | 4,337 | **81.91 MB** | Avg **19.3 KB/clip** |

**Manifest key breakdown (4,336 keys):** `pick: 10`, `intro: 15`, `q/en_q/mq/en_mq/exp/en_exp/mexp/en_mexp: 276 each`, `opt: 535`, `en_opt: 887`, `count/en_count/mcount/en_mcount: 10 each` (11–20 exist nahi karti), `happy: 38`, `angry: 54`, `touch: 30`, `outro: 10`, `name: 16`.

---

## 3. Abhi Kahaan Prefetch Ho Raha Hai (Current State)

| Screen / Action | File & Line | Kya Prefetch Ho Raha Hai | Status |
|---|---|---|---|
| **StartScreen mount / lang toggle** | `src/components/StartScreen.tsx` | All 5 `pick_<id>_<lang>.mp3` via `audioEngine.preloadDirectUrls()` (**FIXED NOW**) | Done (`~245–282 KB`) |
| **StartScreen idle (80ms delay)** | `src/app/page.tsx:334-361` | Active teacher `.glb`, `LabScene3D` chunk, `loadShard(charId, lang)`, single `introId`, and `lab.glb` (for `scientist`) | Partial |
| **Teacher card tap** | `src/components/StartScreen.tsx` | Plays `pick_*` directly (no manifest wait!), then schedules `preloadAndParse(modelUrl)` (**FIXED NOW**) | Done |
| **Game Start (`startGame`)** | `src/store/gameStore.ts:963-973` | `loadShard`, Q0 + 4 opts, Q1 + 4 opts, `count_1..10` / `mcount_1..10` | Partial (HI bug!) |
| **Continue (`resumeSavedRound`)** | `src/store/gameStore.ts:907-909` | `loadShard`, current Q + 4 opts | Partial |
| **Skip (`skipToNext`)** | `src/store/gameStore.ts:1196-1201` | `upcoming` Q + 4 opts, `exp_<nextQ.id>` / `mexp_<nextQ.id>` | Buggy (HI hardcoded!) |
| **Correct Answer (`selectOption`)** | `src/store/gameStore.ts:1464-1469` | `afterNext` Q + 4 opts, `exp_<nextQ.id>` / `mexp_<nextQ.id>` | Buggy (HI hardcoded!) |
| **In-game 3D background** | `src/components/LabScene3D.tsx:279-290` | Other teacher GLBs sequentially on non-low-tier devices | OK |

---

## 4. Saare Gaps & Bugs — Kahaan Prefetch Lagana Chahiye (Priority Plan)

### P0 — Critical Bugs (Seedha Delay / Galat Language Fetch)

1. **`loadManifest()` fallback downloads 1.42 MB `manifest.json` instead of shard**
   - **Where:** `src/lib/audioEngine.ts` (`prefetchClipIds`, `preloadClips`, `playClip`).
   - **Problem:** Agar shard load hone se pehle koi clip call hoti hai, `if (!this.manifestLoaded) await this.loadManifest()` **1,423.8 KB** poora manifest kheenchta hai (10x zyada!).
   - **Fix:** `audioEngine` me `activeTeacherId` + `activeLang` track karo aur `loadManifest()` ki jagah `loadShard(activeTeacherId, activeLang)` (~106–184 KB) prefer karo; `manifest.json` ko sirf shard 404/network error pe fallback rakho.

2. **English mode me Hindi `count_*` clips preload ho rahi hain**
   - **Where:** `src/store/gameStore.ts:971-973` (`startGame`).
   - **Problem:** `charId === "meethi_madam" ? "mcount_..." : "count_..."` hamesha Hindi clips preload karta hai, jabki disk par `en_count_1..10` aur `en_mcount_1..10` **dono maujood hain**.
   - **Fix:** `resolveCountClip(charId, i + 1, curLang)` use karo.

3. **English mode me `skipToNext()` aur `selectOption()` Hindi `exp_`/`q_` preload kar rahe hain**
   - **Where:** `src/store/gameStore.ts:1198-1201` (`skipToNext`) aur `1466-1469` (`selectOption`).
   - **Problem:** Hardcoded `` `mexp_${nextQ.id}` `` / `` `exp_${nextQ.id}` `` / `` `mq_${upcoming.id}` `` / `` `q_${upcoming.id}` `` English mode me galat language files warm karta hai — wrong answer ya agle sawaal par `en_exp_*` / `en_q_*` **zero cache** hota hai!
   - **Fix:** `resolveExpClip(charId, nextQ.id, lang)` aur `resolveQuestionClip(charId, upcoming.id, lang)` use karo.

4. **`setLang()` mid-game switch pe naya shard ya Q prefetch nahi hota**
   - **Where:** `src/store/gameStore.ts:776-789`.
   - **Problem:** Game ke beech `हिं ↔ EN` switch karne par nayi language ka shard (`~106–184 KB`) aur current/next question audio load nahi hota.
   - **Fix:** `setLang` me `if (cur.started)` → `void audioEngine.loadShard(cur.characterId, lang).then(() => preloadQuestionAudio(...))`.

5. **`restartRound()` cache clear karke Q0/Q1 prefetch nahi karta**
   - **Where:** `src/store/gameStore.ts:1036-1095`.
   - **Problem:** Line 1038 pe `audioEngine.clearSceneCache()` call hota hai, phir seedha `playClip(qId)` bina Q0 options ya Q1 prefetch kiye!
   - **Fix:** `first` aur `round[1]` ke liye `preloadQuestionAudio()` + `count` clips preload karo.

6. **`resumeSavedRound()` me agla sawaal (`currentIdx + 1`) aur counting prefetch missing**
   - **Where:** `src/store/gameStore.ts:877-914`.
   - **Fix:** `cur.roundQuestions[cur.currentIdx + 1]` aur `resolveCountClip` (1..10) + current `exp` clip bhi prefetch karo.

---

### P1 — Next-Screen & Reaction Zero-Stall Prefetch

7. **Start Screen par `Q0` + 4 options warm karo (Play dabate hi 0ms)**
   - **Where:** `src/app/page.tsx:334-361`.
   - **Cost:** ~100 KB total (`q` + 4 `opt`).
   - **Why:** Child 3–5 seconds teacher select karta hai; usi idle time me `roundQuestions[0]` aur uske 4 options pre-fetch karke rakhne se "खेलो" tap ke baad intro → Q0 transition bilkul smooth hoga.

8. **Har question ke saath uska `exp` (explanation) clip prefetch karo**
   - **Where:** `src/store/gameStore.ts:726-733` (`preloadQuestionAudio`).
   - **Cost:** ~20–30 KB/question.
   - **Why:** Wrong answer par reaction ke turant baad teacher explanation bolta hai; pehle se warm hoga to ginti → explanation me zero pause.

9. **Reaction Clips Pool (`happy`, `angry`, `streak`) prefetch karo**
   - **Where:** `startGame()` idle background (`setTimeout` 800ms ke baad, `!saveData`).
   - **Cost:** Per teacher sirf 3–6 clips (~60–120 KB total!):
     - Scientist: `happy_1..3`, `angry_1..3`, `streak_3`
     - Aryabhata: `arya_happy_1..3`, `arya_angry_1..3`
     - Danda Sir: `danda_correct_1`, `danda_happy_2..3`, `danda_wrong_1..3`
     - Meethi Madam: `meethi_correct_1..3`, `meethi_wrong_1..3`, `meethi_streak_1`
     - EN mode: `en_<charId>_ok_1..3`, `en_<charId>_no_1..3`, `en_<charId>_streak` (note: Gappu fallback `en_gappu_robot_happy_1`/`wrong_1`)
   - **Why:** Right/Wrong tap par teacher turant react karega — sabse zyada latency abhi isi tap pe dikh sakti hai!

10. **Last Question par `farewell/outro` clip prefetch karo**
    - **Where:** `selectOption()` / `skipToNext()` jab `nextQuestionIdx === roundQuestions.length - 1`.
    - **Cost:** ~25–50 KB (sirf 1 clip).
    - **Why:** Round complete celebration par audio instant bajegi.

11. **Touch Reactions (`touch_<charId>_{nose,head,body}_<lang>`)**
    - **Where:** `startGame()` idle window (low priority, `!saveData`).
    - **Cost:** Sirf 3 clips/teacher (~60 KB).
    - **Why:** Naak/sir/body tap karne par comedy reaction turant bajegi.

12. **2-Question Lookahead Window (Q+1 aur Q+2)**
    - **Where:** `preloadQuestionAudio` / `selectOption`.
    - **Rule:**
      - `Q_current`: **Buffer decoded** in RAM (`bufferCache`)
      - `Q_next` (currentIdx + 1): **Buffer decoded** in RAM (`bufferCache`)
      - `Q_next2` (currentIdx + 2): **Cache API / raw bytes** only (zero decode RAM cost until needed!)
    - **Note:** `MAX_BUFFERS` abhi `24` se **`48`** kar diya gaya hai (`audioEngine.ts`), jisse `pick_* (5)` + `count_* (10)` + `current (6)` + `next (6)` + `reactions/touch/outro (~10)` = **~37 clips** bina LRU eviction ke RAM me rehti hain.

---

### P2 — Structural & Resilience Improvements

13. **Shard Offline Fallback (`public/sw.js` + `audioEngine.ts`)**
    - Abhi `sw.js` sab `.json` files skip karta hai (`url.pathname.endsWith(".json")`), aur `audioEngine.ts` `cache: "no-cache"` use karta hai (`run_tests.mjs` check!).
    - **Safe improvement:** `audioEngine.ts` ke andar `cache: "no-cache"` barkarar rakho, lekin network failure (`catch`) par `caches.open("assets-v1").match(shardUrl)` check karo (network-first with Cache API fallback, written after `res.ok`). Isse `run_tests.mjs` bhi 100% pass rahega aur offline/flaky 3G par bhi shard mil jaayega.

14. **`preloadDirectUrls` Network-Tier Guard**
    - **Slow 2G / Save-Data users:** `pick_*` (~245–282 KB) SIRF active teacher + tap-on-demand rakho; Wi-Fi / 4G / 3G par sabhi 5 teachers preload karo. (Abhi `getNetworkProfile().allowPrefetch` already `saveData` aur `2g`/`slow-2g` respect karta hai.)

15. **Rhubarb Lipsync JSON Prefetch (Sirf jahaan `entry.rhubarb` ho)**
    - `audioEngine.ts:554` already 404 storms rokta hai. Improvement: `preloadQuestionAudio()` jab `entry.rhubarb` dekhe to `fetchRhubarb()` background me warm kar sakta hai so pehle syllable se exact mouth sync mile.

16. **Missing Audio Gap (Future Content Note)**
    - `count_11..20` aur `mcount_11..20` (aur EN equivalents) disk par **nahi** hain. Medium/hard math agar 10 se upar ginti karti hai to fallback silently chalta hai.

---

## 5. Recommended Prefetch Lifecycle Timeline

```text
[App Open / StartScreen Mount]
  ├─ Immediate (<300 KB): All 5 pick_<id>_<lang>.mp3 (direct URL, no manifest!) [DONE]
  ├─ Idle +80ms: Active teacher GLB + LabScene3D chunk + active shard (~106-184 KB) [DONE]
  └─ Idle +350ms (!saveData): Q0 + 4 opts + intro clip + lab.glb (scientist) [TODO]

[User Taps Teacher Card]
  ├─ Sync (0ms): unlockAudio() + playDirectUrl(pick_<id>_<lang>.mp3) [DONE]
  ├─ Next tick: preloadAndParse(newTeacher.glb) [DONE]
  └─ Background: loadShard(newTeacher, lang) + Q0 audio in newTeacher voice [TODO]

[User Taps "खेलो / Play"]
  ├─ Sync (0ms): unlockAudio() + show Q0 & 4 tappable options immediately [DONE]
  ├─ Background: intro -> Q0 -> 4 opts (already warm!)
  ├─ Idle +500ms: count_1..10 (correct lang!) + exp(Q0) + Q1+4opts [FIX P0]
  └─ Idle +1200ms (!saveData): teacher happy(3)/angry(3)/streak(1) + touch(3) [TODO]

[During Quiz (every Next / Correct / Skip)]
  ├─ Decode Q_next + 4 opts + exp(Q_next) (correct lang!) [FIX P0]
  ├─ Cache-only (no decode) Q_next2 + 4 opts [TODO]
  └─ If Q_next is last question: decode farewell/outro clip [TODO]

[Mid-Game Language Toggle / Restart / Resume]
  ├─ setLang: loadShard(charId, newLang) + reload Q_cur + Q_next [TODO]
  ├─ restartRound: reload Q0 + Q1 + count_1..10 after clearSceneCache() [TODO]
  └─ resumeSavedRound: reload Q_cur + Q_next + count_1..10 [TODO]
```

---

## 6. Low-RAM Phone Guardrail (₹10K Android Safe)

- **Audio decoded cache cap:** `MAX_BUFFERS = 48` (avg clip ~1.6s mono; safe headroom on mobile Chrome/WebView). On `deviceProfile.tier === "low"`, we can optionally keep decoded cap at `32` if memory profiling shows pressure.
- **3D GLB rule:** Already enforced in `LabScene3D.tsx:280` — low-tier phones NEVER preload other 4 teachers' GLBs (prevents GPU OOM!).
- **Data budget per full session (HI or EN):**
  - StartScreen: **~0.28 MB** (`pick_*`) + **~0.16 MB** (shard) + **~0.76 MB** (1 GLB) = **~1.2 MB**
  - Each 10-question round audio: ~60 clips × 19.3 KB avg ≈ **~1.16 MB** (cached permanently in `assets-v1`!)
  - Total first-time visit: **~2.4 MB**; repeat visit: **~0.16 MB** (just shard freshness check).

---

## 7. Next Suggested Implementation Order

1. **P0 fixes in `gameStore.ts` + `audioEngine.ts`** (~30 lines): fix HI-hardcoded `count`/`exp`/`q` preloads, add `setLang` + `restartRound` + `resumeSavedRound` preloads, and make `audioEngine` fall back to active shard before `1.42 MB manifest.json`.
2. **P1 wins in `page.tsx` + `gameStore.ts`** (~25 lines): StartScreen Q0 prefetch, reaction clips pool (`happy`/`angry`/`streak`), last-question `farewell`, `touch_*`.
3. **P2 offline shard fallback** (~10 lines in `audioEngine.ts`): Cache API fallback only inside `catch` block of `loadShard()`.
