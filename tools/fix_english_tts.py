"""
Rewrites all awkward/broken English TTS clips (e.g. 'A for ... ?', 'Which vowel comes after , , ?',
'Kamal / Lotus', terse fragments) into 100% natural, warm, grammatically clean spoken English,
regenerates ONLY those updated clips (MP3 + Opus), and updates public/audio/manifest.json.
"""
import asyncio, json, re, subprocess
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
opt_map_en = json.loads((ROOT / "data" / "option_audio_map_en.json").read_text(encoding="utf-8"))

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

def naturalize_english_text(text: str) -> str:
    s = text.strip()
    # Replace "What word starts with 'क' (Ka)?" -> "Tell me, which Hindi word starts with the letter Ka?"
    m = re.match(r"^What word starts with '[^']+'\s*\(([^)]+)\)\?$", s)
    if m:
        return f"Tell me, which Hindi word starts with the letter {m.group(1)}?"

    # Replace "X for ... ?" -> "Tell me, X is for what?"
    m = re.match(r"^([A-Z])\s+for\s+\.\.\.\s*\?$", s)
    if m:
        return f"Tell me, {m.group(1)} is for what?"

    # Replace "A, B, C, D, ... ?" -> "What letter comes next after A, B, C, D?"
    m = re.match(r"^([A-Z](?:,\s*[A-Z])+),\s*\.\.\.\s*\?$", s)
    if m:
        return f"What letter comes next after {m.group(1)}?"

    # Naturalize terse English questions
    TERSE_FIXES = {
        "Opposite of Big?": "What is the opposite of Big?",
        "Opposite of Hot?": "What is the opposite of Hot?",
        "Opposite of Day?": "What is the opposite of Day?",
        "Opposite of Happy?": "What is the opposite of Happy?",
        "Opposite of Up?": "What is the opposite of Up?",
        "Color of Banana?": "What is the color of a banana?",
        "Color of Milk?": "What is the color of milk?",
        "Color of Grass?": "What is the color of grass?",
        "Baby of Cat?": "What is a baby cat called?",
        "Baby of Dog?": "What is a baby dog called?",
        "Baby of Cow?": "What is a baby cow called?",
        "Days in a week?": "How many days are there in a week?",
        "Months in a year?": "How many months are there in a year?",
        "How many eyes?": "How many eyes do we have?",
        "How many legs on a cow?": "How many legs does a cow have?",
    }
    if s in TERSE_FIXES:
        return TERSE_FIXES[s]

    # Remove parenthetical Devanagari like "(दिन)" or "(कमल)"
    s = re.sub(r"\([^)]*[\u0900-\u097F][^)]*\)", "", s)
    # Transliterate standalone Devanagari letters cleanly instead of deleting them!
    for hi_ch in sorted(HINDI_LETTER_SPOKEN.keys(), key=len, reverse=True):
        s = s.replace(hi_ch, HINDI_LETTER_SPOKEN[hi_ch])
    # Replace "WordA / WordB" cleanly without saying "slash"
    s = re.sub(r"\s*/\s*", ", ", s)
    # Remove emojis & non-ASCII
    s = re.sub(r"[^\x00-\x7F]+", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    s = s.replace(" ?", "?").replace(" !", "!").replace(" ,", ",")
    return s

def naturalize_option_spoken(opt_en: str) -> str:
    s = opt_en.strip()
    # "ई (Ee)" -> "Ee"
    m = re.match(r"^[\u0900-\u097F]+\s*\(([^)]+)\)$", s)
    if m:
        return m.group(1).strip()
    # "Kamal / Lotus 🌸" -> "Kamal, Lotus"
    s = re.sub(r"\([^)]*[\u0900-\u097F][^)]*\)", "", s)
    for hi_ch in sorted(HINDI_LETTER_SPOKEN.keys(), key=len, reverse=True):
        s = s.replace(hi_ch, HINDI_LETTER_SPOKEN[hi_ch])
    s = re.sub(r"\s*/\s*", ", ", s)
    s = re.sub(r"[^\x00-\x7F]+", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s

jobs = []

for q in qs + hqs:
    qid = q["id"]
    if q["category"] == "math" and isinstance(q.get("a"), int) and isinstance(q.get("b"), int):
        new_q_text = f"Tell me, what is {q['a']} plus {q['b']}?"
    else:
        new_q_text = naturalize_english_text(q.get("promptEn") or q["prompt"])

    ans_idx = q["options"].index(q["answer"]) if q["answer"] in q["options"] else 0
    ans_en_raw = (q.get("optionsEn") or q["options"])[ans_idx]
    ans_en = naturalize_option_spoken(ans_en_raw)
    new_exp_text = f"The right answer is {ans_en}!"

    for cid, txt, voice, pitch, rate in [
        (f"en_q_{qid}", new_q_text, "en-IN-PrabhatNeural", "+4Hz", "+0%"),
        (f"en_mq_{qid}", new_q_text, "en-IN-NeerjaNeural", "+6Hz", "-4%"),
        (f"en_exp_{qid}", new_exp_text, "en-IN-PrabhatNeural", "+4Hz", "+0%"),
        (f"en_mexp_{qid}", new_exp_text, "en-IN-NeerjaNeural", "+6Hz", "-4%"),
    ]:
        old = manifest.get(cid, {}).get("text", "")
        if old != txt:
            jobs.append((cid, txt, voice, pitch, rate))

# Also fix any awkward English options (like "Kamal / Lotus" -> "Kamal, Lotus")
seen_opt_ids = set()
for opt_en, cid in opt_map_en.items():
    if cid in seen_opt_ids:
        continue
    seen_opt_ids.add(cid)
    txt = naturalize_option_spoken(opt_en)
    old = manifest.get(cid, {}).get("text", "")
    if old != txt:
        jobs.append((cid, txt, "en-IN-NeerjaNeural", "+4Hz", "-2%"))

print(f"Found {len(jobs)} English clips to upgrade to natural spoken English...", flush=True)

sem = asyncio.Semaphore(16)
done = 0

async def run_one(cid, text, voice, pitch, rate):
    global done
    mp3, opus, raw = AUDIO / f"{cid}.mp3", OPUS / f"{cid}.opus", AUDIO / f"_{cid}_raw.mp3"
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
                manifest[cid] = {
                    "file": f"/audio/{cid}.mp3",
                    "opus": f"/audio/opus/{cid}.opus",
                    "text": text,
                    "voice": f"{voice}_{pitch}_{rate}",
                }
                done += 1
                if done % 60 == 0 or done == len(jobs):
                    print(f"Upgraded natural English clips: {done}/{len(jobs)}", flush=True)
                return
            except Exception as e:
                if att == 2:
                    print(f"Failed {cid}: {e}", flush=True)
                await asyncio.sleep(0.5)

async def main():
    await asyncio.gather(*(run_one(*j) for j in jobs))
    MP.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"ALL DONE! Upgraded {done}/{len(jobs)} English clips to natural spoken English!")

if __name__ == "__main__":
    asyncio.run(main())
