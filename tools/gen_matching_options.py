"""
Fixes voice-switching between question and options!
Generates:
1. Male Indian-English option clips (en_opt_m_*) using en-IN-PrabhatNeural (+4Hz, +0%)
   -> Used by Scientist Uncle, Aryabhata Ji, and Danda Sir in English mode!
2. Female Indian-Hindi option clips (hi_opt_f_*) using hi-IN-SwaraNeural (+6Hz, -4%)
   -> Used by Meethi Madam in Hindi mode!

Saves maps to:
- data/option_audio_map_en_male.json
- data/option_audio_map_hi_female.json
And merges cleanly into public/audio/manifest.json.
"""
import asyncio, hashlib, json, re, subprocess
from pathlib import Path
import edge_tts, imageio_ffmpeg

ROOT = Path(__file__).resolve().parent.parent
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
AUDIO = ROOT / "public" / "audio"
OPUS = AUDIO / "opus"
MP = AUDIO / "manifest.json"

manifest = json.loads(MP.read_text(encoding="utf-8"))
qs = json.loads((ROOT / "data" / "questions.json").read_text(encoding="utf-8"))
hqs = json.loads((ROOT / "data" / "hard_questions.json").read_text(encoding="utf-8"))

HINDI_LETTER_SPOKEN = {
    "अं": "Ang", "अ": "Aa", "आ": "Aaa", "इ": "Ee", "ई": "Eee",
    "उ": "Oo", "ऊ": "Ooo", "ए": "Ay", "ऐ": "Ai", "ओ": "Oh", "औ": "Au",
    "क": "Ka", "ख": "Kha", "ग": "Ga", "घ": "Gha",
    "च": "Cha", "छ": "Chha", "ज": "Ja", "झ": "Jha",
    "ट": "Ta", "ठ": "Tha", "ड": "Da", "ढ": "Dha",
    "त": "Ta", "थ": "Tha", "द": "Da", "ध": "Dha", "न": "Na",
    "प": "Pa", "फ": "Pha", "ब": "Ba", "भ": "Bha", "म": "Ma",
    "य": "Ya", "र": "Ra", "ल": "La", "व": "Va", "स": "Sa", "ह": "Ha",
}

def clean_en_opt(opt_en: str) -> str:
    s = opt_en.strip()
    m = re.match(r"^[\u0900-\u097F]+\s*\(([^)]+)\)$", s)
    if m:
        return m.group(1).strip()
    s = re.sub(r"\([^)]*[\u0900-\u097F][^)]*\)", "", s)
    for hi_ch in sorted(HINDI_LETTER_SPOKEN.keys(), key=len, reverse=True):
        s = s.replace(hi_ch, HINDI_LETTER_SPOKEN[hi_ch])
    s = re.sub(r"\s*/\s*", ", ", s)
    s = re.sub(r"[^\x00-\x7F]+", " ", s)
    return re.sub(r"\s+", " ", s).strip() or opt_en

def clean_hi_opt(opt_hi: str) -> str:
    # Remove emojis so Hindi TTS reads cleanly
    s = re.sub(r"[^\u0900-\u097FA-Za-z0-9\s,.-]+", " ", opt_hi)
    return re.sub(r"\s+", " ", s).strip() or opt_hi

en_male_map = {}
hi_female_map = {}
jobs = []
seen = set()

for q in qs + hqs:
    for opt_en in (q.get("optionsEn") or q["options"]):
        if opt_en not in en_male_map:
            spoken = clean_en_opt(opt_en)
            h = hashlib.md5(spoken.lower().encode("utf-8")).hexdigest()[:10]
            cid = f"en_opt_m_{h}"
            en_male_map[opt_en] = cid
            if cid not in seen:
                seen.add(cid)
                jobs.append((cid, spoken, "en-IN-PrabhatNeural", "+4Hz", "+0%"))
    for opt_hi in q["options"]:
        if opt_hi not in hi_female_map:
            spoken = clean_hi_opt(opt_hi)
            h = hashlib.md5(spoken.lower().encode("utf-8")).hexdigest()[:10]
            cid = f"hi_opt_f_{h}"
            hi_female_map[opt_hi] = cid
            if cid not in seen:
                seen.add(cid)
                jobs.append((cid, spoken, "hi-IN-SwaraNeural", "+6Hz", "-4%"))

print(f"Generating {len(jobs)} gender-matched option clips (EN male + HI female)...", flush=True)
sem = asyncio.Semaphore(16)
done = 0

async def gen_one(cid, text, voice, pitch, rate):
    global done
    mp3, opus, raw = AUDIO / f"{cid}.mp3", OPUS / f"{cid}.opus", AUDIO / f"_{cid}_raw.mp3"
    if mp3.exists() and opus.exists() and mp3.stat().st_size > 1000:
        manifest[cid] = {"file": f"/audio/{cid}.mp3", "opus": f"/audio/opus/{cid}.opus", "text": text, "voice": voice}
        done += 1
        return
    async with sem:
        for att in range(3):
            try:
                await edge_tts.Communicate(text, voice, pitch=pitch, rate=rate).save(str(raw))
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
                manifest[cid] = {"file": f"/audio/{cid}.mp3", "opus": f"/audio/opus/{cid}.opus", "text": text, "voice": voice}
                done += 1
                if done % 100 == 0 or done == len(jobs):
                    print(f"Gender-matched options: {done}/{len(jobs)}", flush=True)
                return
            except Exception as e:
                if att == 2:
                    print(f"Failed {cid}: {e}", flush=True)
                await asyncio.sleep(0.5)

async def main():
    await asyncio.gather(*(gen_one(*j) for j in jobs))
    (ROOT / "data" / "option_audio_map_en_male.json").write_text(
        json.dumps(en_male_map, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    (ROOT / "data" / "option_audio_map_hi_female.json").write_text(
        json.dumps(hi_female_map, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    MP.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"ALL DONE! Generated {done}/{len(jobs)} gender-matched option clips! Manifest total: {len(manifest)}")

if __name__ == "__main__":
    asyncio.run(main())
