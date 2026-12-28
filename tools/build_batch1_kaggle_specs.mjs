/**
 * Builds 4 clean, speaker+lang isolated Kaggle/Colab Batch 1 specs for Maya 2 Studio Runner:
 *   1. tools/batch1_satvik_hi.json  (Satvik, HI)
 *   2. tools/batch1_satvik_en.json  (Satvik, EN)
 *   3. tools/batch1_meethi_hi.json  (Ahana,  HI)
 *   4. tools/batch1_meethi_en.json  (Ahana,  EN)
 *
 * Rules enforced:
 * - Zero raw digits (all 0..100 written in exact Hindi/English words, normalize=False)
 * - Short 1-2 word numbers use carrier phrases ("अब सुनिए, सात।" / "Now listen, seven.")
 * - Zero answer spoilers on fixed Qs (124, 211, 213, 215, 216)
 * - Strict speaker/lang separation for Single Source of Truth (merge_audio_batch.mjs)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const HI_NUMS = [
  "शून्य", "एक", "दो", "तीन", "चार", "पाँच", "छह", "सात", "आठ", "नौ", "दस",
  "ग्यारह", "बारह", "तेरह", "चौदह", "पंद्रह", "सोलह", "सत्रह", "अठारह", "उन्नीस", "बीस",
  "इक्कीस", "बाईस", "तेईस", "चौबीस", "पच्चीस", "छब्बीस", "सत्ताईस", "अट्ठाईस", "उनतीस", "तीस",
  "इकतीस", "बत्तीस", "तैंतीस", "चौंतीस", "पैंतीस", "छत्तीस", "सैंतीस", "अड़तीस", "उनतालीस", "चालीस",
  "इकतालीस", "बयालीस", "तैंतालीस", "चवालीस", "पैंतालीस", "छियालीस", "सैंतालीस", "अड़तालीस", "उनचास", "पचास",
  "इक्यावन", "बावन", "तिरपन", "चौवन", "पचपन", "छप्पन", "सत्तावन", "अट्ठावन", "उनसठ", "साठ",
  "इकसठ", "बासठ", "तिरसठ", "चौंसठ", "पैंसठ", "छियासठ", "सड़सठ", "अड़सठ", "उनहत्तर", "सत्तर",
  "इकहत्तर", "बहत्तर", "तिहत्तर", "चौहत्तर", "पचहत्तर", "छिहत्तर", "सतहत्तर", "अठहत्तर", "उनासी", "अस्सी",
  "इक्यासी", "बयासी", "तिरासी", "चौरासी", "पचासी", "छियासी", "सतासी", "अठासी", "नवासी", "नब्बे",
  "इक्यानवे", "बानवे", "तिरानवे", "चौरानवे", "पचानवे", "छियानवे", "सतानवे", "अठानवे", "निन्यानवे", "सौ",
];

const EN_ONES = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
];
const EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function enNum(n) {
  if (n < 20) return EN_ONES[n];
  if (n === 100) return "one hundred";
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o === 0 ? EN_TENS[t] : `${EN_TENS[t]} ${EN_ONES[o]}`;
}

if (HI_NUMS.length !== 101) {
  throw new Error(`Expected 101 Hindi numbers, got ${HI_NUMS.length}`);
}

const satvikHi = [];
const satvikEn = [];
const meethiHi = [];
const meethiEn = [];

for (let n = 0; n <= 100; n++) {
  const replaceExisting = n >= 1 && n <= 10;
  satvikHi.push({ key: `count_${n}`, lang: "hi", text: HI_NUMS[n], useCarrier: true, replace: replaceExisting });
  satvikEn.push({ key: `en_count_${n}`, lang: "en", text: enNum(n), useCarrier: true, replace: replaceExisting });
  meethiHi.push({ key: `mcount_${n}`, lang: "hi", text: HI_NUMS[n], useCarrier: true, replace: replaceExisting });
  meethiEn.push({ key: `en_mcount_${n}`, lang: "en", text: enNum(n), useCarrier: true, replace: replaceExisting });
}

// 5 Spoiler-fixed question texts (only keys that currently leak the answer or need matching exp)
satvikHi.push(
  { key: "q_215", lang: "hi", text: "बताओ, ताज़े दूध और रुई का रंग कौन सा होता है?", useCarrier: false, replace: true },
  { key: "exp_215", lang: "hi", text: "सही जवाब है सफ़ेद, यानी व्हाइट। दूध और रुई सफ़ेद होते हैं।", useCarrier: false, replace: true },
);
meethiHi.push(
  { key: "mq_215", lang: "hi", text: "बताओ, ताज़े दूध और रुई का रंग कौन सा होता है?", useCarrier: false, replace: true },
  { key: "mexp_215", lang: "hi", text: "सही जवाब है सफ़ेद, यानी व्हाइट। दूध और रुई सफ़ेद होते हैं।", useCarrier: false, replace: true },
);

const EN_SPOILER_FIXES = [
  { id: 124, q: "Which one can fly in the sky?" },
  { id: 211, q: "Pick the color of a ripe tomato." },
  { id: 213, q: "Pick the color of garden grass." },
  { id: 215, q: "Pick the color of fresh milk.", exp: "The right answer is White. Milk is white." },
  { id: 216, q: "Pick the color of a ripe carrot.", exp: "The right answer is Orange. Carrots are orange." },
];

for (const fix of EN_SPOILER_FIXES) {
  satvikEn.push({ key: `en_q_${fix.id}`, lang: "en", text: fix.q, useCarrier: false, replace: true });
  meethiEn.push({ key: `en_mq_${fix.id}`, lang: "en", text: fix.q, useCarrier: false, replace: true });
  if (fix.exp) {
    satvikEn.push({ key: `en_exp_${fix.id}`, lang: "en", text: fix.exp, useCarrier: false, replace: true });
    meethiEn.push({ key: `en_mexp_${fix.id}`, lang: "en", text: fix.exp, useCarrier: false, replace: true });
  }
}

// 9 Missing dedicated Gappu Robot clips (uses Satvik male voice)
satvikHi.push({
  key: "gappu_welcome_1",
  lang: "hi",
  text: "बीप-बीप। मैं हूँ गप्पू रोबोट। क्या तुम मेरे टीचर बनोगे? चलो साथ खेलते हैं।",
  useCarrier: false,
  replace: false,
});
satvikEn.push(
  { key: "en_gappu_robot_welcome", lang: "en", text: "Beep-beep. I am Gappu Robot. Will you be my teacher today? Let us play.", useCarrier: false, replace: false },
  { key: "en_gappu_robot_streak", lang: "en", text: "Whoa. Three right answers in a row. My circuits are dancing with joy.", useCarrier: false, replace: false },
  { key: "en_gappu_robot_ok_1", lang: "en", text: "Beep-boop. Amazing answer. My lights are flashing super bright for you.", useCarrier: false, replace: false },
  { key: "en_gappu_robot_ok_2", lang: "en", text: "Awesome job, friend. You are smarter than my whole computer brain.", useCarrier: false, replace: false },
  { key: "en_gappu_robot_ok_3", lang: "en", text: "Super smart. My robot gears are cheering for you.", useCarrier: false, replace: false },
  { key: "en_gappu_robot_no_1", lang: "en", text: "Oh-oh. My antenna got a little dizzy. Let us check and try again.", useCarrier: false, replace: false },
  { key: "en_gappu_robot_no_2", lang: "en", text: "Close try, friend. Let us pause and think calmly together.", useCarrier: false, replace: false },
  { key: "en_gappu_robot_no_3", lang: "en", text: "No problem at all. Every good robot learns by trying again.", useCarrier: false, replace: false },
);

const batches = [
  { file: "batch1_satvik_hi.json", name: "2027-01-batch1-satvik-hi", speaker: "satvik", voice: "Satvik", lang: "hi", clips: satvikHi },
  { file: "batch1_satvik_en.json", name: "2027-01-batch1-satvik-en", speaker: "satvik", voice: "Satvik", lang: "en", clips: satvikEn },
  { file: "batch1_meethi_hi.json", name: "2027-01-batch1-meethi-hi", speaker: "meethi", voice: "Ahana", lang: "hi", clips: meethiHi },
  { file: "batch1_meethi_en.json", name: "2027-01-batch1-meethi-en", speaker: "meethi", voice: "Ahana", lang: "en", clips: meethiEn },
];

let grandTotal = 0;
for (const b of batches) {
  const digits = b.clips.filter((c) => /\d/.test(c.text));
  if (digits.length > 0) {
    throw new Error(`Raw digits found in ${b.file}: ${JSON.stringify(digits.slice(0, 3))}`);
  }
  const out = path.join(__dirname, b.file);
  fs.writeFileSync(
    out,
    JSON.stringify({ name: b.name, speaker: b.speaker, voice: b.voice, lang: b.lang, clips: b.clips }, null, 2) + "\n",
    "utf8",
  );
  grandTotal += b.clips.length;
  console.log(`WROTE ${b.file}: ${b.clips.length} clips (${b.speaker}/${b.voice}/${b.lang})`);
}
console.log(`GRAND TOTAL BATCH 1 (4 specs): ${grandTotal} clips`);
