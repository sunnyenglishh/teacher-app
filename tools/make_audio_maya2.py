"""
Maya 2 Native (maya-research/maya2-native, Apache 2.0) Offline Hindi MP3 Generator.
Requires an NVIDIA CUDA GPU (runs free on Google Colab T4 GPU in ~2 minutes!).

Google Colab Setup:
    !pip install "git+https://github.com/MayaResearch/maya2-native.git" --extra-index-url https://download.pytorch.org/whl/cu128 soundfile
    !apt-get -qq install -y ffmpeg
    # Upload data/dialogues.json and this script, then run:
    !python make_audio_maya2.py
    # Download the generated public/audio/ folder into D:/teacher-app/public/audio/
"""

import json
import subprocess
import wave
from pathlib import Path

import soundfile as sf
from maya3 import Maya3TTS

ROOT = Path(__file__).resolve().parent.parent
DIALOGUES_PATH = (
    ROOT / "data" / "dialogues.json"
    if (ROOT / "data" / "dialogues.json").exists()
    else Path("dialogues.json")
)
OUT_DIR = ROOT / "public" / "audio"
MANIFEST_PATH = OUT_DIR / "manifest.json"

MODEL_ID = "maya-research/maya2-native"
SCIENTIST_VOICE = "Abhay"  # Top-ranked Indian Hindi male voice


def wav_to_mp3(wav_path: Path, mp3_path: Path) -> float:
    with wave.open(str(wav_path), "rb") as wf:
        dur = round(wf.getnframes() / float(wf.getframerate()), 3)
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(wav_path),
            "-codec:a", "libmp3lame", "-b:a", "128k",
            str(mp3_path),
        ],
        check=True,
    )
    return dur


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    dialogues = json.loads(DIALOGUES_PATH.read_text(encoding="utf-8"))

    print(f"Loading {MODEL_ID} on CUDA GPU...")
    tts = Maya3TTS.from_pretrained(MODEL_ID, max_seats=8)

    manifest = {}
    for idx, item in enumerate(dialogues, 1):
        did = item["id"]
        text = item["text"]
        mood = item.get("mood", "normal")

        wav = tts.generate(text, voice=SCIENTIST_VOICE, lang="hi")
        tmp_wav = OUT_DIR / f"{did}.tmp.wav"
        mp3_path = OUT_DIR / f"{did}.mp3"

        sf.write(str(tmp_wav), wav, 24000)
        dur = wav_to_mp3(tmp_wav, mp3_path)
        tmp_wav.unlink(missing_ok=True)

        manifest[did] = {
            "file": f"/audio/{did}.mp3",
            "text": text,
            "duration": dur,
            "mood": mood,
        }
        if idx % 15 == 0 or idx <= 5:
            print(f"  [{idx}/{len(dialogues)}] {did}.mp3 ({dur:.2f}s)")

    MANIFEST_PATH.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"Done! {len(manifest)} Maya 2 Native Hindi clips saved to {OUT_DIR}")


if __name__ == "__main__":
    main()
