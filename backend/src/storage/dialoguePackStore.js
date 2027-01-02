import fs from "node:fs";
import path from "node:path";
import { ENV } from "../config/env.js";

const VALID_LANGS = new Set(["hi", "en"]);
const TEACHER_SLUG_RE = /^[a-z0-9_-]{2,40}$/;
const VERSION_SLUG_RE = /^[a-zA-Z0-9._-]{1,32}$/;

function sanitizeStringArray(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean)
    .slice(0, 100);
}

export function normalizeDialogueLines(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  // Support both `{ welcome: [...] }` and `{ lines: { welcome: [...] } }`
  const src = raw.lines && typeof raw.lines === "object" && !Array.isArray(raw.lines) ? raw.lines : raw;
  const rawTouch = src.touch && typeof src.touch === "object" && !Array.isArray(src.touch) ? src.touch : {};

  const lines = {
    welcome: sanitizeStringArray(src.welcome),
    praise: sanitizeStringArray(src.praise),
    wrong: sanitizeStringArray(src.wrong),
    farewell: sanitizeStringArray(src.farewell),
    touch: {
      head: sanitizeStringArray(rawTouch.head),
      nose: sanitizeStringArray(rawTouch.nose),
      stomach: sanitizeStringArray(rawTouch.stomach),
    },
  };

  const totalCount =
    lines.welcome.length +
    lines.praise.length +
    lines.wrong.length +
    lines.farewell.length +
    lines.touch.head.length +
    lines.touch.nose.length +
    lines.touch.stomach.length;

  if (totalCount === 0) return null;
  return lines;
}

function makePackId(teacher, lang, version) {
  return `${teacher}__${lang}__${version}`;
}

