"""
Resumable, Hash-Cached Maya 2 Native Audio Generator (Colab + Kaggle + Linux GPU)
=================================================================================
1. Loads `maya-research/maya2-native` ONCE (skips loading if 0 clips need work).
2. Hashes `(text + voice + lang + model + ffmpeg_filter)` -> builds ONLY new/changed clips.
3. Auto-detects Google Colab (mounts Google Drive -> /content/drive/MyDrive/teacher_app_maya2)
   or Kaggle (/kaggle/working/teacher_app_maya2) and saves EVERY clip + manifest.json
   atomically right after generation so session disconnects lose ZERO work.
4. Re-running resumes cleanly from the exact next clip.
5. Prints & saves exact lists of Created, Skipped, and Failed clips.
6. Strictly `maya-research/maya2-native` built-in voices ONLY (ZERO fallback).

Usage on Colab or Kaggle:
  !pip install -q "maya3[server] @ git+https://github.com/MayaResearch/maya2-native" \
      --extra-index-url https://download.pytorch.org/whl/cu128 soundfile
  !python maya2_resumable.py --batch data/maya2_sample_batch.json
"""

import argparse
import hashlib
import json
import os
import subprocess
import sys
import zipfile
from pathlib import Path

MODEL_ID = "maya-research/maya2-native"
DEFAULT_FILTER = "loudnorm=I=-11:TP=-1.0:LRA=6,volume=1.35,alimiter=limit=0.95"
VOICE_FILTERS = {
    "Abhay": "asetrate=24000*0.92,aresample=24000,atempo=1.07,bass=g=4:f=140,loudnorm=I=-11:TP=-1.0:LRA=6",
}


def detect_output_dir(explicit_dir: str | None) -> tuple[str, Path]:
    """Auto-detect Colab (Google Drive), Kaggle, or local Linux output directory."""
    if explicit_dir:
        return "custom", Path(explicit_dir).resolve()

    if "COLAB_GPU" in os.environ or Path("/content").exists():
        drive_root = Path("/content/drive")
        if not (drive_root / "MyDrive").exists():
            try:
                from google.colab import drive  # type: ignore
                print("Mounting Google Drive for persistent clip storage...", flush=True)
                drive.mount(str(drive_root))
            except Exception as exc:
                print(f"WARNING: Could not mount Google Drive ({exc}); falling back to /content/teacher_app_maya2", flush=True)
                return "colab-local", Path("/content/teacher_app_maya2")
        return "colab-drive", drive_root / "MyDrive" / "teacher_app_maya2"

    if "KAGGLE_KERNEL_RUN_TYPE" in os.environ or Path("/kaggle/working").exists():
        return "kaggle", Path("/kaggle/working/teacher_app_maya2")

    return "local", Path.cwd() / "maya2_out"


def clip_hash(text: str, voice: str, lang: str, filt: str) -> str:
    payload = f"{MODEL_ID}|{voice}|{lang}|{filt}|{text.strip()}".encode("utf-8")
    return hashlib.sha256(payload).hexdigest()[:16]


def atomic_write_json(path: Path, data: dict) -> None:
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)


