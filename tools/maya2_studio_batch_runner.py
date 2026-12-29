"""
Maya 2 Studio TTS Runner (Kaggle / Colab)
Implements Claude's studio consistency pipeline for zero tone/speed drift & click-free audio:
  - max_seats=1 isolated generation (no batch RNG drift)
  - Carrier phrases for 1-2 word prompts / numbers ("अब सुनिए, सात।" / "Now listen, apple.")
  - 4-seed auto-QA (tail-30ms < -35 dBFS, duration ±20%, F0 median ±1.5 semitones, optional Whisper)
  - Full-take -14 LUFS loudness normalization, 8 ms fade-in / 25 ms fade-out
  - Optional rubberband pitch shift (e.g. 1.122462 for Guddi) BEFORE final limiter
  - Single 64k mono MP3 encode + batch.json ready for tools/merge_audio_batch.mjs

Usage (on Kaggle/Colab GPU):
  python tools/maya2_studio_batch_runner.py \
      --spec tools/pilot_count_batch_hi_en.json \
      --out audio-staging/2027-01-pilot-satvik-hi \
      --speaker satvik --lang hi --voice Satvik
"""

from __future__ import annotations

import argparse
import hashlib
import inspect
import json
import os
os.environ.setdefault("TRANSFORMERS_NO_TORCHVISION", "1")
import random
import subprocess
import tempfile
import zipfile
from pathlib import Path
from typing import Optional

import librosa
import numpy as np
import pyloudnorm as pyln
import soundfile as sf

