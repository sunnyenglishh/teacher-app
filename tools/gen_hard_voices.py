import asyncio, json, re, subprocess
from pathlib import Path
import edge_tts, imageio_ffmpeg

ROOT = Path(__file__).resolve().parent.parent
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
AUDIO = ROOT / "public" / "audio"
OPUS = AUDIO / "opus"
MP = AUDIO / "manifest.json"

manifest = json.loads(MP.read_text(encoding="utf-8"))
hard_qs = json.loads((ROOT / "data" / "hard_questions.json").read_text(encoding="utf-8"))

def clean_en(s: str) -> str:
    s = re.sub(r"\([^)]*[\u0900-\u097F][^)]*\)", "", s)
    s = re.sub(r"[\u0900-\u097F]+", "", s)
    return re.sub(r"\s+", " ", s).strip()

jobs = []
for q in hard_qs:
    qid = q["id"]
    hi_q = q["prompt"]
    en_q = clean_en(q["promptEn"])
    ans_hi = q["answer"]
    idx = q["options"].index(ans_hi)
    ans_en = clean_en(q["optionsEn"][idx])
    hi_exp = f"सही जवाब है {ans_hi}!"
    en_exp = f"The right answer is {ans_en}!"

    jobs.append((f"q_{qid}", hi_q, "hi-IN-MadhurNeural", "+4Hz", "+0%"))
    jobs.append((f"mq_{qid}", hi_q, "hi-IN-SwaraNeural", "+6Hz", "-4%"))
    jobs.append((f"exp_{qid}", hi_exp, "hi-IN-MadhurNeural", "+4Hz", "+0%"))
    jobs.append((f"en_q_{qid}", en_q, "en-IN-PrabhatNeural", "+4Hz", "+0%"))
    jobs.append((f"en_mq_{qid}", en_q, "en-IN-NeerjaNeural", "+6Hz", "-4%"))
    jobs.append((f"en_exp_{qid}", en_exp, "en-IN-PrabhatNeural", "+4Hz", "+0%"))
    jobs.append((f"en_mexp_{qid}", en_exp, "en-IN-NeerjaNeural", "+6Hz", "-4%"))

sem = asyncio.Semaphore(14)
done = 0

async def one(cid, text, v, p, r):
    global done
    mp3, opus, raw = AUDIO / f"{cid}.mp3", OPUS / f"{cid}.opus", AUDIO / f"_{cid}_raw.mp3"
    if mp3.exists() and opus.exists() and mp3.stat().st_size > 1200:
        manifest[cid] = {"file": f"/audio/{cid}.mp3", "opus": f"/audio/opus/{cid}.opus", "text": text, "voice": v}
        done += 1
        return
    async with sem:
        for att in range(3):
            try:
                await edge_tts.Communicate(text, v, pitch=p, rate=r).save(str(raw))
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
                raw.unlink(missing_ok=True)
                manifest[cid] = {"file": f"/audio/{cid}.mp3", "opus": f"/audio/opus/{cid}.opus", "text": text, "voice": v}
                done += 1
                if done % 60 == 0 or done == len(jobs):
                    print(f"Hard 8-10yr voices: {done}/{len(jobs)}", flush=True)
                return
            except Exception as e:
                if att == 2:
                    print(f"Failed {cid}: {e}", flush=True)
                await asyncio.sleep(0.6)

async def main():
    await asyncio.gather(*(one(*j) for j in jobs))
    MP.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"ALL DONE! Hard 8-10yr voices: {done}/{len(jobs)} | Total manifest: {len(manifest)}")

if __name__ == "__main__":
    asyncio.run(main())