def main() -> None:
    parser = argparse.ArgumentParser(description="Resumable Maya 2 Native batch generator (Colab + Kaggle)")
    parser.add_argument("--batch", required=True, help="Path to JSON list of {id, teacher, voice, lang, text}")
    parser.add_argument("--out-dir", default=None, help="Optional override output directory")
    parser.add_argument("--no-zip", action="store_true", help="Skip creating maya2_batch.zip at the end")
    args = parser.parse_args()

    batch_path = Path(args.batch)
    if not batch_path.exists():
        print(f"ERROR: Batch file not found: {batch_path}", file=sys.stderr)
        sys.exit(1)

    jobs = json.loads(batch_path.read_text(encoding="utf-8"))
    env_name, out_dir = detect_output_dir(args.out_dir)
    wav_dir = out_dir / "wav"
    mp3_dir = out_dir / "mp3"
    opus_dir = out_dir / "opus"
    manifest_path = out_dir / "manifest.json"
    report_path = out_dir / "run_report.json"

    for d in (wav_dir, mp3_dir, opus_dir):
        d.mkdir(parents=True, exist_ok=True)

    manifest: dict = {}
    if manifest_path.exists():
        try:
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        except Exception:
            manifest = {}

    print(f"Environment : {env_name}")
    print(f"Output Dir  : {out_dir}")
    print(f"Total Jobs  : {len(jobs)}", flush=True)

    # Phase 1: Diff against existing manifest hashes (skip unchanged clips!)
    pending = []
    skipped = []
    for job in jobs:
        cid = job["id"]
        voice = job["voice"]
        lang = job["lang"]
        text = job["text"].strip()
        filt = VOICE_FILTERS.get(voice, DEFAULT_FILTER)
        h = clip_hash(text, voice, lang, filt)
        mp3_path = mp3_dir / f"{cid}.mp3"
        opus_path = opus_dir / f"{cid}.opus"
        prev = manifest.get(cid)
        if (
            prev
            and prev.get("hash") == h
            and mp3_path.exists()
            and mp3_path.stat().st_size > 1500
            and opus_path.exists()
            and opus_path.stat().st_size > 800
        ):
            skipped.append(cid)
        else:
            pending.append((job, filt, h))

    created = []
    failed = []

    if not pending:
        print("All clips are already up-to-date (0 new/changed). Skipping model load!", flush=True)
    else:
        # Strict Maya 2 Native import — ZERO fallback allowed!
        try:
            from maya3 import Maya3TTS
            import soundfile as sf
        except ImportError as exc:
            print(
                f"ERROR: maya3 (maya-research/maya2-native) is not installed ({exc}).\n"
                "Refusing any fallback engine! Install with:\n"
                '  pip install "maya3[server] @ git+https://github.com/MayaResearch/maya2-native" '
                "--extra-index-url https://download.pytorch.org/whl/cu128 soundfile",
                file=sys.stderr,
            )
            sys.exit(2)

        print(f"Loading {MODEL_ID} ONCE for {len(pending)} new/changed clips (skipped {len(skipped)})...", flush=True)
        tts = Maya3TTS.from_pretrained(MODEL_ID, max_seats=1)

        try:
            for idx, (job, filt, h) in enumerate(pending, 1):
                cid = job["id"]
                tid = job.get("teacher", "unknown")
                voice = job["voice"]
                lang = job["lang"]
                text = job["text"].strip()
                wav_path = wav_dir / f"{cid}.wav"
                mp3_path = mp3_dir / f"{cid}.mp3"
                opus_path = opus_dir / f"{cid}.opus"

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
                    wav_path.unlink(missing_ok=True)

                    # Save manifest atomically AFTER EVERY CLIP so disconnects lose zero work!
                    manifest[cid] = {
                        "file": f"/audio/{cid}.mp3",
                        "opus": f"/audio/opus/{cid}.opus",
                        "text": text,
                        "voice": voice,
                        "lang": lang,
                        "model": MODEL_ID,
                        "teacher": tid,
                        "slot": job.get("slot"),
                        "duration": dur,
                        "hash": h,
                    }
                    atomic_write_json(manifest_path, manifest)
                    created.append(cid)
                    print(f"[{idx}/{len(pending)}] CREATED {cid} ({voice}, {lang}, {dur:.2f}s) -> saved", flush=True)
                except Exception as exc:
                    failed.append({"id": cid, "error": str(exc)})
                    print(f"[{idx}/{len(pending)}] FAILED  {cid}: {exc}", file=sys.stderr, flush=True)
        finally:
            tts.close()

    report = {
        "environment": env_name,
        "output_dir": str(out_dir),
        "model": MODEL_ID,
        "total": len(jobs),
        "created_count": len(created),
        "skipped_count": len(skipped),
        "failed_count": len(failed),
        "created": created,
        "skipped": skipped,
        "failed": failed,
    }
    atomic_write_json(report_path, report)

    if not args.no_zip and (mp3_dir.exists() or opus_dir.exists()):
        zip_path = out_dir / "maya2_batch.zip"
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
            for folder in (mp3_dir, opus_dir):
                for f in sorted(folder.iterdir()):
                    zf.write(f, arcname=f"{folder.name}/{f.name}")
            if manifest_path.exists():
                zf.write(manifest_path, arcname="manifest.json")
            zf.write(report_path, arcname="run_report.json")
        print(f"ZIP saved   : {zip_path}", flush=True)

    print("\n================ MAYA 2 NATIVE RUN REPORT ================")
    print(f"बनी (Created) : {len(created)}")
    if created:
        print("  ", ", ".join(created))
    print(f"छोड़ी (Skipped): {len(skipped)}")
    if skipped:
        print("  ", ", ".join(skipped))
    print(f"Fail          : {len(failed)}")
    for item in failed:
        print(f"  - {item['id']}: {item['error']}")
    print("==========================================================", flush=True)


if __name__ == "__main__":
    main()
