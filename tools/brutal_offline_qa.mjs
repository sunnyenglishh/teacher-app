#!/usr/bin/env node
/**
 * BRUTAL OFFLINE QA SUITE (`tools/brutal_offline_qa.mjs`)
 * Exhaustively simulates ALL 4 Teachers x 2 Languages x 256 Questions = 2,048 full gameplay flows
 * offline in ~2 seconds! Verifies:
 *   1. Real non-empty MP3 on disk (> 512 bytes) for every Question, Explanation, Counting (1..10),
 *      Intro, Happy, Wrong, Farewell, and Touch (nose/head/body) clip.
 *   2. Zero male-voice leaks on Meethi Madam.
 *   3. Zero broken text ("CO )", "O )", "Danda Sir" in Jadu Sir).
 *   4. Zero missing Smart LED Board templates or mismatched answers.
 *   5. Real 3D GLB model presence on disk.
 * Outputs: docs/BRUTAL_QA_REPORT.md
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = "D:/teacher-app";
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/audio/manifest.json"), "utf8"));
const sb = JSON.parse(fs.readFileSync(path.join(ROOT, "data/smart_board_manifest.json"), "utf8"));
const sbMap = new Map(sb.questions.map((q) => [q.question_id, q]));
const OPT_MAPS = {
  hi_male: JSON.parse(fs.readFileSync(path.join(ROOT, "data/option_audio_map.json"), "utf8")),
  hi_female: JSON.parse(fs.readFileSync(path.join(ROOT, "data/option_audio_map_hi_female.json"), "utf8")),
  en_female: JSON.parse(fs.readFileSync(path.join(ROOT, "data/option_audio_map_en.json"), "utf8")),
  en_male: JSON.parse(fs.readFileSync(path.join(ROOT, "data/option_audio_map_en_male.json"), "utf8")),
};

const TEACHERS = [
  { id: "meethi_madam", name: "Meethi Madam", glb: "meethi_madam.glb", lockedVoice: "Ahana", isFemale: true },
  { id: "scientist", name: "Scientist Uncle", glb: "scientist.glb", lockedVoice: "Ritvik", isFemale: false },
  { id: "aryabhata", name: "Aryabhata Ji", glb: "aryabhata.glb", lockedVoice: "Siddhant", isFemale: false },
  { id: "danda_sir", name: "Jadu Sir", glb: "danda_sir.glb", lockedVoice: "Abhay", isFemale: false },
];

const LANGS = ["hi", "en"];

function checkClip(clipId, teacher) {
  const entry = manifest[clipId];
  if (!entry) return { ok: false, reason: "missing_in_manifest", clipId };
  const rel = String(entry.file || "").replace(/^\/+/, "");
  const abs = path.join(ROOT, "public", rel);
  let size = 0;
  try {
    size = fs.statSync(abs).size;
  } catch {
    return { ok: false, reason: "missing_mp3_on_disk", clipId };
  }
  if (size <= 512) return { ok: false, reason: "empty_or_corrupt_mp3", clipId };

  const voiceStr = String(entry.voice || "").toLowerCase();
  if (teacher.isFemale && (voiceStr.includes("madhur") || voiceStr.includes("prabhat") || voiceStr.includes("ritvik") || voiceStr.includes("abhay") || voiceStr.includes("siddhant"))) {
    return { ok: false, reason: `male_voice_leak(${entry.voice})`, clipId };
  }
  const txt = String(entry.text || "");
  if (/\bCO\s*\)|\bO\s*\)/.test(txt)) {
    return { ok: false, reason: "broken_formula_text", clipId };
  }
  if (teacher.id === "danda_sir" && /danda sir|डंडा सर/i.test(txt)) {
    return { ok: false, reason: "old_name_danda_sir", clipId };
  }
  const isMaya = voiceStr.includes(teacher.lockedVoice.toLowerCase()) && String(entry.model || entry.engine || "").toLowerCase().includes("maya");
  if (!isMaya) {
    return { ok: false, reason: `voice_mismatch_expected_${teacher.lockedVoice}_got_${entry.voice || "untagged"}`, clipId };
  }
  return { ok: true, isMaya, clipId };
}

const summaryRows = [];
let totalChecks = 0;
let totalPassed = 0;
let totalFailed = 0;
const failureBuckets = {};

for (const teacher of TEACHERS) {
  const glbPath = path.join(ROOT, "public/models", teacher.glb);
  const glbOk = fs.existsSync(glbPath) && fs.statSync(glbPath).size > 50_000;

  for (const lang of LANGS) {
    const isMeethi = teacher.id === "meethi_madam";
    const qPrefix = lang === "en" ? (isMeethi ? "en_mq_" : "en_q_") : (isMeethi ? "mq_" : "q_");
    const expPrefix = lang === "en" ? (isMeethi ? "en_mexp_" : "en_exp_") : (isMeethi ? "mexp_" : "exp_");
    const countPrefix = lang === "en" ? (isMeethi ? "en_mcount_" : "en_count_") : (isMeethi ? "mcount_" : "count_");

    const sysClips =
      lang === "en"
        ? [`en_${teacher.id}_intro`, `en_${teacher.id}_happy_1`, `en_${teacher.id}_wrong_1`, `en_${teacher.id}_farewell`]
        : isMeethi
          ? ["meethi_intro", "meethi_happy_1", "meethi_wrong_1", "meethi_farewell_1"]
          : teacher.id === "scientist"
            ? ["intro", "happy_1", "angry_1", "farewell_good"]
            : teacher.id === "aryabhata"
              ? ["intro_aryabhata", "arya_happy_1", "arya_wrong_1", "farewell_good"]
              : ["intro_danda", "danda_happy_1", "danda_wrong_1", "farewell_good"];

    const countClips = Array.from({ length: 10 }, (_, i) => `${countPrefix}${i + 1}`);
    const touchClips = ["nose", "head", "body"].map((z) => `touch_${teacher.id}_${z}_${lang}`);

    let checks = 0;
    let passed = 0;
    let mayaCount = 0;
    const fails = [];

    const record = (res) => {
      checks++;
      totalChecks++;
      if (res.ok) {
        passed++;
        totalPassed++;
        if (res.isMaya) mayaCount++;
      } else {
        totalFailed++;
        fails.push(`${res.clipId}:${res.reason}`);
        failureBuckets[res.reason] = (failureBuckets[res.reason] || 0) + 1;
      }
    };

    const optMapKey = `${lang}_${teacher.isFemale ? "female" : "male"}`;
    const optMap = OPT_MAPS[optMapKey];

    for (const q of sb.questions) {
      record(checkClip(`${qPrefix}${q.question_id}`, teacher));
      record(checkClip(`${expPrefix}${q.question_id}`, teacher));
      // Check ALL 4 options for this question so NO option is ever silent!
      const opts = lang === "en" ? q.options_en : q.options_hi;
      for (const opt of opts) {
        const optCid = optMap[opt];
        record(optCid ? checkClip(optCid, teacher) : { ok: false, reason: `missing_option_audio(${opt})`, clipId: `opt:${opt}` });
      }
      // Smart Board check
      checks++;
      totalChecks++;
      const entry = sbMap.get(q.question_id);
      if (entry && entry.board_template && entry.options_hi.includes(entry.correct_answer)) {
        passed++;
        totalPassed++;
      } else {
        totalFailed++;
        fails.push(`smartboard_q_${q.question_id}:invalid_mapping`);
      }
    }

    for (const c of [...sysClips, ...countClips, ...touchClips]) {
      record(checkClip(c, teacher));
    }

    summaryRows.push({
      teacher: teacher.id,
      lang,
      glbOk,
      checks,
      passed,
      failed: fails.length,
      passPct: Math.round((passed / checks) * 100),
      mayaClips: mayaCount,
      sampleFailures: fails.slice(0, 8),
    });
  }
}

const md = `# Brutal Offline QA Report (All 4 Teachers × 2 Languages × 256 Questions)

- **Generated:** ${new Date().toISOString()}
- **Total Exhaustive Checks Executed:** **${totalChecks}**
- **Passed:** **${totalPassed}** (${Math.round((totalPassed / totalChecks) * 100)}%)
- **Failed:** **${totalFailed}**

## Per-Teacher & Language Matrix
| Teacher | Lang | 3D GLB | Pass % | Passed / Total | Maya 2 Clips | Remaining Failures |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
${summaryRows
  .map(
    (r) =>
      `| \`${r.teacher}\` | \`${r.lang}\` | ${r.glbOk ? "OK" : "MISSING"} | **${r.passPct}%** | ${r.passed} / ${r.checks} | ${r.mayaClips} | ${r.failed === 0 ? "0 (Clean!)" : `${r.failed} (${r.sampleFailures.slice(0, 4).join(", ")})`} |`
  )
  .join("\n")}

## Failure Breakdown
${Object.entries(failureBuckets).length === 0 ? "- **ZERO FAILURES!**" : Object.entries(failureBuckets).map(([k, v]) => `- \`${k}\`: **${v}**`).join("\n")}
`;

fs.writeFileSync(path.join(ROOT, "docs/BRUTAL_QA_REPORT.md"), md, "utf8");
console.log(JSON.stringify({ totalChecks, totalPassed, totalFailed, passPct: Math.round((totalPassed / totalChecks) * 100), summaryRows }, null, 2));