function buildDefaultPacks() {
  const now = new Date().toISOString();
  const defs = [
    {
      teacher: "sheru",
      lang: "hi",
      version: "v1",
      active: true,
      notes: "Default v1 Sheru Hindi dialogue pack",
      lines: {
        welcome: [
          "रॉर! नमस्ते दोस्त! मैं शेरू हूँ, चलो मज़ेदार खेल खेलें!",
          "अरे वाह! तुम आ गए! शेरू तुम्हारा इंतज़ार कर रहा था!"
        ],
        praise: [
          "शाबाश शेर के बच्चे! बिल्कुल सही जवाब!",
          "वाह! कमाल कर दिया तुमने, एकदम सुपरस्टार!"
        ],
        wrong: [
          "अरे कोई बात नहीं दोस्त, एक बार फिर से कोशिश करो!",
          "हिम्मत मत हारो! शेरू तुम्हारे साथ है, दोबारा सोचो!"
        ],
        farewell: [
          "बहुत मज़ा आया दोस्त! कल फिर मिलेंगे, बाय-बाय!",
          "शाबाश आज के खेल के लिए! जल्दी वापस आना, रॉर!"
        ],
        touch: {
          head: [
            "हेहे! मेरे सिर पर हाथ फेरा, बड़ा अच्छा लगा!",
            "शाबाश! शेरू के बाल बहुत नरम हैं ना?"
          ],
          nose: [
            "बूप! मेरी नाक मत दबाओ, छींक आ जाएगी! आच्छी!",
            "हाहा! नाक पर गुदगुदी हो रही है!"
          ],
          stomach: [
            "हाहाहा! पेट में गुदगुदी मत करो, मुझे हँसी आ रही है!",
            "गुर्रर! लगता है शेरू को लड्डू खाने की भूख लगी है!"
          ]
        }
      }
    },
    {
      teacher: "sheru",
      lang: "en",
      version: "v1",
      active: true,
      notes: "Default v1 Sheru English dialogue pack",
      lines: {
        welcome: [
          "Roar! Hello friend! I am Sheru, let's play and learn together!",
          "Yay! You are here! Sheru was waiting for you!"
        ],
        praise: [
          "Roar-some job! That is the exact right answer!",
          "Woohoo! You are a true superstar!"
        ],
        wrong: [
          "No worries, friend! Let's try one more time!",
          "Almost there! Sheru believes in you, give it another try!"
        ],
        farewell: [
          "That was so much fun! See you again soon, bye-bye!",
          "Great learning today! Come back to play with Sheru!"
        ],
        touch: {
          head: [
            "Hehe! Thanks for the head pat, that feels nice!",
            "Ooh, my mane is super fluffy, isn't it?"
          ],
          nose: [
            "Boop! Careful with my nose, I might sneeze! Achoo!",
            "Haha! That tickles my nose!"
          ],
          stomach: [
            "Hahaha! Stop tickling my tummy!",
            "Grrr! My tummy says it's snack time!"
          ]
        }
      }
    },
    {
      teacher: "meethi_madam",
      lang: "hi",
      version: "v1",
      active: true,
      notes: "Default v1 Meethi Madam Hindi dialogue pack",
      lines: {
        welcome: [
          "अरे वाह, मेरे लड्डू! आज हम बहुत प्यार से नया सीखेंगे!",
          "नमस्ते बेटा! मीठी मैडम की क्लास में तुम्हारा स्वागत है!"
        ],
        praise: [
          "अरे वाह, मेरे लड्डू! बिल्कुल सही जवाब दिया!",
          "शाबाश बेटा! तुम्हें मिलता है एक चमकता हुआ सितारा!"
        ],
        wrong: [
          "कोई बात नहीं बेटा, प्यार से दोबारा सोचो, तुम कर सकते हो!",
          "थोड़ा सा और ध्यान दो, सही जवाब बिल्कुल पास है!"
        ],
        farewell: [
          "बहुत अच्छा पढ़ा आज तुमने! कल फिर मिलेंगे बेटा!",
          "बाय-बाय मेरे लड्डू! खुश रहो और मुस्कुराते रहो!"
        ],
        touch: {
          head: ["अरे वाह, कितने प्यारे बच्चे हो तुम!"],
          nose: ["हाहा! नाक पर चुटकी? बड़े शरारती हो!"],
          stomach: ["हेहे! गुदगुदी मत करो, चलो पढ़ाई करें!"]
        }
      }
    },
    {
      teacher: "meethi_madam",
      lang: "en",
      version: "v1",
      active: true,
      notes: "Default v1 Meethi Madam English dialogue pack",
      lines: {
        welcome: [
          "Hello sweetheart! Welcome to Meethi Madam's fun class!",
          "Oh how lovely to see you! Ready to learn something new?"
        ],
        praise: [
          "Wonderful job, my little star! You got it right!",
          "Bravo! Meethi Madam is so proud of you!"
        ],
        wrong: [
          "That's okay, sweetheart! Take your time and try again!",
          "Good try! Let's think together and find the right answer!"
        ],
        farewell: [
          "You did great today! See you next time, bye-bye!",
          "Keep smiling and shining! Come back soon!"
        ],
        touch: {
          head: ["Aww, thank you! You are such a sweet kid!"],
          nose: ["Hehe! Boop! You are so playful!"],
          stomach: ["Haha! No tickling in class, silly!"]
        }
      }
    },
    {
      teacher: "scientist",
      lang: "hi",
      version: "v1",
      active: true,
      notes: "Default v1 Scientist Uncle Hindi dialogue pack",
      lines: {
        welcome: [
          "धमाका! स्वागत है छोटे वैज्ञानिक! चलो आज का प्रयोग शुरू करें!",
          "नमस्ते! वैज्ञानिक अंकल की लैब में दिमाग की बत्ती जलाएं!"
        ],
        praise: [
          "धमाका! दिमाग चल गया! बिल्कुल सही उत्तर!",
          "जीनियस! तुम्हारा दिमाग रॉकेट से भी तेज़ है!"
        ],
        wrong: [
          "हर वैज्ञानिक पहले गलती से सीखता है! चलो फिर से टेस्ट करें!",
          "अरे, थोड़ा सा फ़ॉर्मूला बदलो और दोबारा कोशिश करो!"
        ],
        farewell: [
          "शानदार प्रयोग रहा आज का! अगली खोज के लिए जल्दी आना!",
          "बाय-बाय छोटे जीनियस! सवाल पूछते रहना!"
        ],
        touch: {
          head: ["अरे! मेरा आइडिया बल्ब जल गया!"],
          nose: ["बीप! नाक का सेंसर टेस्ट हो गया!"],
          stomach: ["हाहा! लैब में गुदगुदी मना है!"]
        }
      }
    },
    {
      teacher: "aryabhata",
      lang: "hi",
      version: "v1",
      active: true,
      notes: "Default v1 Aryabhata Ji Hindi dialogue pack",
      lines: {
        welcome: [
          "प्रणाम बालक! आओ गणित और ज्ञान की सुंदर दुनिया में चलें!",
          "स्वागत है! आज हम शून्य से शिखर तक सीखेंगे!"
        ],
        praise: [
          "शून्य गलती, पूरे अंक! अति उत्तम उत्तर!",
          "वाह! तुम्हारी बुद्धि बड़ी तीव्र है, शाबाश!"
        ],
        wrong: [
          "चिंता मत करो, शांत मन से एक बार पुनः प्रयास करो!",
          "अभ्यास से ही सिद्धि मिलती है, फिर से सोचो!"
        ],
        farewell: [
          "बहुत सुंदर अभ्यास किया! सदैव सीखते रहो, शुभम्!",
          "फिर मिलेंगे बालक! ज्ञान का दीपक जलाए रखना!"
        ],
        touch: {
          head: ["आशीर्वाद! तुम्हारा मन सदा शांत और तेज़ रहे!"],
          nose: ["हाहा! बड़े चंचल हो तुम!"],
          stomach: ["हेहे! अब ध्यान प्रश्न पर लगाओ बालक!"]
        }
      }
    },
    {
      teacher: "danda_sir",
      lang: "hi",
      version: "v1",
      active: true,
      notes: "Default v1 Jadu Sir Hindi dialogue pack",
      lines: {
        welcome: [
          "छू-मंतर! जादू सर की क्लास में स्वागत है! चलो जादुई खेल खेलें!",
          "आबरा का डाबरा! आज का मज़ेदार सवाल तैयार है!"
        ],
        praise: [
          "छू-मंतर, जवाब अंदर! बिल्कुल सही जादू किया तुमने!",
          "वाह! तुम तो असली जादूगर निकले!"
        ],
        wrong: [
          "अरे, जादू थोड़ा चूक गया! फिर से छड़ी घुमाओ और कोशिश करो!",
          "कोई बात नहीं, अगला मंत्र बिल्कुल सही लगेगा!"
        ],
        farewell: [
          "आबरा का डाबरा! कल फिर जादू करेंगे, बाय-बाय!",
          "बहुत बढ़िया खेले! जल्दी लौटना!"
        ],
        touch: {
          head: ["अरे मेरी जादुई टोपी हिल गई!"],
          nose: ["पॉप! नाक से रंगीन सितारे निकल आए!"],
          stomach: ["हाहाहा! जादूगर को गुदगुदी मत करो!"]
        }
      }
    },
    {
      teacher: "gappu_robot",
      lang: "hi",
      version: "v1",
      active: true,
      notes: "Default v1 Gappu Robot Hindi dialogue pack",
      lines: {
        welcome: [
          "बीप-बूप! हेलो दोस्त! गप्पू रोबोट सुपर चार्ज है!",
          "बज़ज़! सिस्टम ऑनलाइन! चलो मज़ेदार क्विज़ खेलें!"
        ],
        praise: [
          "बीप-बूप! सुपर चार्ज! सौ प्रतिशत सही जवाब!",
          "डिन्ग-डिन्ग! मेरी बैटरी खुशी से फुल हो गई!"
        ],
        wrong: [
          "बूप-बीप! थोड़ा सा ग्लिच हो गया, फिर से ट्राई करो!",
          "रीबूट करके दोबारा सोचो दोस्त, तुम जीतोगे!"
        ],
        farewell: [
          "बीप-बूप! स्लीप मोड ऑन! कल फिर मिलेंगे दोस्त!",
          "बाय-बाय! अपनी बैटरी चार्ज रखना!"
        ],
        touch: {
          head: ["बीप! एंटीना सिग्नल एकदम फुल है!"],
          nose: ["बूप! ये रीसेट बटन नहीं है, हाहा!"],
          stomach: ["ख़र्र-बुर्र! मेरे गियर में गुदगुदी हो रही है!"]
        }
      }
    }
  ];

  return defs.map((d) => ({
    id: makePackId(d.teacher, d.lang, d.version),
    teacher: d.teacher,
    lang: d.lang,
    version: d.version,
    active: Boolean(d.active),
    notes: d.notes || "",
    updatedAt: now,
    lines: d.lines,
  }));
}

