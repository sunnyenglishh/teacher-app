"""
Offline Hindi MP3 Audio Generator for "वैज्ञानिक अंकल" Math Teacher App.
Uses Piper TTS (hi_IN-rohan-medium) + FFmpeg pitch-shifting.
Incremental: only regenerates lines whose text or mood changed.

Usage:
    python tools/make_audio.py
"""

import hashlib
import json
import math
import os
import shutil
import struct
import subprocess
import sys
import urllib.request
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIALOGUES_PATH = ROOT / "data" / "dialogues.json"
OUT_DIR = ROOT / "public" / "audio"
CACHE_DIR = ROOT / "tools" / ".piper_cache"
MANIFEST_PATH = OUT_DIR / "manifest.json"
HASH_CACHE_PATH = CACHE_DIR / "hashes.json"

VOICE_NAME = "hi_IN-rohan-medium"
VOICE_BASE_URL = (
    "https://huggingface.co/rhasspy/piper-voices/resolve/main/hi/hi_IN/rohan/medium"
)
VOICE_ONNX = CACHE_DIR / f"{VOICE_NAME}.onnx"
VOICE_JSON = CACHE_DIR / f"{VOICE_NAME}.onnx.json"


def get_ffmpeg() -> str:
    sys_ffmpeg = shutil.which("ffmpeg")
    if sys_ffmpeg:
        return sys_ffmpeg
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        raise RuntimeError(
            "FFmpeg not found. Install ffmpeg on PATH or run: pip install imageio-ffmpeg"
        )


def download_voice():
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    for fname, dest in [
        (f"{VOICE_NAME}.onnx", VOICE_ONNX),
        (f"{VOICE_NAME}.onnx.json", VOICE_JSON),
    ]:
        if not dest.exists():
            url = f"{VOICE_BASE_URL}/{fname}"
            print(f"Downloading Piper Hindi voice: {fname} ...")
            urllib.request.urlretrieve(url, dest)
            print(f"Saved {dest} ({dest.stat().st_size / 1024 / 1024:.1f} MB)")


def wav_duration_sec(wav_path: Path) -> float:
    with wave.open(str(wav_path), "rb") as wf:
        frames = wf.getnframes()
        rate = wf.getframerate()
        return round(frames / float(rate), 3) if rate else 0.0


def synthesize_piper_wav(voice, text: str, wav_path: Path, mood: str = "normal"):
    try:
        from piper.config import SynthesisConfig

        cfg = (
            SynthesisConfig(length_scale=1.28, noise_scale=0.5, noise_w_scale=0.6)
            if mood == "count"
            else SynthesisConfig(length_scale=1.05)
        )
        with wave.open(str(wav_path), "wb") as wf:
            voice.synthesize_wav(text, wf, syn_config=cfg)
    except Exception:
        with wave.open(str(wav_path), "wb") as wf:
            voice.synthesize_wav(text, wf)


def convert_to_cartoon_mp3(ffmpeg_bin: str, wav_path: Path, mp3_path: Path, mood: str) -> float:
    # Read original sample rate
    with wave.open(str(wav_path), "rb") as wf:
        sr = wf.getframerate()

    # Clean audio processing: keep counting 100% natural with lead-in & trail silence (zero clipping!)
    if mood == "count":
        af = "aresample=44100,adelay=80|80,volume=1.35,apad=pad_dur=0.18"
    elif mood == "angry":
        new_sr = int(sr * 1.12)
        af = f"asetrate={new_sr},aresample=44100,atempo=0.95,volume=1.25"
    elif mood == "happy":
        new_sr = int(sr * 1.08)
        af = f"asetrate={new_sr},aresample=44100,atempo=0.95,volume=1.25"
    else:
        new_sr = int(sr * 1.05)
        af = f"asetrate={new_sr},aresample=44100,atempo=0.96,volume=1.25"

    # Also measure output duration accurately via temporary processed wav
    proc_wav = wav_path.with_suffix(".proc.wav")
    subprocess.run(
        [ffmpeg_bin, "-y", "-loglevel", "error", "-i", str(wav_path), "-af", af, str(proc_wav)],
        check=True,
    )
    dur = wav_duration_sec(proc_wav)
    subprocess.run(
        [
            ffmpeg_bin,
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(proc_wav),
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "96k",
            str(mp3_path),
        ],
        check=True,
    )
    proc_wav.unlink(missing_ok=True)
    return dur


