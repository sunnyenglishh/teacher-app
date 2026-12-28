# Next 2 Audio Batches — Staging Plan (`Batch 1` & `Batch 2`)

**Validator:** `node tools/merge_audio_batch.mjs audio-staging/<batchId> --dry-run`  
**Merge:** `node tools/merge_audio_batch.mjs audio-staging/<batchId>`  
**Post-merge checks:** `node tools/run_tests.mjs && npm run audit:cutoffs`

---

## Batch 1: Missing Shared Clips (`satvik` & `meethi`)

Generate separately per speaker & language into:
- `audio-staging/2027-01-missing-satvik-hi/`
- `audio-staging/2027-01-missing-satvik-en/`
- `audio-staging/2027-01-missing-meethi-hi/`
- `audio-staging/2027-01-missing-meethi-en/`

Contents:
1. **`count_11`..`count_20`** (HI & EN for `satvik`; `mcount_11`..`mcount_20` HI & EN for `meethi`) — unlocks procedural math & counting up to 20!
2. **5 fixed text-spoiler questions** (`124, 211, 213, 215, 216`) — regenerate question + explanation (`replace: true`).
3. **9 missing dedicated `gappu_robot` clips** (`gappu_welcome_1`, `en_gappu_robot_welcome`, `en_gappu_robot_streak`, `en_gappu_robot_ok_1..3`, `en_gappu_robot_no_1..3`).

---

## Batch 2: Guddi the Elephant (`guddi`, +2 Semitones from Ahana)

Generate into:
- `audio-staging/2027-01-guddi-hi/`
- `audio-staging/2027-01-guddi-en/`

1. **Shift every shared Meethi/Ahana line** (+2 semitones, duration unchanged):
   ```bash
   ffmpeg -i input_ahana.mp3 -af "rubberband=pitch=1.122462" -y output_guddi.mp3
   ```
   Include `sourceSha256` and `sourceDuration` in `batch.json` — `merge_audio_batch.mjs` automatically rejects any clip that matches raw Ahana or drifts `> 60 ms`.
2. **~15 unique Guddi clips (HI & EN):**
   - `pick_guddi_hi`, `pick_guddi_en`
   - `intro_guddi`, `en_guddi_intro`
   - `guddi_correct_1..3`, `guddi_wrong_1..3`, `guddi_streak_1`, `guddi_farewell_1`
   - `touch_guddi_nose_{hi,en}`, `touch_guddi_head_{hi,en}`, `touch_guddi_body_{hi,en}`
3. **Estimated added size:** ~2,000 shifted clips × 19.3 KB avg ≈ **~39 MB** (move audio to Cloudflare R2 before scaling past 120 levels).

---

## Staging `batch.json` Template

```json
{
  "batchId": "2027-01-guddi-hi",
  "speaker": "guddi",
  "lang": "hi",
  "ttsVoice": "ahana",
  "pitchSemitones": 2,
  "clips": [
    {
      "key": "pick_guddi_hi",
      "text": "नमस्ते दोस्त! मैं हूँ गुड्डी हाथी! सूँड़ उठाओ, साथ में सीखें!",
      "file": "pick_guddi_hi.mp3",
      "sourceSha256": "<sha256-of-raw-ahana-mp3>",
      "sourceDuration": 4.2,
      "replace": false
    }
  ]
}
```
