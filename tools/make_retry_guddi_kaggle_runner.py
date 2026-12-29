"""
Self-contained Kaggle / Colab Runner for the 6 timestamped Maya 2 specs:
  2026-12-29_2200_retry_satvik_hi.json   (2 clips  -> v/satvik/hi, voice=Satvik)
  2026-12-29_2200_retry_satvik_en.json   (9 clips  -> v/satvik/en, voice=Satvik)
  2026-12-29_2200_retry_meethi_hi.json   (1 clip   -> v/meethi/hi, voice=Ahana)
  2026-12-29_2200_retry_meethi_en.json   (1 clip   -> v/meethi/en, voice=Ahana)
  2026-12-29_2200_guddi_ahana_hi.json    (7 clips  -> v/guddi/hi,  voice=Ahana)
  2026-12-29_2200_guddi_ahana_en.json    (7 clips  -> v/guddi/en,  voice=Ahana)

Total: 27 clips (13 Batch 1 retries + 14 dedicated Guddi HI/EN clips).

How to run on Kaggle:
  1. New Notebook -> Settings -> Accelerator: GPU T4 x2, Internet: ON
  2. Paste this entire file into a single code cell (or upload & run as script)
  3. Click "Save & Run All (Commit)"
  4. Download /kaggle/working/2026-12-29_2200_guddi_and_retry.zip

Reliability lessons baked in:
  - Installs "maya3[server] @ git+https://github.com/MayaResearch/maya2-native"
    (NOT broken PyPI maya3[server]).
  - Uninstalls torchvision and sets TRANSFORMERS_NO_TORCHVISION=1 BEFORE imports.
  - Fetches specs from raw GitHub pinned commit ea61a4f (with local fallback).
  - Strictly isolates v/guddi/{hi,en} from v/meethi/{hi,en} and v/satvik/{hi,en}.
  - Packages everything into 2026-12-29_2200_guddi_and_retry.zip with
    manifest_report.json reporting generated and manualReview counts.
"""

from __future__ import annotations

import os

# Must be set before any transformers / maya3 imports.
os.environ["TRANSFORMERS_NO_TORCHVISION"] = "1"

import hashlib
import inspect
import json
import random
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import zipfile
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

STAMP = "2026-12-29_2200"
ZIP_NAME = f"{STAMP}_guddi_and_retry.zip"
SOURCE_REF = "ea61a4f"
RAW_BASE_URL = (
    f"https://raw.githubusercontent.com/sunnyenglishh/teacher-app/{SOURCE_REF}/tools/batches"
)

SPEC_NAMES = [
    f"{STAMP}_retry_satvik_hi",
    f"{STAMP}_retry_satvik_en",
    f"{STAMP}_retry_meethi_hi",
    f"{STAMP}_retry_meethi_en",
    f"{STAMP}_guddi_ahana_hi",
    f"{STAMP}_guddi_ahana_en",
]

ALLOWED_OUTFOLDERS = {
    "v/satvik/hi",
    "v/satvik/en",
    "v/meethi/hi",
    "v/meethi/en",
    "v/guddi/hi",
    "v/guddi/en",
}

SPEAKER_VOICE_ALLOWLIST = {
    "satvik": {"satvik"},
    "meethi": {"ahana"},
    "guddi": {"ahana"},
}

MODEL_REPO = "maya-research/maya2-native"
MODEL_REVISION = os.environ.get("MAYA2_REVISION", "main")
SR = 24000
SEEDS = [
    101, 202, 303, 404, 505, 606, 707, 808,
    909, 1010, 1111, 1212, 1313, 1414, 1515, 1616,
]
CARRIERS = {
    "hi": "अब सुनिए, {text}।",
    "en": "Now listen, {text}.",
}
GUDDI_PITCH_FACTOR = 1.122462  # +2 semitones when ffmpeg has librubberband
MAYA3_GIT_SPEC = "maya3[server] @ git+https://github.com/MayaResearch/maya2-native"


def is_cloud_notebook() -> bool:
    return os.path.isdir("/kaggle/working") or os.path.isdir("/content")