def generate_playful_bgm(ffmpeg_bin: str, out_mp3: Path):
    """Synthesize a gentle, royalty-free playful xylophone lab loop (CC0)."""
    if out_mp3.exists():
        return
    print("Generating royalty-free playful lab background music (bgm.mp3)...")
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
            ffmpeg_bin,
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(tmp_wav),
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "96k",
            str(out_mp3),
        ],
        check=True,
    )
    tmp_wav.unlink(missing_ok=True)


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    CACHE_DIR.mkdir(parents=True, exist_ok=True)

    ffmpeg_bin = get_ffmpeg()
    download_voice()

    from piper.voice import PiperVoice

    print(f"Loading Piper voice model: {VOICE_ONNX.name} ...")
    voice = PiperVoice.load(str(VOICE_ONNX), config_path=str(VOICE_JSON))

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
    generated_count = 0

    for item in dialogues:
        did = item["id"]
        text = item["text"]
        mood = item.get("mood", "normal")
        sig = hashlib.sha256(f"v4|{did}|{mood}|{text}|{VOICE_NAME}".encode("utf-8")).hexdigest()[:16] if mood == "count" else hashlib.sha256(f"v3|{did}|{mood}|{text}|{VOICE_NAME}".encode("utf-8")).hexdigest()[:16]
        new_hashes[did] = sig

        mp3_name = f"{did}.mp3"
        mp3_path = OUT_DIR / mp3_name

        if old_hashes.get(did) == sig and mp3_path.exists() and did in old_manifest:
            manifest[did] = old_manifest[did]
            continue

        tmp_wav = CACHE_DIR / f"{did}.wav"
        synthesize_piper_wav(voice, text, tmp_wav, mood)
        dur = convert_to_cartoon_mp3(ffmpeg_bin, tmp_wav, mp3_path, mood)
        tmp_wav.unlink(missing_ok=True)

        manifest[did] = {
            "file": f"/audio/{mp3_name}",
            "text": text,
            "duration": dur,
            "mood": mood,
        }
        generated_count += 1
        print(f"  [{generated_count}] Generated {mp3_name} ({dur:.2f}s)")

    generate_playful_bgm(ffmpeg_bin, OUT_DIR / "bgm.mp3")

    # Generate playful kids giggle SFX ("ही ही ही हा हा!") using higher-pitched Piper voice
    laugh_mp3 = OUT_DIR / "kids_laugh.mp3"
    if not laugh_mp3.exists():
        print("Generating funny background kids giggle SFX (kids_laugh.mp3)...")
        tmp_laugh = CACHE_DIR / "kids_laugh.wav"
        synthesize_piper_wav(voice, "ही ही ही! हा हा हा! ही ही!", tmp_laugh, "happy")
        with wave.open(str(tmp_laugh), "rb") as wf:
            lsr = wf.getframerate()
        af_laugh = f"asetrate={int(lsr * 1.48)},aresample=44100,atempo=0.95,volume=1.1"
        subprocess.run(
            [
                ffmpeg_bin, "-y", "-loglevel", "error",
                "-i", str(tmp_laugh), "-af", af_laugh,
                "-codec:a", "libmp3lame", "-b:a", "96k", str(laugh_mp3),
            ],
            check=True,
        )
        tmp_laugh.unlink(missing_ok=True)

    MANIFEST_PATH.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    HASH_CACHE_PATH.write_text(
        json.dumps(new_hashes, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"Done! {generated_count} updated, {len(manifest)} total clips in {MANIFEST_PATH}")


if __name__ == "__main__":
    main()
