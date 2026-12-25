"""
Crystal-Clear Indian Hindi MP3 Generator for "वैज्ञानिक अंकल" & "आर्यभट्ट जी".
Uses gTTS (Google Indian Hindi, lang="hi", tld="co.in", 100% free, no API key)
to pre-generate accurate, natural Hindi static MP3 files into public/audio/ + manifest.json.
Zero runtime TTS / zero browser speechSynthesis!

Usage:
    python tools/make_audio.py
"""

import hashlib
import json
import math
import shutil
import struct
import subprocess
import time
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIALOGUES_PATH = ROOT / "data" / "dialogues.json"
OUT_DIR = ROOT / "public" / "audio"
CACHE_DIR = ROOT / "tools" / ".audio_cache"
MANIFEST_PATH = OUT_DIR / "manifest.json"
HASH_CACHE_PATH = CACHE_DIR / "hashes.json"

VOICE_TAG = "gtts-hi-in-v1"


def get_ffmpeg() -> str:
    sys_ffmpeg = shutil.which("ffmpeg")
    if sys_ffmpeg:
        return sys_ffmpeg
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        raise RuntimeError("FFmpeg not found. Run: pip install imageio-ffmpeg")


def measure_and_clean_mp3(ffmpeg_bin: str, raw_mp3: Path, out_mp3: Path, mood: str) -> float:
    tmp_wav = CACHE_DIR / f"{out_mp3.stem}.tmp.wav"
    # Keep natural human Hindi pronunciation — gentle padding for counting so nothing clips!
    if mood == "count":
        af = "aresample=44100,adelay=60|60,volume=1.25,apad=pad_dur=0.14"
    else:
        af = "aresample=44100,volume=1.20"

    subprocess.run(
        [ffmpeg_bin, "-y", "-loglevel", "error", "-i", str(raw_mp3), "-af", af, str(tmp_wav)],
        check=True,
    )
    with wave.open(str(tmp_wav), "rb") as wf:
        dur = round(wf.getnframes() / float(wf.getframerate()), 3)
    subprocess.run(
        [
            ffmpeg_bin, "-y", "-loglevel", "error",
            "-i", str(tmp_wav), "-codec:a", "libmp3lame", "-b:a", "96k", str(out_mp3),
        ],
        check=True,
    )
    tmp_wav.unlink(missing_ok=True)
    return dur


def generate_playful_bgm(ffmpeg_bin: str, out_mp3: Path):
    if out_mp3.exists():
        return
    sr = 22050
    notes = [
        (523.25, 0.28), (659.25, 0.28), (783.99, 0.28), (659.25, 0.28),
        (587.33, 0.28), (698.46, 0.28), (880.00, 0.28), (698.46, 0.28),
        (523.25, 0.28), (659.25, 0.28), (783.99, 0.28), (1046.5, 0.42),
        (880.00, 0.28), (783.99, 0.28), (659.25, 0.28), (587.33, 0.42),
    ]
    samples = []
    for freq, dur in notes:
        n_samp = int(sr * dur)
        for i in range(n_samp):
            t = i / sr
            env = math.exp(-t * 6.5) * min(1.0, t * 80.0)
            val = (
                0.55 * math.sin(2 * math.pi * freq * t)
                + 0.2 * math.sin(2 * math.pi * freq * 2 * t)
                + 0.1 * math.sin(2 * math.pi * (freq / 2) * t)
            )
            samples.append(int(max(-1.0, min(1.0, val * env * 0.28)) * 32767))

    tmp_wav = CACHE_DIR / "bgm_tmp.wav"
    with wave.open(str(tmp_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(struct.pack("<" + "h" * len(samples), *samples))

    subprocess.run(
        [
            ffmpeg_bin, "-y", "-loglevel", "error",
            "-i", str(tmp_wav), "-codec:a", "libmp3lame", "-b:a", "96k", str(out_mp3),
        ],
        check=True,
    )
    tmp_wav.unlink(missing_ok=True)


def main():
    from gtts import gTTS

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    ffmpeg_bin = get_ffmpeg()

    dialogues = json.loads(DIALOGUES_PATH.read_text(encoding="utf-8"))
    old_hashes = (
        json.loads(HASH_CACHE_PATH.read_text(encoding="utf-8"))
        if HASH_CACHE_PATH.exists()
        else {}
    )
    old_manifest = (
        json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
        if MANIFEST_PATH.exists()
        else {}
    )

    new_hashes = {}
    manifest = {}
    generated = 0

    for item in dialogues:
        did = item["id"]
        text = item["text"]
        mood = item.get("mood", "normal")
        sig = hashlib.sha256(f"{VOICE_TAG}|{did}|{mood}|{text}".encode("utf-8")).hexdigest()[:16]
        new_hashes[did] = sig
        mp3_name = f"{did}.mp3"
        mp3_path = OUT_DIR / mp3_name

        if old_hashes.get(did) == sig and mp3_path.exists() and did in old_manifest:
            manifest[did] = old_manifest[did]
            continue

        raw_mp3 = CACHE_DIR / f"{did}.raw.mp3"
        tts = gTTS(text=text, lang="hi", tld="co.in", slow=False)
        tts.save(str(raw_mp3))
        dur = measure_and_clean_mp3(ffmpeg_bin, raw_mp3, mp3_path, mood)
        raw_mp3.unlink(missing_ok=True)

        manifest[did] = {
            "file": f"/audio/{mp3_name}",
            "text": text,
            "duration": dur,
            "mood": mood,
        }
        generated += 1
        if generated % 20 == 0 or generated <= 10:
            print(f"  [{generated}] Generated {mp3_name} ({dur:.2f}s)")
        time.sleep(0.08)

    generate_playful_bgm(ffmpeg_bin, OUT_DIR / "bgm.mp3")

    MANIFEST_PATH.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    HASH_CACHE_PATH.write_text(
        json.dumps(new_hashes, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"Done! {generated} generated, {len(manifest)} total clips in {MANIFEST_PATH}")


if __name__ == "__main__":
    main()
