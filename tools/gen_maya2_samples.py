"""
Strict Maya 2 Native SAMPLE Generator (tools/gen_maya2_samples.py)
- Model: ONLY maya-research/maya2-native (NO Edge-TTS, NO browser TTS, NO fallback!)
- Loads Maya3TTS ONCE, generates all 50 single-language samples:
  * Meethi Madam (Ahana): 10 clips (8 HI + 2 EN)
  * Aryabhata Ji (Siddhant): 10 clips (8 HI + 2 EN)
  * Jadu/Danda Sir (Abhay): 10 clips (8 HI + 2 EN)
  * Scientist Uncle (Ritvik): 10 HI clips
  * Scientist EN comparison: 5 Ritvik + 5 Akshat clips
- Exports WAV + loudness-normalized MP3 + Opus (strictly using data/voice_profiles.json)
- Writes sample_manifest.json with voice, lang, model, duration, and status report.

Run on Linux / Google Colab T4 (12GB+ NVIDIA GPU, CUDA 12.8):
  pip install "maya3[server] @ git+https://github.com/MayaResearch/maya2-native" \
    --extra-index-url https://download.pytorch.org/whl/cu128
  python tools/gen_maya2_samples.py
"""
import json, subprocess, sys, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROFILES_PATH = ROOT / "data" / "voice_profiles.json"
BATCH_PATH = ROOT / "data" / "maya2_sample_batch.json"
OUT_DIR = ROOT / "maya2_samples_out"
WAV_DIR = OUT_DIR / "wav"
MP3_DIR = OUT_DIR / "mp3"
OPUS_DIR = OUT_DIR / "opus"
MODEL_ID = "maya-research/maya2-native"


def main():
    if not PROFILES_PATH.exists():
        print(f"ERROR: Missing {PROFILES_PATH}", file=sys.stderr)
        sys.exit(1)
    profiles = json.loads(PROFILES_PATH.read_text(encoding="utf-8"))
    default_filter = profiles["loudnessTarget"]
    teachers = profiles["teachers"]

    # Strict import — NEVER fall back to Edge-TTS or any other engine!
    try:
        from maya3 import Maya3TTS
        import soundfile as sf
    except ImportError as exc:
        print(
            f"ERROR: maya3 is NOT installed ({exc}).\n"
            "Install on Linux + NVIDIA GPU (12GB+, CUDA 12.8):\n"
            '  pip install "maya3[server] @ git+https://github.com/MayaResearch/maya2-native" '
            "--extra-index-url https://download.pytorch.org/whl/cu128\n"
            "Refusing any fallback engine.",
            file=sys.stderr,
        )
        sys.exit(2)

    jobs = json.loads(BATCH_PATH.read_text(encoding="utf-8"))
    WAV_DIR.mkdir(parents=True, exist_ok=True)
    MP3_DIR.mkdir(parents=True, exist_ok=True)
    OPUS_DIR.mkdir(parents=True, exist_ok=True)

    print(f"Loading {MODEL_ID} ONCE (max_seats=1)...")
    tts = Maya3TTS.from_pretrained(MODEL_ID, max_seats=1)

    sample_manifest = {}
    ok_count = 0
    failed = []
    short_review = []

    try:
        for idx, job in enumerate(jobs, 1):
            cid = job["id"]
            teacher_id = job["teacher"]
            voice = job["voice"]
            lang = job["lang"]
            text = job["text"].strip()

            prof = teachers.get(teacher_id, {})
            filt = prof.get("ffmpegFilter") or default_filter
            wav_path = WAV_DIR / f"{cid}.wav"
            mp3_path = MP3_DIR / f"{cid}.mp3"
            opus_path = OPUS_DIR / f"{cid}.opus"

            try:
                audio = tts.generate(text, lang=lang, voice=voice, normalize=True)
                sf.write(str(wav_path), audio, 24000)
                dur = round(len(audio) / 24000.0, 3)

                subprocess.run(
                    ["ffmpeg", "-y", "-i", str(wav_path), "-af", filt, "-b:a", "96k", str(mp3_path)],
                    check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                )
                subprocess.run(
                    ["ffmpeg", "-y", "-i", str(wav_path), "-af", filt, "-c:a", "libopus", "-b:a", "32k", str(opus_path)],
                    check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                )

                # Flag suspiciously short/long clips for manual listen check (numbers/options!)
                is_short_word = len(text.split()) <= 2
                if dur < 0.25 or (is_short_word and dur > 2.2):
                    short_review.append((cid, dur, text))

                sample_manifest[cid] = {
                    "file": f"/audio/{cid}.mp3",
                    "opus": f"/audio/opus/{cid}.opus",
                    "text": text,
                    "voice": voice,
                    "lang": lang,
                    "model": MODEL_ID,
                    "teacher": teacher_id,
                    "duration": dur,
                }
                ok_count += 1
                print(f"[{idx}/{len(jobs)}] OK   {cid} ({voice}, {lang}, {dur:.2f}s)")
            except Exception as exc:
                failed.append((cid, str(exc)))
                print(f"[{idx}/{len(jobs)}] FAIL {cid}: {exc}", file=sys.stderr)
    finally:
        tts.close()

    (OUT_DIR / "sample_manifest.json").write_text(
        json.dumps(sample_manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    zip_path = OUT_DIR / "maya2_samples_50.zip"
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for folder in (MP3_DIR, OPUS_DIR):
            for f in sorted(folder.iterdir()):
                zf.write(f, arcname=f"{folder.name}/{f.name}")
        zf.write(OUT_DIR / "sample_manifest.json", arcname="sample_manifest.json")

    print("\n=== MAYA 2 NATIVE SAMPLE REPORT ===")
    print(f"Created : {ok_count}/{len(jobs)}")
    print(f"Failed  : {len(failed)}")
    if failed:
        for cid, err in failed:
            print(f"  - {cid}: {err}")
    print(f"Flagged for listen check (short/count clips): {len(short_review)}")
    for cid, dur, txt in short_review:
        print(f"  - {cid} ({dur:.2f}s): {txt}")
    print(f"Unverified: ALL {ok_count} clips need human listen approval before running full batch.")
    print(f"ZIP ready : {zip_path}")


if __name__ == "__main__":
    main()
