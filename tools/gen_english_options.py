"""
Generate crisp Indian-English spoken option clips (en_opt_*) for every unique
English option across questions.json + hard_questions.json, save mapping to
data/option_audio_map_en.json, and merge into public/audio/manifest.json.
"""
import asyncio, hashlib, json, re, subprocess
from pathlib import Path
import edge_tts, imageio_ffmpeg

ROOT = Path(__file__).resolve().parent.parent
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
AUDIO = ROOT / "public" / "audio"
OPUS = AUDIO / "opus"
MP = AUDIO / "manifest.json"
OUT_MAP = ROOT / "data" / "option_audio_map_en.json"

manifest = json.loads(MP.read_text(encoding="utf-8"))
qs = json.loads((ROOT / "data" / "questions.json").read_text(encoding="utf-8"))
hqs = json.loads((ROOT / "data" / "hard_questions.json").read_text(encoding="utf-8"))

def clean_en(s: str) -> str:
    s = re.sub(r"\([^)]*[\u0900-\u097F][^)]*\)", "", s)
    s = re.sub(r"[\u0900-\u097F]+", "", s)
    s = re.sub(r"[^\x00-\x7F]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()

# Collect all unique raw English option strings -> spoken text -> clip ID
opt_map = {}
jobs = []
seen_ids = set()

for q in qs + hqs:
    for opt_en in (q.get("optionsEn") or q["options"]):
        if opt_en in opt_map:
            continue
        spoken = clean_en(opt_en) or opt_en
        h = hashlib.md5(spoken.lower().encode("utf-8")).hexdigest()[:10]
        cid = f"en_opt_{h}"
        opt_map[opt_en] = cid
        if cid not in seen_ids:
            seen_ids.add(cid)
            jobs.append((cid, spoken))

sem = asyncio.Semaphore(16)
done = 0

async def gen_one(cid, text):
    global done
    mp3, opus, raw = AUDIO / f"{cid}.mp3", OPUS / f"{cid}.opus", AUDIO / f"_{cid}_raw.mp3"
    if mp3.exists() and opus.exists() and mp3.stat().st_size > 1000:
        manifest[cid] = {"file": f"/audio/{cid}.mp3", "opus": f"/audio/opus/{cid}.opus", "text": text, "voice": "en-IN-NeerjaNeural"}
        done += 1
        return
    async with sem:
        for att in range(3):
            try:
                await edge_tts.Communicate(text, "en-IN-NeerjaNeural", pitch="+4Hz", rate="-2%").save(str(raw))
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
                manifest[cid] = {"file": f"/audio/{cid}.mp3", "opus": f"/audio/opus/{cid}.opus", "text": text, "voice": "en-IN-NeerjaNeural"}
                done += 1
                if done % 50 == 0 or done == len(jobs):
                    print(f"English options: {done}/{len(jobs)}", flush=True)
                return
            except Exception as e:
                if att == 2:
                    print(f"Failed {cid} ({text}): {e}", flush=True)
                await asyncio.sleep(0.5)

async def main():
    print(f"Generating {len(jobs)} unique English option clips...", flush=True)
    await asyncio.gather(*(gen_one(cid, text) for cid, text in jobs))
    OUT_MAP.write_text(json.dumps(opt_map, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    MP.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"ALL DONE! English options: {done}/{len(jobs)} | Map entries: {len(opt_map)} | Manifest total: {len(manifest)}")

if __name__ == "__main__":
    asyncio.run(main())
