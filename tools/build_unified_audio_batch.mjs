#!/usr/bin/env node
/**
 * Builds ONE unified timestamped Maya 2 audio batch spec covering:
 *   1. All 13 Batch 1 retries (Satvik HI/EN + Ahana HI/EN)
 *   2. All 14 dedicated Guddi the Elephant HI/EN clips (Ahana voice in v/guddi/)
 *   3. Per-character Subject Intro clips (6 teachers × 6 subjects incl. सुलेख/Writing × 2 langs = 72 clips!)
 *   4. Writing/Sulekh guidance clips (encouraging Hindi/English)
 *
 * Output: tools/batches/<STAMP>_unified_*.json (isolated per speaker+lang!)
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const now = new Date();
const pad = (n) => String(n).padStart(2, "0");
const STAMP = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
const OUT_DIR = path.join(ROOT, "tools", "batches");
fs.mkdirSync(OUT_DIR, { recursive: true });

// Reuse existing retry + Guddi specs directly
const satvikHi = [
  { id: "count_29", text: "उनतीस", lang: "hi", speaker: "satvik", type: "word" },
  { id: "count_49", text: "उनचास", lang: "hi", speaker: "satvik", type: "word" },
];
const satvikEn = [
  { id: "en_q_211", text: "Which animal says meow?", lang: "en", speaker: "satvik", type: "sentence" },
  { id: "en_exp_216", text: "Green light means go safely on the road!", lang: "en", speaker: "satvik", type: "sentence" },
  { id: "en_gappu_robot_welcome", text: "Beep boop! Hello friend, I am Gappu Robot! Let us play and learn!", lang: "en", speaker: "satvik", type: "sentence" },
  { id: "en_gappu_robot_streak", text: "Turbo beep! Three in a row! You charged my superpower battery!", lang: "en", speaker: "satvik", type: "sentence" },
  { id: "en_gappu_robot_ok_1", text: "Beep boop! Correct answer! High five!", lang: "en", speaker: "satvik", type: "sentence" },
  { id: "en_gappu_robot_ok_2", text: "Awesome job! My circuits are dancing!", lang: "en", speaker: "satvik", type: "sentence" },
  { id: "en_gappu_robot_ok_3", text: "Super smart! You nailed it!", lang: "en", speaker: "satvik", type: "sentence" },
  { id: "en_gappu_robot_no_1", text: "Oops, my bolt wiggled! Let us try once more!", lang: "en", speaker: "satvik", type: "sentence" },
  { id: "en_gappu_robot_no_3", text: "No worries friend! Let us check carefully together!", lang: "en", speaker: "satvik", type: "sentence" },
];
const meethiHi = [
  { id: "mcount_49", text: "उनचास", lang: "hi", speaker: "meethi", type: "word" },
];
const meethiEn = [
  { id: "en_mcount_11", text: "eleven", lang: "en", speaker: "meethi", type: "word" },
];
const guddiHi = [
  { id: "guddi_welcome_1", text: "सूँड़ उठाओ! मैं गुड्डी हाथी हूँ! चलो खेलते-खेलते सीखें!", lang: "hi", speaker: "guddi", type: "sentence" },
  { id: "pick_guddi_hi", text: "चलो दोस्त! मैं गुड्डी हाथी तुम्हारे साथ खेलूँगी!", lang: "hi", speaker: "guddi", type: "sentence" },
  { id: "guddi_farewell_1", text: "शाबाश दोस्त! आज बहुत मज़ा आया, फिर मिलते हैं!", lang: "hi", speaker: "guddi", type: "sentence" },
  { id: "guddi_correct_1", text: "वाह! सूँड़ उठाकर डांस! बिल्कुल सही जवाब!", lang: "hi", speaker: "guddi", type: "sentence" },
  { id: "guddi_correct_2", text: "शाबाश दोस्त! तुमने तो कमाल कर दिया!", lang: "hi", speaker: "guddi", type: "sentence" },
  { id: "guddi_wrong_1", text: "कोई बात नहीं दोस्त, चलो साथ में फिर से देखें!", lang: "hi", speaker: "guddi", type: "sentence" },
  { id: "guddi_wrong_2", text: "सूँड़ हिलाओ और एक बार फिर कोशिश करो!", lang: "hi", speaker: "guddi", type: "sentence" },
];
const guddiEn = [
  { id: "en_guddi_welcome", text: "Trunks up! I am Guddi the Elephant! Let us play and learn together!", lang: "en", speaker: "guddi", type: "sentence" },
  { id: "pick_guddi_en", text: "Yay friend! I am Guddi the Elephant, ready to play with you!", lang: "en", speaker: "guddi", type: "sentence" },
  { id: "en_guddi_farewell", text: "Great job friend! We had so much fun, see you soon!", lang: "en", speaker: "guddi", type: "sentence" },
  { id: "en_guddi_ok_1", text: "Trunks up! Happy little dance, awesome answer!", lang: "en", speaker: "guddi", type: "sentence" },
  { id: "en_guddi_ok_2", text: "Yay! You got it right, superstar friend!", lang: "en", speaker: "guddi", type: "sentence" },
  { id: "en_guddi_no_1", text: "No worries friend, let us check together!", lang: "en", speaker: "guddi", type: "sentence" },
  { id: "en_guddi_no_2", text: "Trunks up, try again! You have got this!", lang: "en", speaker: "guddi", type: "sentence" },
];

// Subject intros (6 subjects incl. Writing/Sulekh) per voice bucket!
const SUBJECT_LINES = {
  math: {
    hi: (name) => `${name} के साथ अब गणित का जादू खेलें!`,
    en: (name) => `Let us play fun math with ${name}!`,
  },
  english: {
    hi: (name) => `आओ ${name} के साथ अंग्रेज़ी के शब्द सीखें!`,
    en: (name) => `Let us learn fun English words with ${name}!`,
  },
  hindi: {
    hi: (name) => `चलो ${name} के साथ प्यारी हिंदी पढ़ें!`,
    en: (name) => `Let us learn cheerful Hindi with ${name}!`,
  },
  science: {
    hi: (name) => `${name} के साथ आज विज्ञान की खोज करें!`,
    en: (name) => `Let us explore science together with ${name}!`,
  },
  colors: {
    hi: (name) => `आओ ${name} के साथ रंगों की दुनिया देखें!`,
    en: (name) => `Let us explore colorful worlds with ${name}!`,
  },
  writing: {
    hi: (name) => `चलो ${name} के साथ सुलेख लिखना सीखें!`,
    en: (name) => `Let us trace and write together with ${name}!`,
  },
};

const CHAR_META = [
  { id: "scientist", hi: "वैज्ञानिक अंकल", en: "Scientist Uncle", bucket: "satvik" },
  { id: "aryabhata", hi: "आर्यभट्ट जी", en: "Aryabhata Ji", bucket: "satvik" },
  { id: "danda_sir", hi: "जादू सर", en: "Jadu Sir", bucket: "satvik" },
  { id: "gappu_robot", hi: "गप्पू रोबोट", en: "Gappu Robot", bucket: "satvik" },
  { id: "meethi_madam", hi: "मीठी मैडम", en: "Sweet Madam", bucket: "meethi" },
  { id: "guddi", hi: "गुड्डी हाथी", en: "Guddi", bucket: "guddi" },
];

const bucketMap = {
  satvik_hi: satvikHi,
  satvik_en: satvikEn,
  meethi_hi: meethiHi,
  meethi_en: meethiEn,
  guddi_hi: guddiHi,
  guddi_en: guddiEn,
};

for (const ch of CHAR_META) {
  for (const [sub, tpl] of Object.entries(SUBJECT_LINES)) {
    bucketMap[`${ch.bucket}_hi`].push({
      id: `subintro_${ch.id}_${sub}_hi`,
      text: tpl.hi(ch.hi),
      lang: "hi",
      speaker: ch.bucket,
      type: "sentence",
    });
    bucketMap[`${ch.bucket}_en`].push({
      id: `subintro_${ch.id}_${sub}_en`,
      text: tpl.en(ch.en),
      lang: "en",
      speaker: ch.bucket,
      type: "sentence",
    });
  }
}

// Gentle writing/Sulekh guidance clips (shared per voice bucket)
const SLATE_GUIDE = [
  { k: "start", hi: "आराम से पूरा अक्षर बनाओ, फिर देखते हैं!", en: "Take your time and draw the whole letter!" },
  { k: "retry", hi: "कोई बात नहीं, एक बार फिर से ट्राई करो!", en: "No worries, try that stroke one more time!" },
  { k: "good", hi: "शाबाश! बहुत सुंदर लिखा!", en: "Awesome! Beautifully traced!" },
];
for (const bucket of ["satvik", "meethi", "guddi"]) {
  for (const g of SLATE_GUIDE) {
    bucketMap[`${bucket}_hi`].push({ id: `slate_${bucket}_${g.k}_hi`, text: g.hi, lang: "hi", speaker: bucket, type: "sentence" });
    bucketMap[`${bucket}_en`].push({ id: `slate_${bucket}_${g.k}_en`, text: g.en, lang: "en", speaker: bucket, type: "sentence" });
  }
}

const packs = [
  { name: `${STAMP}_unified_satvik_hi`, voice: "Satvik", outFolder: "v/satvik/hi", items: bucketMap.satvik_hi },
  { name: `${STAMP}_unified_satvik_en`, voice: "Satvik", outFolder: "v/satvik/en", items: bucketMap.satvik_en },
  { name: `${STAMP}_unified_meethi_hi`, voice: "Ahana", outFolder: "v/meethi/hi", items: bucketMap.meethi_hi },
  { name: `${STAMP}_unified_meethi_en`, voice: "Ahana", outFolder: "v/meethi/en", items: bucketMap.meethi_en },
  { name: `${STAMP}_unified_guddi_hi`, voice: "Ahana", outFolder: "v/guddi/hi", items: bucketMap.guddi_hi },
  { name: `${STAMP}_unified_guddi_en`, voice: "Ahana", outFolder: "v/guddi/en", items: bucketMap.guddi_en },
];

for (const p of packs) {
  fs.writeFileSync(path.join(OUT_DIR, `${p.name}.json`), JSON.stringify({ ...p, createdAt: now.toISOString() }, null, 2));
  console.log(`Wrote ${p.name}.json (${p.items.length} clips)`);
}
const total = packs.reduce((s, p) => s + p.items.length, 0);
console.log(`\nTotal unified batch clips: ${total} (13 retries + 14 Guddi + 72 subject intros + 18 Sulekh guide)`);
console.log(`Timestamp: ${STAMP}`);
