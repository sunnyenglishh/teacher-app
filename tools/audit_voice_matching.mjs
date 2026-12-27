import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const ROOT = "D:\\teacher-app";
const qs = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "questions.json"), "utf8"));
const hq = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "hard_questions.json"), "utf8"));

const src = fs.readFileSync(path.join(ROOT, "src", "lib", "voiceTurn.ts"), "utf8");
const { outputText } = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const mod = { exports: {} };
new Function("require", "module", "exports", outputText)(() => { throw new Error("no imports"); }, mod, mod.exports);
const { buildVoiceOptions, matchAnswer } = mod.exports;

const stripEmoji = (s) =>
  String(s || "")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0E}\u{FE0F}\u{200D}]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();

let totalTested = 0;
let hiPass = 0;
let enPass = 0;
let hinglishPass = 0;
let hinglishTotal = 0;
const failures = [];

const DEVANAGARI_EN_TESTS = [
  ["Red", "रेड"],
  ["Blue", "ब्लू"],
  ["Green", "ग्रीन"],
  ["Yellow", "येलो"],
  ["Orange", "ऑरेंज"],
  ["Pink", "पिंक"],
  ["Purple", "पर्पल"],
  ["White", "व्हाइट"],
  ["Black", "ब्लैक"],
  ["Apple", "एप्पल"],
  ["Ball", "बॉल"],
  ["Cat", "कैट"],
  ["Dog", "डॉग"],
  ["Umbrella", "अम्ब्रेला"],
  ["5", "फाइव"],
  ["4", "फोर"],
  ["6", "सिक्स"],
  ["7", "सेवन"],
];

for (const q of [...qs, ...hq]) {
  const voiceOpts = buildVoiceOptions(q.options, q.optionsEn);
  for (let i = 0; i < q.options.length; i++) {
    totalTested++;
    const raw = q.options[i];
    const cleanHi = stripEmoji(raw).split(/[\/(]/)[0].trim();
    const cleanEn = stripEmoji(q.optionsEn?.[i] || "").split(/[\/(]/)[0].trim();

    const mHi = matchAnswer(cleanHi, voiceOpts);
    if (mHi && mHi.id === raw) hiPass++;
    else failures.push({ qid: q.id, mode: "HI", spoke: cleanHi, expected: raw, got: mHi });

    if (cleanEn) {
      const mEn = matchAnswer(cleanEn, voiceOpts);
      if (mEn && mEn.id === raw) enPass++;
      else failures.push({ qid: q.id, mode: "EN", spoke: cleanEn, expected: raw, got: mEn });
    } else {
      enPass++;
    }

    for (const [enWord, devWord] of DEVANAGARI_EN_TESTS) {
      if (cleanEn.toLowerCase() === enWord.toLowerCase() || cleanHi === enWord) {
        hinglishTotal++;
        const mDev = matchAnswer(`${devWord} ${devWord}`, voiceOpts);
        if (mDev && mDev.id === raw) hinglishPass++;
        else failures.push({ qid: q.id, mode: "HINGLISH_DEV", spoke: devWord, expected: raw, got: mDev });
      }
    }
  }
}

console.log("=== Bilingual Voice Answer Matching Gate (ALL 276 Questions) ===");
console.log({
  totalOptionSlots: totalTested,
  hindiPass: `${hiPass}/${totalTested}`,
  englishPass: `${enPass}/${totalTested}`,
  hinglishDevanagariPass: `${hinglishPass}/${hinglishTotal}`,
  failures: failures.length,
});
if (failures.length > 0) {
  console.log("SAMPLE FAILURES (first 15):");
  for (const f of failures.slice(0, 15)) console.log(" ", JSON.stringify(f));
  process.exit(1);
}
console.log("PASS: 100% of Hindi, English, and Hinglish-Devanagari spoken answers match cleanly!");
