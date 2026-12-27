#!/usr/bin/env node
/**
 * Generates clean, non-destructive, single-language Maya 2 Native batch files
 * for ALL 4 3D teachers (locked to data/voice_profiles.json):
 *   - meethi_madam -> Ahana
 *   - scientist    -> Ritvik
 *   - aryabhata    -> Siddhant
 *   - danda_sir    -> Abhay (Jadu Sir)
 * Removes duplicate bilingual number phrases ("एक, वन") and replaces "Danda Sir" -> "Jadu Sir".
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = "D:/teacher-app";
const sb = JSON.parse(fs.readFileSync(path.join(ROOT, "data/smart_board_manifest.json"), "utf8"));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/audio/manifest.json"), "utf8"));
const touch = JSON.parse(fs.readFileSync(path.join(ROOT, "data/touch_reactions.json"), "utf8"));

const TEACHERS = [
  { id: "meethi_madam", voice: "Ahana", qPrefix: "mq_", expPrefix: "mexp_", countPrefix: "mcount_" },
  { id: "scientist", voice: "Ritvik", qPrefix: "sq_", expPrefix: "sexp_", countPrefix: "scount_" },
  { id: "aryabhata", voice: "Siddhant", qPrefix: "aq_", expPrefix: "aexp_", countPrefix: "acount_" },
  { id: "danda_sir", voice: "Abhay", qPrefix: "jq_", expPrefix: "jexp_", countPrefix: "jcount_" },
];

const HI_NUMS = ["एक", "दो", "तीन", "चार", "पाँच", "छह", "सात", "आठ", "नौ", "दस"];
const EN_NUMS = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

function cleanHi(txt) {
  return String(txt || "")
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/डंडा सर/g, "जादू सर")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanEn(txt) {
  return String(txt || "")
    .replace(/Danda Sir/gi, "Jadu Sir")
    .replace(/\s+/g, " ")
    .trim();
}

const outDir = path.join(ROOT, "tools/batches");
fs.mkdirSync(outDir, { recursive: true });

const summary = {};

for (const t of TEACHERS) {
  const items = [];

  for (const q of sb.questions) {
    const qHiText = cleanHi(manifest[`q_${q.question_id}`]?.text || q.prompt_hi);
    const expHiText = cleanHi(manifest[`exp_${q.question_id}`]?.text || `सही जवाब है ${q.correct_answer}`);
    const qEnText = cleanEn(manifest[`en_q_${q.question_id}`]?.text || q.prompt_en);
    const expEnText = cleanEn(manifest[`en_exp_${q.question_id}`]?.text || `The right answer is ${q.correct_answer}`);

    items.push({ id: `${t.qPrefix}${q.question_id}`, lang: "hi", voice: t.voice, text: qHiText });
    items.push({ id: `${t.expPrefix}${q.question_id}`, lang: "hi", voice: t.voice, text: expHiText });
    items.push({ id: `en_${t.qPrefix}${q.question_id}`, lang: "en", voice: t.voice, text: qEnText });
    items.push({ id: `en_${t.expPrefix}${q.question_id}`, lang: "en", voice: t.voice, text: expEnText });
  }

  for (let i = 1; i <= 10; i++) {
    items.push({ id: `${t.countPrefix}${i}`, lang: "hi", voice: t.voice, text: HI_NUMS[i - 1] });
    items.push({ id: `en_${t.countPrefix}${i}`, lang: "en", voice: t.voice, text: EN_NUMS[i - 1] });
  }

  for (const zone of ["nose", "head", "body"]) {
    const spec = touch[t.id]?.[zone];
    if (spec) {
      items.push({ id: `touch_${t.id}_${zone}_hi`, lang: "hi", voice: t.voice, text: cleanHi(spec.hi) });
      items.push({ id: `touch_${t.id}_${zone}_en`, lang: "en", voice: t.voice, text: cleanEn(spec.en) });
    }
  }

  const outPath = path.join(outDir, `${t.id}_maya2_full.json`);
  fs.writeFileSync(outPath, JSON.stringify(items, null, 2), "utf8");
  summary[t.id] = { voice: t.voice, totalClips: items.length, file: `tools/batches/${t.id}_maya2_full.json` };
}

console.log(JSON.stringify(summary, null, 2));
