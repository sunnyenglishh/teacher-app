"""
Extracts all unique option texts from data/questions.json, strips emojis,
adds deduplicated opt_<hash> entries to data/dialogues.json, and writes
data/option_audio_map.json mapping exact option string -> dialogue clip ID.
"""

import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
QUESTIONS_PATH = ROOT / "data" / "questions.json"
DIALOGUES_PATH = ROOT / "data" / "dialogues.json"
MAP_PATH = ROOT / "data" / "option_audio_map.json"

# Clean English letters / words so Hindi Piper reads them clearly
PRONOUNCE_OVERRIDES = {
    "1": "एक",
    "2": "दो",
    "3": "तीन",
    "4": "चार",
    "5": "पाँच",
    "6": "छह",
    "7": "सात",
    "8": "आठ",
    "9": "नौ",
    "10": "दस",
    "D": "डी",
    "F": "एफ़",
    "Z": "ज़ेड",
    "M": "एम",
    "K": "के",
    "H": "एच",
    "P": "पी",
    "T": "टी",
    "L": "एल",
    "N": "एन",
    "Q": "क्यू",
    "R": "आर",
    "W": "डब्ल्यू",
    "V": "वी",
    "U": "यू",
    "Apple": "एप्पल",
    "Ball": "बॉल",
    "Cat": "कैट",
    "Dog": "डॉग",
    "Fish": "फ़िश",
    "Sun": "सन",
    "Egg": "एग",
    "Hat": "हैट",
    "Car": "कार",
    "Star": "स्टार",
    "Elephant": "एलीफ़ेंट",
    "Lion": "लायन",
    "Duck": "डक",
    "Goat": "गोट",
    "Bird": "बर्ड",
    "Cup": "कप",
    "Grapes": "ग्रेप्स",
    "Mango": "मैंगो",
    "Tree": "ट्री",
    "House": "हाउस",
    "Book": "बुक",
    "Pen": "पेन",
    "Bear": "बेयर",
    "Frog": "फ़्रॉग",
    "Orange": "ऑरेंज",
    "Banana": "बनाना",
    "Moon": "मून",
    "Cloud": "क्लाउड",
    "Rain": "रेन",
}


def strip_emoji(s: str) -> str:
    # Keep Devanagari, ASCII letters/digits, spaces
    cleaned = re.sub(r"[^\u0900-\u097FA-Za-z0-9\s]", "", s).strip()
    return cleaned


def main():
    questions = json.loads(QUESTIONS_PATH.read_text(encoding="utf-8"))
    dialogues = json.loads(DIALOGUES_PATH.read_text(encoding="utf-8"))
    existing_ids = {d["id"] for d in dialogues}

    opt_map = {}
    added = 0

    for q in questions:
        for opt in q["options"]:
            if opt in opt_map:
                continue
            plain = strip_emoji(opt)
            # Reuse existing count_1..count_10 for numbers 1..10!
            if plain.isdigit() and 1 <= int(plain) <= 10:
                opt_map[opt] = f"count_{int(plain)}"
                continue

            spoken = PRONOUNCE_OVERRIDES.get(plain, plain)
            clip_id = "opt_" + hashlib.sha256(spoken.encode("utf-8")).hexdigest()[:8]
            opt_map[opt] = clip_id

            if clip_id not in existing_ids:
                dialogues.append({"id": clip_id, "mood": "normal", "text": spoken})
                existing_ids.add(clip_id)
                added += 1

    DIALOGUES_PATH.write_text(
        json.dumps(dialogues, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    MAP_PATH.write_text(
        json.dumps(opt_map, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"Synced {len(opt_map)} option texts ({added} new dialogue clips added).")


if __name__ == "__main__":
    main()