def get_work_dir() -> Path:
    if os.path.isdir("/kaggle/working"):
        return Path("/kaggle/working")
    if os.path.isdir("/content"):
        return Path("/content")
    return Path.cwd()


def setup_environment() -> None:
    """Install the known-good Maya 2 native package and strip torchvision."""
    if os.environ.get("SKIP_PIP_INSTALL") == "1":
        print("Skipping pip install (SKIP_PIP_INSTALL=1).", flush=True)
        return
    if not is_cloud_notebook() and os.environ.get("FORCE_PIP_INSTALL") != "1":
        print(
            "Local environment detected; skipping pip install. "
            "(Set FORCE_PIP_INSTALL=1 to force.)",
            flush=True,
        )
        return

    print("Removing torchvision (prevents transformers import breakage)...", flush=True)
    subprocess.run(
        [sys.executable, "-m", "pip", "uninstall", "-y", "torchvision"],
        check=False,
    )

    print(f"Installing {MAYA3_GIT_SPEC} ...", flush=True)
    subprocess.check_call(
        [
            sys.executable,
            "-m",
            "pip",
            "install",
            "--no-cache-dir",
            "--upgrade",
            MAYA3_GIT_SPEC,
            "huggingface_hub",
            "librosa",
            "pyloudnorm",
            "soundfile",
        ]
    )


def load_spec(spec_name: str) -> tuple[dict, str]:
    """Load spec from local repo fallback if present, otherwise fetch pinned GitHub raw JSON."""
    candidates = [
        Path("tools/batches") / f"{spec_name}.json",
        Path("batches") / f"{spec_name}.json",
    ]
    if "__file__" in globals():
        script_dir = Path(__file__).resolve().parent
        candidates.insert(0, script_dir / "batches" / f"{spec_name}.json")
        candidates.insert(1, script_dir.parent / "tools" / "batches" / f"{spec_name}.json")

    for local_path in candidates:
        if local_path.is_file():
            data = json.loads(local_path.read_text(encoding="utf-8"))
            return data, f"local:{local_path}"

    url = f"{RAW_BASE_URL}/{spec_name}.json"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "teacher-app-kaggle-runner/1.0"},
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw = resp.read().decode("utf-8")
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Failed to fetch spec {spec_name} from {url}: {exc}") from exc

    return json.loads(raw), url


def validate_spec(spec: dict, spec_name: str) -> tuple[str, str, str, str]:
    """Strictly validate folder isolation and voice-to-speaker mapping."""
    out_folder = str(spec.get("outFolder", "")).strip().strip("/")
    voice = str(spec.get("voice", "")).strip()
    items = spec.get("items") or []

    if out_folder not in ALLOWED_OUTFOLDERS:
        raise ValueError(f"Disallowed outFolder '{out_folder}' in {spec_name}")
    if not items:
        raise ValueError(f"Spec '{spec_name}' has no items")

    parts = out_folder.split("/")
    if len(parts) != 3 or parts[0] != "v":
        raise ValueError(f"Invalid versioned outFolder '{out_folder}' in {spec_name}")
    _, folder_speaker, folder_lang = parts

    allowed_voices = SPEAKER_VOICE_ALLOWLIST.get(folder_speaker, set())
    if voice.lower() not in allowed_voices:
        raise ValueError(
            f"Voice mismatch in {spec_name}: speaker='{folder_speaker}' cannot use voice='{voice}'"
        )

    for item in items:
        item_speaker = str(item.get("speaker", "")).strip()
        item_lang = str(item.get("lang", "")).strip()
        expected_folder = f"v/{item_speaker}/{item_lang}"
        if expected_folder != out_folder:
            raise ValueError(
                f"Isolation violation in {spec_name}: clip '{item.get('id')}' targets "
                f"'{expected_folder}' but pack outFolder is '{out_folder}'"
            )

    return out_folder, folder_speaker, folder_lang, voice


