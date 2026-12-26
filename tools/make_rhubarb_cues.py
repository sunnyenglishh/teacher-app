"""
Batch-generate offline Rhubarb Lip Sync JSON cues (A, B, C, D, E, F, G, H, X)
using phonetic recognizer (-r phonetic -f json) for all MP3 audio clips.

Usage:
    C:/Python312/python.exe tools/make_rhubarb_cues.py
"""

import os
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "public" / "audio"
OUT_DIR = AUDIO_DIR / "lipsync"
RHUBARB_EXE = ROOT / "tools" / "rhubarb" / "Rhubarb-Lip-Sync-1.13.0-Windows" / "rhubarb.exe"
FFMPEG_EXE = imageio_ffmpeg.get_ffmpeg_exe()


def process_mp3(mp3_path: Path) -> tuple[str, bool, str]:
    clip_id = mp3_path.stem
    out_json = OUT_DIR / f"{clip_id}.json"
    if out_json.exists() and out_json.stat().st_size > 20:
        return (clip_id, True, "cached")

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = tmp.name

    try:
        # Convert MP3 -> 16kHz mono PCM WAV for fast, clean Rhubarb phonetic recognition
        subprocess.run(
            [FFMPEG_EXE, "-y", "-i", str(mp3_path), "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", wav_path],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=True,
        )
        subprocess.run(
            [str(RHUBARB_EXE), "-r", "phonetic", "-f", "json", "-o", str(out_json), wav_path],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=True,
        )
        return (clip_id, True, "ok")
    except Exception as e:
        return (clip_id, False, str(e))
    finally:
        try:
            os.remove(wav_path)
        except OSError:
            pass


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    # Prioritize core, counting, reactions, questions & explanations first (skip bgm)
    mp3s = sorted(
        p for p in AUDIO_DIR.glob("*.mp3")
        if p.stem != "bgm" and not p.stem.startswith("opt_")
    )
    print(f"Running Rhubarb phonetic lip-sync on {len(mp3s)} core clips...")
    ok = 0
    failed = 0
    with ThreadPoolExecutor(max_workers=6) as ex:
        futs = [ex.submit(process_mp3, p) for p in mp3s]
        for fut in as_completed(futs):
            cid, success, msg = fut.result()
            if success:
                ok += 1
            else:
                failed += 1
                print(f"  FAIL {cid}: {msg}")
    print(f"Done: {ok} succeeded, {failed} failed -> {OUT_DIR}")


if __name__ == "__main__":
    main()
