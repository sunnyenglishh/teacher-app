import fs from "node:fs";
import path from "node:path";

const ROOT = "D:\\teacher-app";
const qs = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "questions.json"), "utf8"));
const hq = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "hard_questions.json"), "utf8"));
const icons = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "data", "optionIcons.json"), "utf8"));
const iconMap = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "data", "optionIconMap.json"), "utf8"));

const stripEmoji = (t) =>
  String(t || "")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0E}\u{FE0F}\u{200D}]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();

const COLOR_ONLY_RE =
  /^(लाल|नीला|हरा|पीला|नारंगी|गुलाबी|बैंगनी|सफ़ेद|सफेद|काला|भूरा)(\s*\([A-Za-z]+\))?$/i;

let totalSlots = 0;
let okFluent = 0;
let okNumber = 0;
let okColor = 0;
let okLetter = 0;
const missing = [];

for (const q of [...qs, ...hq]) {
  for (let i = 0; i < (q.options || []).length; i++) {
    totalSlots++;
    const raw = q.options[i];
    const en = (q.optionsEn && q.optionsEn[i]) || "";
    const cHi = stripEmoji(raw);
    const cEn = stripEmoji(en);

    if (/^\d+$/.test(cHi)) {
      okNumber++;
      continue;
    }
    if (Array.from(cHi).length === 1) {
      okLetter++;
      continue;
    }
    if (COLOR_ONLY_RE.test(cHi)) {
      okColor++;
      continue;
    }
    const id = iconMap[cHi.toLowerCase()] || iconMap[cEn.toLowerCase()];
    if (id && icons[id]) {
      okFluent++;
      continue;
    }
    missing.push({ qid: q.id, cat: q.category, raw, en, reason: id ? `missing body for ${id}` : "no map entry" });
  }
}

console.log("=== Option Artwork Zero-Default Release Gate ===");
console.log({
  totalQuestions: qs.length + hq.length,
  totalSlots,
  fluentEmojiSvg: okFluent,
  numberBadges: okNumber,
  colorSwatches: okColor,
  singleLetterBadges: okLetter,
  missingDefaults: missing.length,
});

if (missing.length > 0) {
  console.error("FAIL: Options falling back to default letter circle:");
  for (const m of missing) console.error(`  [q${m.qid} ${m.cat}] "${m.raw}" | "${m.en}" (${m.reason})`);
  process.exit(1);
}
console.log("PASS: Zero unintended defaults across all 276 questions!");
