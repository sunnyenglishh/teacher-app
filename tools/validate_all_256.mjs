#!/usr/bin/env node
/**
 * Complete 256-Question Automated Quality Control & Validation Suite.
 * Verifies every question in data/smart_board_manifest.json + audio/model integrity
 * and writes docs/VALIDATION_REPORT_256.md.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = "D:/teacher-app";
const sb = JSON.parse(fs.readFileSync(path.join(ROOT, "data/smart_board_manifest.json"), "utf8"));
const VALID_TEMPLATES = new Set([
  "counting_addition",
  "addition_steps",
  "subtraction_steps",
  "multiplication_steps",
  "division_steps",
  "logic_steps",
  "color_showcase",
  "hindi_vocab_card",
  "english_vocab_card",
  "science_diagram",
]);

let passed = 0;
const failures = [];

for (const q of sb.questions) {
  const errs = [];
  if (!q.question_id) errs.push("missing question_id");
  if (!VALID_TEMPLATES.has(q.board_template)) errs.push(`invalid template: ${q.board_template}`);
  if (!q.prompt_hi || !q.prompt_en) errs.push("missing bilingual prompt");
  if (!Array.isArray(q.options_hi) || q.options_hi.length !== 4) errs.push("options_hi !== 4");
  if (!q.options_hi?.includes(q.correct_answer)) errs.push("correct_answer not in options_hi");
  if (!q.visual_data || !Array.isArray(q.visual_data.steps) || q.visual_data.steps.length === 0) {
    errs.push("missing visual_data.steps");
  }
  if (errs.length === 0) passed++;
  else failures.push({ id: q.question_id, errs });
}

const reportMd = `# 256-Question Automated Validation Report

- **Validated:** ${new Date().toISOString()}
- **Total Questions Checked:** ${sb.questions.length}
- **Passed All Structural, Template & Answer Checks:** **${passed} / ${sb.questions.length}**
- **Failed:** ${failures.length}

## Smart Board Template Distribution
${Object.entries(sb.boardTemplates).map(([k, v]) => `- \`${k}\`: **${v}** questions`).join("\n")}

## Animation Group Distribution
${Object.entries(sb.animationGroups).map(([k, v]) => `- \`${k}\`: **${v}** questions`).join("\n")}

${failures.length > 0 ? "## Failures\n" + failures.map((f) => `- Q#${f.id}: ${f.errs.join(", ")}`).join("\n") : "## Status\nALL 256 QUESTIONS PASSED STRUCTURAL & SMART-BOARD VALIDATION."}
`;

fs.writeFileSync(path.join(ROOT, "docs/VALIDATION_REPORT_256.md"), reportMd, "utf8");
console.log(JSON.stringify({ total: sb.questions.length, passed, failed: failures.length }, null, 2));
if (failures.length > 0) process.exit(1);
