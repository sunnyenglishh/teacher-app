"""
Single-Source-of-Truth Maya 2 Native Audio Generator (tools/make_audio_maya2.py)
Reads mayaVoice, ffmpegFilter, and loudnessTarget strictly from data/voice_profiles.json.
Fails loudly if maya3 (maya-research/maya2-native) is unavailable unless --allow-fallback is passed!

Usage (on GPU machine / Google Colab T4 / Modal / Kaggle T4 x2):
    python tools/make_audio_maya2.py --batch touch
    python tools/make_audio_maya2.py --batch meethi
    python tools/make_audio_maya2.py --batch all
"""
import argparse, json, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOICE_PROFILES_PATH = ROOT / "data" / "voice_profiles.json"
TOUCH_PATH = ROOT / "data" / "touch_reactions.json"
QUESTIONS_PATH = ROOT / "data" / "questions.json"
HARD_QUESTIONS_PATH = ROOT / "data" / "hard_questions.json"
AUDIO_DIR = ROOT / "public" / "audio"
OPUS_DIR = AUDIO_DIR / "opus"
MANIFEST_PATH = AUDIO_DIR / "manifest.json"


def load_profiles():
    if not VOICE_PROFILES_PATH.exists():
        raise FileNotFoundError(f"Missing single-source voice profiles: {VOICE_PROFILES_PATH}")
    return json.loads(VOICE_PROFILES_PATH.read_text(encoding="utf-8"))


def get_teacher_profile(profiles: dict, teacher_id: str) -> dict:
    teachers = profiles.get("teachers", {})
    if teacher_id not in teachers:
        raise KeyError(f"Teacher '{teacher_id}' missing in data/voice_profiles.json! Refusing to guess voice.")
    prof = teachers[teacher_id]
    if not prof.get("mayaVoice"):
        raise ValueError(f"Teacher '{teacher_id}' has no locked mayaVoice in data/voice_profiles.json!")
    return prof


def build_jobs(batch: str) -> list[tuple[str, str, str, str]]:
    """Returns list of (clip_id, teacher_id, lang, text)."""
    jobs = []
    if batch in ("touch", "all"):
        touch = json.loads(TOUCH_PATH.read_text(encoding="utf-8"))
        for teacher_id, zones in touch.items():
            for zone, spec in zones.items():
                for lang in ("hi", "en"):
                    jobs.append((f"touch_{teacher_id}_{zone}_{lang}", teacher_id, lang, spec[lang]))
    if batch in ("meethi", "all"):
        qs = json.loads(QUESTIONS_PATH.read_text(encoding="utf-8"))
        hqs = json.loads(HARD_QUESTIONS_PATH.read_text(encoding="utf-8"))
        manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
        for q in qs + hqs:
            qid = q["id"]
            hi_txt = manifest.get(f"mq_{qid}", {}).get("text") or q["prompt"]
            en_txt = manifest.get(f"en_mq_{qid}", {}).get("text") or q.get("promptEn") or q["prompt"]
            jobs.append((f"mq_{qid}", "meethi_madam", "hi", hi_txt))
            jobs.append((f"en_mq_{qid}", "meethi_madam", "en", en_txt))
    return jobs


def main():
    parser = argparse.ArgumentParser(description="Strict Maya 2 Native audio generator")
    parser.add_argument("--batch", choices=["touch", "meethi", "all"], default="touch")
    parser.add_argument("--allow-fallback", action="store_true", help="Explicitly permit edge-tts fallback if maya3 unavailable")
    args = parser.parse_args()

    profiles = load_profiles()
    loudness = profiles["loudnessTarget"]
    jobs = build_jobs(args.batch)

    try:
        from maya3 import Maya3TTS
        import soundfile as sf
        tts = Maya3TTS.from_pretrained("maya-research/maya2-native", max_seats=1)
        use_maya = True
    except ImportError as exc:
        if not args.allow_fallback:
            print(
                f"ERROR: maya3 (maya-research/maya2-native) is not installed in this environment ({exc}).\n"
                "Refusing to silently mix TTS engines! Run on a CUDA GPU with `pip install maya3` "
                "or pass --allow-fallback explicitly.",
                file=sys.stderr,
            )
            sys.exit(2)
        use_maya = False

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    OPUS_DIR.mkdir(parents=True, exist_ok=True)

    for cid, teacher_id, lang, text in jobs:
        prof = get_teacher_profile(profiles, teacher_id)
        maya_voice = prof["mayaVoice"]
        filt = prof.get("ffmpegFilter") or loudness
        if teacher_id == "meethi_madam":
            filt = f"{filt},treble=g=1.5:f=5000"

        wav_path = AUDIO_DIR / f"_{cid}_raw.wav"
        mp3_path = AUDIO_DIR / f"{cid}.mp3"
        opus_path = OPUS_DIR / f"{cid}.opus"

        if use_maya:
            waveform = tts.generate(text, lang=lang, voice=maya_voice, normalize=True)
            sf.write(str(wav_path), waveform, 24000)
            engine_tag = "maya2-native"
        else:
            import asyncio, edge_tts
            edge_v = prof["fallbackEdgeVoiceHi"] if lang == "hi" else prof["fallbackEdgeVoiceEn"]
            raw_mp3 = AUDIO_DIR / f"_{cid}_edge.mp3"
            asyncio.run(edge_tts.Communicate(text, edge_v).save(str(raw_mp3)))
            wav_path = raw_mp3
            engine_tag = "edge-tts-fallback"

        subprocess.run(["ffmpeg", "-y", "-i", str(wav_path), "-af", filt, "-b:a", "96k", str(mp3_path)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        subprocess.run(["ffmpeg", "-y", "-i", str(wav_path), "-af", filt, "-c:a", "libopus", "-b:a", "32k", str(opus_path)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        wav_path.unlink(missing_ok=True)

        manifest[cid] = {
            "file": f"/audio/{cid}.mp3",
            "opus": f"/audio/opus/{cid}.opus",
            "text": text,
            "voice": maya_voice,
            "voiceEngine": engine_tag,
            "teacher": teacher_id,
            "lang": lang,
        }
        print(f"Generated [{engine_tag}] {cid} ({maya_voice})")

    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"DONE: {len(jobs)} clips written to manifest.json")


if __name__ == "__main__":
    main()