export class DialoguePackStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.db = this._loadOrInit();
  }

  _loadOrInit() {
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, "utf-8"));
        if (parsed && Array.isArray(parsed.packs) && parsed.packs.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fall through to safe initialization
    }
    const initial = { packs: buildDefaultPacks() };
    try {
      this._writeData(initial);
    } catch {
      // Read-only host: serve default packs from memory instead of crashing import.
    }
    return initial;
  }

  _writeData(data) {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf-8");
    fs.renameSync(tmp, this.filePath);
  }

  _write() {
    try {
      this._writeData(this.db);
    } catch {
      // Keep in-memory packs if the JSON file cannot be written.
    }
  }

  listAll({ teacher = "", lang = "" } = {}) {
    const tFilter = String(teacher || "").trim().toLowerCase();
    const lFilter = String(lang || "").trim().toLowerCase();
    return this.db.packs
      .filter((p) => (!tFilter || p.teacher === tFilter) && (!lFilter || p.lang === lFilter))
      .sort((a, b) => {
        if (a.teacher !== b.teacher) return a.teacher.localeCompare(b.teacher);
        if (a.lang !== b.lang) return a.lang.localeCompare(b.lang);
        if (a.active !== b.active) return a.active ? -1 : 1;
        return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
      });
  }

  getActivePack(teacher, lang, requestedVersion = "") {
    const t = String(teacher || "").trim().toLowerCase();
    const l = String(lang || "hi").trim().toLowerCase();
    const v = String(requestedVersion || "").trim();
    if (!t || !VALID_LANGS.has(l)) return null;

    if (v) {
      return this.db.packs.find((p) => p.teacher === t && p.lang === l && p.version === v) || null;
    }
    return this.db.packs.find((p) => p.teacher === t && p.lang === l && p.active) || null;
  }

  savePack({ teacher, lang, version, lines, active = false, notes = "" }) {
    const cleanTeacher = String(teacher || "").trim().toLowerCase();
    const cleanLang = String(lang || "").trim().toLowerCase();
    const cleanVersion = String(version || "").trim();

    if (!TEACHER_SLUG_RE.test(cleanTeacher)) {
      return { ok: false, error: "Invalid teacher id (use 2-40 lowercase letters, numbers, _ or -)." };
    }
    if (!VALID_LANGS.has(cleanLang)) {
      return { ok: false, error: "Language must be 'hi' or 'en'." };
    }
    if (!VERSION_SLUG_RE.test(cleanVersion)) {
      return { ok: false, error: "Invalid version name (e.g. v1, v2, v2.1)." };
    }

    const normalizedLines = normalizeDialogueLines(lines);
    if (!normalizedLines) {
      return {
        ok: false,
        error: "Dialogue JSON must contain at least one non-empty line in welcome, praise, wrong, farewell, or touch.{head,nose,stomach}.",
      };
    }

    const id = makePackId(cleanTeacher, cleanLang, cleanVersion);
    const siblings = this.db.packs.filter((p) => p.teacher === cleanTeacher && p.lang === cleanLang);
    const hasActiveSibling = siblings.some((p) => p.active && p.version !== cleanVersion);
    const shouldBeActive = Boolean(active) || !hasActiveSibling;

    if (shouldBeActive) {
      for (const p of this.db.packs) {
        if (p.teacher === cleanTeacher && p.lang === cleanLang) {
          p.active = false;
        }
      }
    }

    const now = new Date().toISOString();
    const existingIdx = this.db.packs.findIndex((p) => p.id === id);
    const record = {
      id,
      teacher: cleanTeacher,
      lang: cleanLang,
      version: cleanVersion,
      active: shouldBeActive,
      notes: String(notes || "").trim().slice(0, 200),
      updatedAt: now,
      lines: normalizedLines,
    };

    if (existingIdx >= 0) {
      this.db.packs[existingIdx] = record;
    } else {
      this.db.packs.push(record);
    }

    this._write();
    return { ok: true, pack: record };
  }

  activatePack({ teacher, lang, version }) {
    const cleanTeacher = String(teacher || "").trim().toLowerCase();
    const cleanLang = String(lang || "").trim().toLowerCase();
    const cleanVersion = String(version || "").trim();

    if (!cleanTeacher || !VALID_LANGS.has(cleanLang) || !cleanVersion) {
      return { ok: false, error: "teacher, lang ('hi'|'en'), and version are required." };
    }

    const target = this.db.packs.find(
      (p) => p.teacher === cleanTeacher && p.lang === cleanLang && p.version === cleanVersion
    );
    if (!target) {
      return { ok: false, error: `Dialogue pack not found for ${cleanTeacher} (${cleanLang}) ${cleanVersion}.` };
    }

    for (const p of this.db.packs) {
      if (p.teacher === cleanTeacher && p.lang === cleanLang) {
        p.active = p.version === cleanVersion;
      }
    }
    target.updatedAt = new Date().toISOString();
    this._write();
    return { ok: true, pack: target };
  }
}

export const dialoguePackStore = new DialoguePackStore(ENV.DIALOGUE_PACKS_FILE);
