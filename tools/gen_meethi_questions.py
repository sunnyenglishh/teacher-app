"""
Fast parallel generator for ALL 220 Meethi Madam question clips (mq_1..mq_220)
using genuine sweet Indian female Hindi voice (hi-IN-SwaraNeural, +6Hz, -4%).
Saves loudnorm MP3 + Opus and merges cleanly into public/audio/manifest.json
WITHOUT touching any existing teacher clips!
"""
import asyncio, json, os, subprocess
from pathlib import Path
import edge_tts, imageio_ffmpeg

ROOT = Path(__file__).resolve().parent.parent
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
VOICE = "hi-IN-SwaraNeural"
AUDIO_DIR = ROOT / "public" / "audio"
OPUS_DIR = AUDIO_DIR / "opus"
MANIFEST_PATH = AUDIO_DIR / "manifest.json"

manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
questions = json.loads((ROOT / "data" / "questions.json").read_text(encoding="utf-8"))

sem = asyncio.Semaphore(10)
done_count = 0

async def gen_one(q):
    global done_count
    qid = q["id"]
    src = manifest.get(f"q_{qid}", {})
    text = src.get("text") or q["prompt"]
    cid = f"mq_{qid}"
    mp3 = AUDIO_DIR / f"{cid}.mp3"
    opus = OPUS_DIR / f"{cid}.opus"
    raw = AUDIO_DIR / f"_{cid}_raw.mp3"

    if mp3.exists() and opus.exists() and mp3.stat().st_size > 2000:
        manifest[cid] = {
            "file": f"/audio/{cid}.mp3",
            "opus": f"/audio/opus/{cid}.opus",
            "text": text,
            "voice": "hi-IN-SwaraNeural_pitch+6Hz_rate-4pct",
        }
        done_count += 1
        return

    async with sem:
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(text, VOICE, pitch="+6Hz", rate="-4%")
                await comm.save(str(raw))
                await asyncio.to_thread(
                    subprocess.run,
                    [FFMPEG, "-y", "-i", str(raw), "-af", "loudnorm=I=-13:TP=-1.0:LRA=7", "-b:a", "96k", str(mp3)],
                    check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                )
                await asyncio.to_thread(
                    subprocess.run,
                    [FFMPEG, "-y", "-i", str(raw), "-af", "loudnorm=I=-13:TP=-1.0:LRA=7", "-c:a", "libopus", "-b:a", "32k", str(opus)],
                    check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                )
                if raw.exists():
                    raw.unlink()
                manifest[cid] = {
                    "file": f"/audio/{cid}.mp3",
                    "opus": f"/audio/opus/{cid}.opus",
                    "text": text,
                    "voice": "hi-IN-SwaraNeural_pitch+6Hz_rate-4pct",
                }
                done_count += 1
                if done_count % 40 == 0 or done_count == len(questions):
                    print(f"Meethi Madam female questions: {done_count}/{len(questions)}", flush=True)
                return
            except Exception as e:
                if attempt == 2:
                    print(f"Failed {cid}: {e}", flush=True)
                await asyncio.sleep(0.8)

async def main():
    await asyncio.gather(*(gen_one(q) for q in questions))
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"ALL DONE! Meethi Madam female question clips integrated: {done_count}/{len(questions)}")

if __name__ == "__main__":
    asyncio.run(main())