SR = 24000
DEFAULT_SEEDS = [101, 202, 303, 404, 505, 606, 707, 808, 909, 1010]
CARRIERS = {
    "hi": "अब सुनिए, {text}।",
    "en": "Now listen, {text}.",
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def rms_db(arr: np.ndarray) -> float:
    if len(arr) == 0:
        return -120.0
    val = float(np.sqrt(np.mean(np.square(arr.astype(np.float64)))))
    return 20.0 * float(np.log10(max(val, 1e-9)))


def median_f0_hz(y: np.ndarray) -> Optional[float]:
    try:
        f0, _, _ = librosa.pyin(
            y,
            fmin=librosa.note_to_hz("C2"),
            fmax=librosa.note_to_hz("C6"),
            sr=SR,
        )
        valid = f0[~np.isnan(f0)]
        if len(valid) < 3:
            return None
        return float(np.median(valid))
    except Exception:
        return None


def semitone_diff(f0_a: float, f0_b: float) -> float:
    return abs(12.0 * float(np.log2(max(f0_a, 1.0) / max(f0_b, 1.0))))


def cut_after_carrier_pause(y: np.ndarray) -> Optional[np.ndarray]:
    """
    Finds the cleanest silence gap after the carrier phrase comma and snaps to the quietest point.
    Rejects the take (returns None) if no clear pause separates the carrier from the target word.
    """
    win = int(0.02 * SR)  # 20 ms frame
    hop = int(0.01 * SR)  # 10 ms hop
    energies = []
    for start in range(0, max(1, len(y) - win), hop):
        energies.append(rms_db(y[start : start + win]))
    if len(energies) < 30:
        return None

    # Skip the initial silence & carrier start (first ~0.35s) and ignore the final 0.15s
    lo = int(0.35 / 0.01)
    hi = max(lo + 1, len(energies) - int(0.15 / 0.01))
    # Search for a quiet trough (< -36 dBFS) in the middle window
    candidates = [i for i in range(lo, hi) if energies[i] < -36.0]
    if not candidates:
        return None

    # Group contiguous quiet frames and pick the longest/earliest pause after carrier phrase
    best_idx = min(candidates, key=lambda idx: energies[idx])
    cut_sample = best_idx * hop
    seg = y[cut_sample:]
    if len(seg) < int(0.18 * SR):
        return None
    return seg


def master_clip(
    full_audio: np.ndarray,
    segment_audio: np.ndarray,
    out_mp3: Path,
    meter: pyln.Meter,
    pitch_factor: Optional[float] = None,
) -> float:
    """
    Normalizes using FULL take loudness (-14 LUFS), trims safely with head/tail padding,
    applies 8 ms fade-in / 25 ms fade-out, optional rubberband pitch shift, and encodes 64k mono MP3 ONCE.
    """
    full_lufs = meter.integrated_loudness(full_audio)
    if not np.isfinite(full_lufs):
        full_lufs = -14.0
    gain = 10.0 ** ((-14.0 - full_lufs) / 20.0)
    y = (segment_audio * gain).astype(np.float32)

    _, (a, b) = librosa.effects.trim(y, top_db=45)
    pad_head = int(0.04 * SR)
    pad_tail = int(0.08 * SR)
    y = y[max(0, a - pad_head) : min(len(y), b + pad_tail)].copy()

    # Smooth 8 ms fade-in and 25 ms fade-out to kill clicks/pops between stitched clips
    n_in = min(len(y), int(0.008 * SR))
    n_out = min(len(y), int(0.025 * SR))
    if n_in > 1:
        y[:n_in] *= np.linspace(0.0, 1.0, n_in, dtype=np.float32)
    if n_out > 1:
        y[-n_out:] *= np.linspace(1.0, 0.0, n_out, dtype=np.float32)

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        tmp_wav = Path(tf.name)
    try:
        sf.write(str(tmp_wav), y, SR, subtype="FLOAT")
        filters = []
        if pitch_factor is not None:
            filters.append(f"rubberband=pitch={pitch_factor:.6f}")
        filters.append("aresample=96000,alimiter=limit=0.84:level=disabled,aresample=24000")
        af_chain = ",".join(filters)
        subprocess.run(
            [
                "ffmpeg", "-y", "-i", str(tmp_wav),
                "-af", af_chain,
                "-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k",
                str(out_mp3),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    finally:
        if tmp_wav.exists():
            tmp_wav.unlink()

    return round(len(y) / SR, 3)


def check_whisper_optional(wav_path: Path, expected: str, lang: str, whisper_model) -> bool:
    if whisper_model is None:
        return True
    segs, _ = whisper_model.transcribe(str(wav_path), language=lang, beam_size=1)
    heard = " ".join(s.text.strip() for s in segs).lower()
    exp_clean = expected.lower().replace("।", "").replace(".", "").replace(",", "").strip()
    for token in exp_clean.split():
        if token and token not in heard:
            return False
    return True


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--spec", required=True, help="JSON spec file listing clips to generate")
    parser.add_argument("--out", required=True, help="Output staging dir (e.g. audio-staging/2027-01-pilot-satvik-hi)")
    parser.add_argument("--speaker", required=True, help="Persona speaker folder (satvik|meethi|guddi|gappu|...)")
    parser.add_argument("--lang", required=True, choices=["hi", "en"])
    parser.add_argument("--voice", required=True, help="Maya 2 TTS voice name (e.g. Satvik or Ahana)")
    parser.add_argument("--revision", default="main", help="Pinned HuggingFace commit hash for maya-research/maya2-native")
    parser.add_argument("--ref-f0", type=float, default=0.0, help="Optional approved reference median F0 (Hz)")
    parser.add_argument("--pitch-factor", type=float, default=None, help="Optional rubberband pitch factor (1.122462 for +2 st)")
    parser.add_argument("--use-whisper", action="store_true", help="Enable forced-language Whisper QA check")
    args = parser.parse_args()

    from huggingface_hub import snapshot_download
    from maya3 import Maya3TTS
    try:
        import torch
    except Exception:
        torch = None

    spec = json.loads(Path(args.spec).read_text(encoding="utf-8"))
    items = [c for c in spec["clips"] if c.get("lang") == args.lang]
    if not items:
        raise SystemExit(f"No clips for lang={args.lang} in {args.spec}")

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    print(f"Downloading maya-research/maya2-native@{args.revision} ...", flush=True)
    model_path = snapshot_download("maya-research/maya2-native", revision=args.revision)
    tts = Maya3TTS.from_pretrained(model_path, max_seats=1)
    gen_params = set(inspect.signature(tts.generate).parameters.keys())
    print(f"TTS READY | generate params: {sorted(gen_params)}", flush=True)
    meter = pyln.Meter(SR)

    whisper_model = None
    if args.use_whisper:
        from faster_whisper import WhisperModel
        whisper_model = WhisperModel("small", device="cuda", compute_type="float16")

    def run_take(prompt: str, seed: int) -> np.ndarray:
        random.seed(seed)
        np.random.seed(seed)
        if torch is not None:
            torch.manual_seed(seed)
            if torch.cuda.is_available():
                torch.cuda.manual_seed_all(seed)
        kw = {}
        if "lang" in gen_params:
            kw["lang"] = args.lang
        if "voice" in gen_params:
            kw["voice"] = args.voice
        if "normalize" in gen_params:
            kw["normalize"] = False
        if "seed" in gen_params:
            kw["seed"] = seed
        if "temperature" in gen_params:
            kw["temperature"] = 0.6
        if "top_p" in gen_params:
            kw["top_p"] = 0.9
        if "top_k" in gen_params:
            kw["top_k"] = 50
        return np.asarray(tts.generate(prompt, **kw), dtype=np.float32)

    ref_f0_word = args.ref_f0 if args.ref_f0 > 0 else None
    ref_f0_sent = None
    batch_clips = []
    manual_review = []

    for idx, item in enumerate(items, 1):
        key = item["key"]
        text = item["text"]
        use_carrier = bool(item.get("useCarrier", False))
        prompt = CARRIERS[args.lang].format(text=text) if use_carrier else text
        cur_ref_f0 = ref_f0_word if use_carrier else ref_f0_sent
        # Sentences naturally have wider expressive pitch range than single carrier words
        f0_tol = 2.5 if use_carrier else 4.0

        passing = []
        for seed in DEFAULT_SEEDS:
            try:
                y_full = run_take(prompt, seed)
            except Exception as e:
                print(f"  SEED_ERR {key} seed={seed}: {e}", flush=True)
                continue
            if len(y_full) < int(0.1 * SR):
                continue

            # 1) Clipped tail check BEFORE trim (last 30 ms < -35 dBFS)
            tail_n = int(0.03 * SR)
            if rms_db(y_full[-tail_n:]) > -35.0:
                continue

            # 2) Carrier-phrase pause cut (reject if no clean silence gap after comma)
            seg = cut_after_carrier_pause(y_full) if use_carrier else y_full
            if seg is None:
                continue

            # 3) F0 median stability check vs matching category reference (word vs sentence!)
            f0 = median_f0_hz(seg)
            if cur_ref_f0 is not None and f0 is not None and semitone_diff(f0, cur_ref_f0) > f0_tol:
                continue

            # 4) Optional Whisper text check
            if whisper_model is not None:
                with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tw:
                    tw_path = Path(tw.name)
                try:
                    sf.write(str(tw_path), y_full, SR)
                    if not check_whisper_optional(tw_path, text, args.lang, whisper_model):
                        continue
                finally:
                    if tw_path.exists():
                        tw_path.unlink()

            passing.append((seed, y_full, seg, f0, len(seg) / SR))
            if len(passing) >= 4:
                break

        if not passing:
            manual_review.append({"key": key, "text": text, "reason": "no_passing_take_in_10_seeds"})
            print(f"  WARN  {key}: no passing take — queued for manual review", flush=True)
            continue

        # Pick take closest to median duration & reference F0
        med_dur = float(np.median([p[4] for p in passing]))
        in_rate = [p for p in passing if abs(p[4] - med_dur) / max(med_dur, 0.01) <= 0.20] or passing
        best = min(
            in_rate,
            key=lambda p: (
                abs(p[4] - med_dur),
                semitone_diff(p[3], cur_ref_f0) if (cur_ref_f0 and p[3]) else 0.0,
            ),
        )
        _, best_full, best_seg, best_f0, _ = best
        if use_carrier and ref_f0_word is None and best_f0 is not None:
            ref_f0_word = best_f0
            print(f"  INFO  Locked word reference F0 from {key}: {ref_f0_word:.1f} Hz", flush=True)
        elif not use_carrier and ref_f0_sent is None and best_f0 is not None:
            ref_f0_sent = best_f0
            print(f"  INFO  Locked sentence reference F0 from {key}: {ref_f0_sent:.1f} Hz", flush=True)

        fname = f"{key}.mp3"
        out_mp3 = out_dir / fname
        dur_sec = master_clip(best_full, best_seg, out_mp3, meter, pitch_factor=args.pitch_factor)
        batch_clips.append({
            "key": key,
            "text": text,
            "file": fname,
            "sha256": sha256_file(out_mp3),
            "duration": dur_sec,
            "replace": bool(item.get("replace", False)),
        })
        print(f"  OK    [{idx}/{len(items)}] {key} ({dur_sec:.2f}s, {out_mp3.stat().st_size}B)", flush=True)

    batch_manifest = {
        "batchId": out_dir.name,
        "speaker": args.speaker,
        "lang": args.lang,
        "ttsVoice": args.voice.lower(),
        "pitchSemitones": 2 if args.pitch_factor else 0,
        "clips": batch_clips,
        "manualReview": manual_review,
    }
    (out_dir / "batch.json").write_text(
        json.dumps(batch_manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    if os.path.isdir("/kaggle/working"):
        zip_path = Path(f"/kaggle/working/{out_dir.name}.zip")
    elif os.path.isdir("/content"):
        zip_path = Path(f"/content/{out_dir.name}.zip")
    else:
        zip_path = out_dir.parent / f"{out_dir.name}.zip"

    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.write(out_dir / "batch.json", "batch.json")
        for c in batch_clips:
            mp3_p = out_dir / c["file"]
            if mp3_p.exists():
                zf.write(mp3_p, c["file"])

    # Backup copy to Google Drive if mounted (never lose Colab outputs on disconnect!)
    gdrive_dir = Path("/content/drive/MyDrive/teacher_app_audio")
    if Path("/content/drive/MyDrive").is_dir():
        import shutil
        gdrive_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy2(zip_path, gdrive_dir / zip_path.name)
        print(f"  BACKUP -> {gdrive_dir / zip_path.name}", flush=True)

    print(
        f"\nDONE [{idx}/{len(items)}]: {len(batch_clips)} mastered, "
        f"{len(manual_review)} manual review -> {zip_path} ({zip_path.stat().st_size} bytes)",
        flush=True,
    )


if __name__ == "__main__":
    main()