def ffmpeg_has_rubberband() -> bool:
    try:
        res = subprocess.run(
            ["ffmpeg", "-hide_banner", "-filters"],
            capture_output=True,
            text=True,
            check=False,
        )
        return "rubberband" in (res.stdout or "")
    except Exception:
        return False


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    setup_environment()

    import librosa
    import numpy as np
    import pyloudnorm as pyln
    import soundfile as sf
    from huggingface_hub import snapshot_download
    from maya3 import Maya3TTS

    try:
        import torch
    except Exception:
        torch = None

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

    def cut_after_carrier_pause(y: np.ndarray, db_thresh: float = -36.0) -> Optional[np.ndarray]:
        win = int(0.02 * SR)  # 20 ms frame
        hop = int(0.01 * SR)  # 10 ms hop
        energies = [
            rms_db(y[start : start + win])
            for start in range(0, max(1, len(y) - win), hop)
        ]
        if len(energies) < 30:
            return None

        lo = int(0.28 / 0.01)
        hi = max(lo + 1, len(energies) - int(0.15 / 0.01))
        candidates = [i for i in range(lo, hi) if energies[i] < db_thresh]
        if not candidates:
            return None

        best_idx = min(candidates, key=lambda idx: energies[idx])
        seg = y[best_idx * hop :]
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
        full_lufs = meter.integrated_loudness(full_audio)
        if not np.isfinite(full_lufs):
            full_lufs = -14.0
        gain = 10.0 ** ((-14.0 - full_lufs) / 20.0)
        y = (segment_audio * gain).astype(np.float32)

        _, (a, b) = librosa.effects.trim(y, top_db=45)
        pad_head = int(0.04 * SR)
        pad_tail = int(0.08 * SR)
        y = y[max(0, a - pad_head) : min(len(y), b + pad_tail)].copy()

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

    work_dir = get_work_dir()
    stage_root = work_dir / f"{STAMP}_guddi_and_retry_stage"
    if stage_root.exists():
        shutil.rmtree(stage_root)
    stage_root.mkdir(parents=True, exist_ok=True)
    zip_path = work_dir / ZIP_NAME

    has_rubberband = ffmpeg_has_rubberband()
    print(f"Work dir: {work_dir}", flush=True)
    print(f"Output zip: {zip_path}", flush=True)
    print(f"ffmpeg rubberband available: {has_rubberband}", flush=True)

    # 1) Load & validate all 6 specs up front (fail fast before GPU download)
    loaded_specs = []
    seen_outfolders = set()
    total_expected = 0
    for spec_name in SPEC_NAMES:
        spec, source = load_spec(spec_name)
        out_folder, speaker, lang, voice = validate_spec(spec, spec_name)
        if out_folder in seen_outfolders:
            raise ValueError(f"Duplicate outFolder '{out_folder}' across specs!")
        seen_outfolders.add(out_folder)
        n_items = len(spec["items"])
        total_expected += n_items
        loaded_specs.append((spec_name, spec, source, out_folder, speaker, lang, voice))
        print(
            f"  SPEC  {spec_name}: {n_items} clips -> {out_folder} (voice={voice}, src={source})",
            flush=True,
        )
    print(f"Total expected clips across {len(loaded_specs)} specs: {total_expected}", flush=True)

    # 2) Load Maya 2 native model once with max_seats=1
    t_start = time.time()
    print(f"\nDownloading {MODEL_REPO}@{MODEL_REVISION} ...", flush=True)
    model_path = snapshot_download(MODEL_REPO, revision=MODEL_REVISION)
    tts = Maya3TTS.from_pretrained(model_path, max_seats=1)
    gen_params = set(inspect.signature(tts.generate).parameters.keys())
    print(f"TTS READY | generate params: {sorted(gen_params)}", flush=True)
    meter = pyln.Meter(SR)

    def run_take(prompt: str, lang: str, voice: str, seed: int) -> np.ndarray:
        random.seed(seed)
        np.random.seed(seed)
        if torch is not None:
            torch.manual_seed(seed)
            if torch.cuda.is_available():
                torch.cuda.manual_seed_all(seed)
        kw = {}
        if "lang" in gen_params:
            kw["lang"] = lang
        if "voice" in gen_params:
            kw["voice"] = voice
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

    all_generated = []
    all_manual_review = []
    pack_reports = []
    seen_hashes_by_speaker: dict[str, str] = {}

    # 3) Run each spec into its strictly isolated folder under stage_root
    for spec_name, spec, source, out_folder, speaker, lang, voice in loaded_specs:
        items = spec["items"]
        out_dir = stage_root / out_folder
        out_dir.mkdir(parents=True, exist_ok=True)

        use_pitch_shift = speaker == "guddi" and has_rubberband
        pitch_factor = GUDDI_PITCH_FACTOR if use_pitch_shift else None
        pitch_semitones = 2 if use_pitch_shift else 0

        print(
            f"\n=== [{spec_name}] {len(items)} clips -> {out_folder} "
            f"(voice={voice}, pitch={pitch_semitones:+d} st) ===",
            flush=True,
        )

        ref_f0_word: Optional[float] = None
        ref_f0_sent: Optional[float] = None
        batch_clips = []
        manual_review = []

        for idx, item in enumerate(items, 1):
            key = str(item["id"])
            text = str(item["text"])
            clip_type = str(item.get("type", "sentence"))
            use_carrier = clip_type == "word"
            prompt = CARRIERS[lang].format(text=text) if use_carrier else text
            cur_ref_f0 = ref_f0_word if use_carrier else ref_f0_sent
            f0_tol = 2.5 if use_carrier else 4.0

            passing = []
            reject_counts: Counter[str] = Counter()

            for seed_idx, seed in enumerate(SEEDS):
                try:
                    y_full = run_take(prompt, lang, voice, seed)
                except Exception as exc:
                    reject_counts["gen_error"] += 1
                    print(f"    SEED_ERR {key} seed={seed}: {exc}", flush=True)
                    continue

                if len(y_full) < int(0.1 * SR):
                    reject_counts["too_short"] += 1
                    continue

                # 1) Clipped tail check BEFORE trim (last 30 ms < -35 dBFS)
                tail_n = int(0.03 * SR)
                if rms_db(y_full[-tail_n:]) > -35.0:
                    reject_counts["tail_clipped"] += 1
                    continue

                # 2) Carrier pause cut for single-word prompts
                if use_carrier:
                    thresh = -36.0 if seed_idx < 10 else -33.0
                    seg = cut_after_carrier_pause(y_full, db_thresh=thresh)
                    if seg is None:
                        reject_counts["no_carrier_pause"] += 1
                        continue
                else:
                    seg = y_full

                # 3) F0 median stability check vs matching category reference
                f0 = median_f0_hz(seg)
                if cur_ref_f0 is not None and f0 is not None and semitone_diff(f0, cur_ref_f0) > f0_tol:
                    reject_counts["f0_drift"] += 1
                    continue

                passing.append((seed, y_full, seg, f0, len(seg) / SR))
                if len(passing) >= 4:
                    break

            if not passing:
                reason = ", ".join(f"{k}={v}" for k, v in reject_counts.most_common()) or "unknown"
                entry = {
                    "pack": spec_name,
                    "outFolder": out_folder,
                    "speaker": speaker,
                    "lang": lang,
                    "key": key,
                    "text": text,
                    "type": clip_type,
                    "reason": f"no_passing_take_in_{len(SEEDS)}_seeds ({reason})",
                }
                manual_review.append(entry)
                all_manual_review.append(entry)
                print(f"  WARN  [{idx}/{len(items)}] {key}: queued for manualReview ({reason})", flush=True)
                continue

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
            elif not use_carrier and ref_f0_sent is None and best_f0 is not None:
                ref_f0_sent = best_f0

            fname = f"{key}.mp3"
            out_mp3 = out_dir / fname
            dur_sec = master_clip(best_full, best_seg, out_mp3, meter, pitch_factor=pitch_factor)
            digest = sha256_file(out_mp3)

            prev_owner = seen_hashes_by_speaker.get(digest)
            if prev_owner and prev_owner != speaker:
                print(
                    f"  WARN  cross-speaker hash collision: {out_folder}/{fname} matches {prev_owner}",
                    flush=True,
                )
            else:
                seen_hashes_by_speaker[digest] = speaker

            clip_record = {
                "key": key,
                "text": text,
                "file": fname,
                "sha256": digest,
                "duration": dur_sec,
                "type": clip_type,
                "replace": True,
            }
            batch_clips.append(clip_record)
            all_generated.append({
                "pack": spec_name,
                "outFolder": out_folder,
                "speaker": speaker,
                "lang": lang,
                "voice": voice,
                "file": f"{out_folder}/{fname}",
                **clip_record,
            })
            print(
                f"  OK    [{idx}/{len(items)}] {out_folder}/{fname} "
                f"({dur_sec:.2f}s, {out_mp3.stat().st_size}B)",
                flush=True,
            )

        batch_manifest = {
            "batchId": spec_name,
            "speaker": speaker,
            "lang": lang,
            "ttsVoice": voice.lower(),
            "outFolder": out_folder,
            "pitchSemitones": pitch_semitones,
            "sourceSpec": source,
            "replace": True,
            "clips": batch_clips,
            "manualReview": manual_review,
        }
        (out_dir / "batch.json").write_text(
            json.dumps(batch_manifest, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        pack_reports.append({
            "name": spec_name,
            "voice": voice,
            "speaker": speaker,
            "lang": lang,
            "outFolder": out_folder,
            "pitchSemitones": pitch_semitones,
            "expected": len(items),
            "generated": len(batch_clips),
            "manualReview": len(manual_review),
            "manualReviewKeys": [m["key"] for m in manual_review],
        })

    # 4) Write top-level manifest_report.json
    manifest_report = {
        "stamp": STAMP,
        "zipName": ZIP_NAME,
        "sourceRef": SOURCE_REF,
        "model": MODEL_REPO,
        "modelRevision": MODEL_REVISION,
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "elapsedSeconds": round(time.time() - t_start, 2),
        "totals": {
            "packs": len(pack_reports),
            "expected": total_expected,
            "generated": len(all_generated),
            "manualReview": len(all_manual_review),
        },
        "packs": pack_reports,
        "clips": all_generated,
        "manualReview": all_manual_review,
    }
    report_path = stage_root / "manifest_report.json"
    report_path.write_text(
        json.dumps(manifest_report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    # 5) Auto-package into timestamped zip preserving strict v/{speaker}/{lang}/ isolation
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.write(report_path, "manifest_report.json")
        for pr in pack_reports:
            rel_batch = f"{pr['outFolder']}/batch.json"
            abs_batch = stage_root / rel_batch
            if abs_batch.exists():
                zf.write(abs_batch, rel_batch)
        for clip in all_generated:
            rel_mp3 = clip["file"]
            abs_mp3 = stage_root / rel_mp3
            if abs_mp3.exists():
                zf.write(abs_mp3, rel_mp3)

    # Optional Google Drive backup when running in Colab with Drive mounted
    gdrive_dir = Path("/content/drive/MyDrive/teacher_app_audio")
    if Path("/content/drive/MyDrive").is_dir():
        gdrive_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy2(zip_path, gdrive_dir / zip_path.name)
        print(f"BACKUP -> {gdrive_dir / zip_path.name}", flush=True)

    print("\n================ FINAL REPORT ================", flush=True)
    for pr in pack_reports:
        print(
            f"  {pr['name']:<32} | {pr['outFolder']:<11} | "
            f"generated={pr['generated']}/{pr['expected']} | manualReview={pr['manualReview']}",
            flush=True,
        )
    print("----------------------------------------------", flush=True)
    print(
        f"TOTAL: generated={len(all_generated)}/{total_expected}, "
        f"manualReview={len(all_manual_review)} | "
        f"elapsed={manifest_report['elapsedSeconds']:.1f}s",
        flush=True,
    )
    print(f"ZIP: {zip_path} ({zip_path.stat().st_size} bytes)", flush=True)
    if all_manual_review:
        print("Manual review keys:", ", ".join(m["key"] for m in all_manual_review), flush=True)


if __name__ == "__main__":
    main()
