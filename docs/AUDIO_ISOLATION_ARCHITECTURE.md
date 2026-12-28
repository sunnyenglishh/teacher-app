# Audio Isolation & Batch Management Architecture (Claude Blueprint)

**Date:** 29 December 2026  
**Source:** Claude review (`https://claude.ai/chat/ee697254-c049-3a7c-8a81-20b87fed8982`)  
**Goal:** Manage 2+ new audio batches (missing lines like `count_11..20`, fixed text-spoiler Qs, Gappu dedicated clips, and **Guddi the Elephant**) so **voices and languages NEVER mix** across teachers.

> Leave existing 4,337 legacy MP3s in `public/audio/` untouched for now; put **all new or regenerated clips** into the new hashed per-speaker layout below.

---

## 1. Folder Layout & Naming Convention

```text
public/audio/v/{speaker}/{lang}/{key}.{hash8}.mp3
```
**Example:** `public/audio/v/guddi/hi/count_11.3fa9c21b.mp3`

- **`speaker`** = in-app **persona** (`satvik`, `meethi`, `guddi`, `gappu`, `scientist`, `aryabhata`, `danda_sir`), NOT just the raw TTS voice.
- Manifest entries are unique by **`(speaker, lang, key)`** and store:
  - `file` (final path)
  - `sha256` (content checksum)
  - `duration` (seconds)
  - `speaker`, `lang`, `ttsVoice`, `pitchSemitones` (optional)

---

## 2. Safe Batch Staging & Merge Gate

Generate every new batch into **`audio-staging/{batchId}/`** with a manifest:

```json
{
  "batchId": "2027-01-guddi-01",
  "speaker": "guddi",
  "lang": "hi",
  "ttsVoice": "ahana",
  "pitchSemitones": 2,
  "clips": [
    {
      "key": "count_11",
      "text": "ग्यारह",
      "file": "count_11.mp3",
      "sourceSha256": "…",
      "sha256": "…"
    }
  ]
}
```

### Pre-Merge Validator (Reject Whole Batch If ANY Check Fails)
1. `speaker`, `lang`, or `ttsVoice` is NOT in the allowlist.
2. Any MP3 is missing, unlisted, corrupt, fails `sha256`, or fails duration check (`npm run audit:cutoffs`).
3. Any key already exists without an explicit **`"replace": true`**.
4. **Two different speakers end up with identical `sha256` file hashes** (prevents silent cross-teacher copying!).
5. Any **Guddi** clip matches its raw **Ahana** source hash, OR its duration drifts by **`> 60 ms`**.
6. **Human spot-check:** Listen to 3–5 random clips per batch (hashes cannot catch a misconfigured TTS speaker voice!).

### Pitch Shift Recipe (Preserves Exact Duration for Lip-Sync)
```bash
ffmpeg -i input_ahana.mp3 -af "rubberband=pitch=1.122462" -y output_guddi.mp3
```
*(Requires FFmpeg built with `librubberband`. Note: Guddi needs shifted copies of **every Meethi line she uses**, not just her ~15 unique lines — ~2,000 clips × 19.3 KB avg ≈ **~39 MB** extra.)*

---

## 3. Build-Time Resolver (Zero Runtime Cross-Voice Fallbacks!)

Apply speaker fallback rules **ONLY at build time** when generating each teacher's shard:

| Teacher (`teacherId`) | Allowed Speakers (Strict Order) |
|---|---|
| `guddi` | `["guddi"]` *(NEVER unshifted `meethi` or `satvik`!)* |
| `meethi_madam` | `["meethi"]` *(NEVER `satvik` or `guddi`!)* |
| `gappu_robot` | `["gappu", "satvik"]` |
| `scientist`, `aryabhata`, `danda_sir` | `[ownDedicated, "satvik"]` |

- Each teacher/language shard (`shards/{teacherId}_{lang}.{hash8}.json`) holds the **final resolved URLs**, including option audio (long-term: removes the need for the 4 separate `option_audio_map*.json` files!).
- **Runtime guard:** Keep monotonic `playToken` (already enforced by `AudioChannelLock` / `preloadEpoch` in `src/lib/audioEngine.ts`!) — missing key shows subtitle text only, **never** falls back to another speaker or browser TTS.
- **Add to `tools/run_tests.mjs`:**
  1. Fail on any missing required key per teacher/lang shard.
  2. Fail on any URL pointing to a **disallowed speaker** folder for that teacher!

---

## 4. Clean Cache Busting (Atomic Rebuild)
- **New/regenerated clips & shards:** Content-hashed filenames (`{key}.{hash8}.mp3`, `{teacher}_{lang}.{hash8}.json`) served with `Cache-Control: public, max-age=31536000, immutable`.
- **Shard index:** Build generates a tiny `shardIndex.json` imported by Next.js / `audioEngine.ts`.
- **Legacy flat MP3s:** Keep in place; optionally append `?h={hash8}` instead of bumping global `?v=12`.
- **Atomic swap:** Build shards into a temp folder → validate all gates (`run_tests.mjs` + `audit:cutoffs` + `audit_3d_boards.mjs`) → swap in → commit & deploy once.

---

## 5. Recommended Execution Order (2 New Batches)
1. **Step 0 (Code Gate First):** Add speaker-allowlist validator + merge script (`tools/merge_audio_batch.mjs`) + disallowed-speaker test in `tools/run_tests.mjs`.
2. **Batch 1 (`satvik` + `meethi`):** `count_11..20` (HI & EN), fixed text-spoiler Qs (`124, 211, 213, 215, 216`), and 9 missing `gappu_robot` dedicated clips — generated separately per speaker & lang.
3. **Batch 2 (`guddi`):** Shift all required `meethi`/`ahana` HI+EN clips by **`+2 semitones`** with `rubberband`, verify `hash !== sourceSha256` & `|Δduration| <= 60ms`, plus generate ~15 unique Guddi lines (`pick`, `intro`, `touch`, `happy/wrong`, `farewell`).
