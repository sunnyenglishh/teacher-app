# Maya 2 Studio TTS Pipeline — Zero Tone/Speed Jumps & Click-Free Audio

**Date:** 29 December 2026  
**Source:** Claude engineering review (`https://claude.ai/chat/74443785-0e9d-3ad2-a78f-b575f007c5fc`, checked against `maya-research/maya2-native` model card)

> **Why short clips drift (`7` vs `8`):** Maya's model card notes that **1–2 word prompts are less stable in voice identity**. Generate **4 takes per clip**, anchor short words with a **carrier phrase**, apply studio mastering + fade-in/out, and keep ONLY the take closest to your approved reference!

---

## 1. Lock Generation Settings (Identical Studio Session)
- Pin the **HuggingFace model commit hash**, engine commit, package versions, and GPU type.
- Always run **`max_seats=1`** (one request at a time — batching changes the random stream!).
- Pass **only speech text** (no extra instruction wrapper; the engine builds the voice prompt itself).
- Write numbers as words manually (`सात`, `seven`) with **`normalize=False`**.
- End every prompt cleanly with `।` (Hindi) or `.` (English) — avoid `!` or random emotion tags.
- Starting A/B test params: `temperature=0.6, top_p=0.9, top_k=50` (tune by ear on ~100 clips).

---

## 2. Carrier-Phrase Trick (Fixes `सात` / `आठ` / Single Words!)

| Type | Generate Full Take | Keep Segment |
|---|---|---|
| Hindi number or word | `अब सुनिए, सात।` | `सात` |
| English word or number | `Now listen, apple.` | `apple` |

- Use **one fixed carrier per language & category**.
- Cut inside the pause **after the comma** using word timestamps, snapping to the quietest zero-crossing point. Reject take if no clean pause exists.
- Full questions/explanations need **no carrier phrase**.

---

## 3. Mastering Chain (Click-Free, Single MP3 Encode!)

```python
import subprocess, numpy as np, librosa, soundfile as sf, pyloudnorm as pyln
from huggingface_hub import snapshot_download
from maya3 import Maya3TTS

SR = 24000
path = snapshot_download("maya-research/maya2-native", revision=COMMIT)
tts = Maya3TTS.from_pretrained(path, max_seats=1)
meter = pyln.Meter(SR)

def take(text, lang, voice, seed):
    return tts.generate(
        text, lang=lang, voice=voice, normalize=False,
        seed=seed, temperature=0.6, top_p=0.9, top_k=50
    )

def master(full, segment, out_mp3):
    # Measure loudness from FULL take (single words are too short for LUFS!)
    y = segment * 10 ** ((-14 - meter.integrated_loudness(full)) / 20)
    _, (a, b) = librosa.effects.trim(y, top_db=45)
    y = y[max(0, a - int(0.04 * SR)) : b + int(0.08 * SR)].copy()

    # Smooth 8 ms fade-in & 25 ms fade-out (kills click/pop artifacts!)
    n_in = min(len(y), int(0.008 * SR))
    n_out = min(len(y), int(0.025 * SR))
    y[:n_in] *= np.linspace(0.0, 1.0, n_in)
    y[-n_out:] *= np.linspace(1.0, 0.0, n_out)

    sf.write("tmp.wav", y, SR, subtype="FLOAT")
    subprocess.run([
        "ffmpeg", "-y", "-i", "tmp.wav",
        "-af", "aresample=96000,alimiter=limit=0.84:level=disabled,aresample=24000",
        "-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k", out_mp3
    ], check=True)
```

*(For Guddi's `+2 semitone` pitch shift, apply `rubberband=pitch=1.122462` **after** picking the best take and **before** the final limiter!)*

---

## 4. Playback Anti-Click Fix (`src/lib/audioEngine.ts`)
- Tiny clicks between clips can also happen when `haltActiveSource()` calls `src.stop()` abruptly.
- Recommended small follow-up: ramp a per-source gain node to `0` over **~10 ms** before calling `src.stop()`.

---

## 5. Automated 4-Seed QA Rejection Rules

Generate **4 seeds per item**; reject bad takes automatically:

| Check | Reject If |
|---|---|
| Forced-language Whisper on full take | Transcribed words differ (treat `7` = `सात`) |
| Clipped tail (before trim) | Last `30 ms` louder than `-35 dBFS` |
| Duration vs voice/lang/category median | `> 20%` faster or slower |
| Median F0 (`librosa.pyin`) vs reference | `> 1.5 semitones` off |
| ECAPA speaker similarity (on full take) | Outlier / low similarity |

- Pick the passing take **closest in pitch & speech rate** to the approved reference.
- If all 4 fail, retry 4 more seeds → then send to manual review.
- **Human ear check:** Whisper won't reliably catch subtle accent bleed — listen to every number, letter, and short word yourself!

---

## 6. Safe Rollout Order
1. **Pilot first on `count_1..10`** (verify ear consistency end-to-end).
2. Re-master and release a **whole voice+lang set together** (never mix old & new clips inside one sequence).
3. Stage through **`tools/merge_audio_batch.mjs`** into hashed `public/audio/v/{speaker}/{lang}/`.
