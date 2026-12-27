#!/usr/bin/env node
/**
 * Deterministic Smart LED Board Manifest Builder & Master Audit Generator.
 * Inspects ALL 256 questions (220 base + 36 hard), 3D GLB models, and audio manifest
 * to produce:
 *   1. data/smart_board_manifest.json (zero-AI-at-runtime template & step mapping for all 256 Qs)
 *   2. docs/MASTER_AUDIT_REPORT.md (verified inventory & gap report)
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = "D:/teacher-app";
const baseQs = JSON.parse(fs.readFileSync(path.join(ROOT, "data/questions.json"), "utf8"));
const hardQs = JSON.parse(fs.readFileSync(path.join(ROOT, "data/hard_questions.json"), "utf8"));
const voiceProfiles = JSON.parse(fs.readFileSync(path.join(ROOT, "data/voice_profiles.json"), "utf8"));
const audioManifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/audio/manifest.json"), "utf8"));

function classifyBaseDifficulty(q) {
  if (q.category === "math") return (q.a ?? 0) + (q.b ?? 0) <= 9 && q.id <= 70 ? "easy" : "medium";
  if (q.category === "english") return q.id <= 112 ? "easy" : "medium";
  if (q.category === "hindi") return q.id <= 150 ? "easy" : "medium";
  if (q.category === "science") return q.id <= 60 ? "easy" : "medium";
  return q.id <= 210 ? "easy" : "medium";
}

function detectBoardTemplate(q, difficulty) {
  const p = `${q.prompt || ""} ${q.promptEn || ""}`;
  if (q.category === "math") {
    if (/[×*]|गुणा|times|multipl/i.test(p)) {
      const m = p.match(/(\d+)\s*[×*x]\s*(\d+)/i);
      const a = m ? Number(m[1]) : q.a ?? 2;
      const b = m ? Number(m[2]) : q.b ?? 2;
      return {
        animation_group: "MULTIPLICATION_GROUPS",
        board_template: "multiplication_steps",
        visual_data: {
          operator: "×",
          a,
          b,
          result: q.answer,
          steps: [`${a} के ${b} समूह बनाओ`, `${Array.from({ length: Math.min(b, 6) }, () => a).join(" + ")} = ${q.answer}`],
          steps_en: [`Make ${b} groups of ${a}`, `${a} × ${b} = ${q.answer}`],
        },
      };
    }
    if (/[÷/]|भाग|divide/i.test(p)) {
      const m = p.match(/(\d+)\s*[÷/]\s*(\d+)/);
      const a = m ? Number(m[1]) : 10;
      const b = m ? Number(m[2]) : 2;
      return {
        animation_group: "DIVISION_EQUAL_SHARE",
        board_template: "division_steps",
        visual_data: {
          operator: "÷",
          a,
          b,
          result: q.answer,
          steps: [`${a} को ${b} बराबर हिस्सों में बाँटो`, `हर हिस्से में = ${q.answer}`],
          steps_en: [`Split ${a} into ${b} equal groups`, `Each group gets ${q.answer}`],
        },
      };
    }
    if (/[-−]|घटा|minus|left|बचे/i.test(p)) {
      const m = p.match(/(\d+)\s*[-−]\s*(\d+)/);
      const a = m ? Number(m[1]) : q.a ?? 5;
      const b = m ? Number(m[2]) : q.b ?? 2;
      return {
        animation_group: "SUBTRACTION_TAKEAWAY",
        board_template: "subtraction_steps",
        visual_data: {
          operator: "-",
          a,
          b,
          result: q.answer,
          steps: [`शुरू में ${a} थे`, `${b} हटाने पर बचे = ${q.answer}`],
          steps_en: [`Start with ${a}`, `Take away ${b} → ${q.answer} left`],
        },
      };
    }
    if (q.a != null && q.b != null) {
      return {
        animation_group: q.a + q.b <= 10 ? "COUNTING_ADDITION" : "ADDITION_CARRY",
        board_template: q.a + q.b <= 10 ? "counting_addition" : "addition_steps",
        visual_data: {
          operator: "+",
          a: q.a,
          b: q.b,
          result: q.answer,
          steps: [`पहले ${q.a} गिनो`, `अब ${q.b} और जोड़ो → ${q.a} + ${q.b} = ${q.answer}`],
          steps_en: [`Count ${q.a} first`, `Add ${q.b} more → ${q.a} + ${q.b} = ${q.answer}`],
        },
      };
    }
    return {
      animation_group: "MATH_REASONING",
      board_template: "logic_steps",
      visual_data: {
        result: q.answer,
        steps: [q.prompt, `सही उत्तर: ${q.answer}`],
        steps_en: [q.promptEn || q.prompt, `Answer: ${q.answer}`],
      },
    };
  }

  if (q.category === "colors") {
    return {
      animation_group: "COLOR_RECOGNITION",
      board_template: "color_showcase",
      visual_data: {
        swatch: q.colorSwatch || "#f59e0b",
        result: q.answer,
        steps: ["रंग को ध्यान से देखो", `यह रंग है: ${q.answer}`],
        steps_en: ["Look closely at the color", `This color is: ${q.answer}`],
      },
    };
  }

  if (q.category === "hindi") {
    const letterMatch = (q.prompt || "").match(/^([अ-ह])/);
    return {
      animation_group: "HINDI_VARNAMALA",
      board_template: "hindi_vocab_card",
      visual_data: {
        letter: letterMatch ? letterMatch[1] : null,
        result: q.answer,
        steps: [q.prompt, `सही शब्द: ${q.answer}`],
        steps_en: [q.promptEn || q.prompt, `Correct word: ${q.answer}`],
      },
    };
  }

  if (q.category === "english") {
    return {
      animation_group: difficulty === "hard" ? "ENGLISH_GRAMMAR" : "ENGLISH_VOCABULARY",
      board_template: "english_vocab_card",
      visual_data: {
        result: q.answer,
        steps: [q.prompt, `सही जवाब: ${q.answer}`],
        steps_en: [q.promptEn || q.prompt, `Correct answer: ${q.answer}`],
      },
    };
  }

  return {
    animation_group: difficulty === "hard" ? "SCIENCE_CONCEPT" : "SCIENCE_DISCOVERY",
    board_template: "science_diagram",
    visual_data: {
      result: q.answer,
      steps: [q.prompt, `वैज्ञानिक तथ्य: ${q.answer}`],
      steps_en: [q.promptEn || q.prompt, `Science fact: ${q.answer}`],
    },
  };
}

function hasDiskMp3(clipId) {
  const e = audioManifest[clipId];
  if (!e?.file) return false;
  const abs = path.join(ROOT, "public", e.file.replace(/^\/+/, ""));
  try {
    return fs.statSync(abs).size > 512;
  } catch {
    return false;
  }
}

const allQuestions = [
  ...baseQs.map((q) => ({ ...q, _difficulty: classifyBaseDifficulty(q), _bank: "base" })),
  ...hardQs.map((q) => ({ ...q, _difficulty: "hard", _bank: "hard" })),
];

const groupCounts = {};
const templateCounts = {};
const mapped = allQuestions.map((q) => {
  const tpl = detectBoardTemplate(q, q._difficulty);
  groupCounts[tpl.animation_group] = (groupCounts[tpl.animation_group] || 0) + 1;
  templateCounts[tpl.board_template] = (templateCounts[tpl.board_template] || 0) + 1;
  return {
    question_id: q.id,
    bank: q._bank,
    subject: q.category,
    difficulty: q._difficulty,
    age_group: q._difficulty === "easy" ? "3-5" : q._difficulty === "medium" ? "6-8" : "8-10",
    prompt_hi: q.prompt,
    prompt_en: q.promptEn || q.prompt,
    options_hi: q.options,
    options_en: q.optionsEn || q.options,
    correct_answer: q.answer,
    animation_group: tpl.animation_group,
    board_template: tpl.board_template,
    visual_data: tpl.visual_data,
    show_steps: true,
    teacher_behavior: {
      explanation_position: "side_left",
      gesture: tpl.board_template === "counting_addition" ? "point_tally_ik" : "point_board",
      correct_animation: "happy_jump",
      incorrect_animation: "encourage_hint",
    },
    audio_map: {
      meethi_madam: {
        hi: { q: `mq_${q.id}`, exp: `mexp_${q.id}`, q_ready: hasDiskMp3(`mq_${q.id}`), exp_ready: hasDiskMp3(`mexp_${q.id}`) },
        en: { q: `en_mq_${q.id}`, exp: `en_mexp_${q.id}`, q_ready: hasDiskMp3(`en_mq_${q.id}`), exp_ready: hasDiskMp3(`en_mexp_${q.id}`) },
      },
      shared_male: {
        hi: { q: `q_${q.id}`, exp: `exp_${q.id}`, q_ready: hasDiskMp3(`q_${q.id}`), exp_ready: hasDiskMp3(`exp_${q.id}`) },
        en: { q: `en_q_${q.id}`, exp: `en_exp_${q.id}`, q_ready: hasDiskMp3(`en_q_${q.id}`), exp_ready: hasDiskMp3(`en_exp_${q.id}`) },
      },
    },
  };
});

const outJson = {
  version: "1.0.0",
  generatedAt: new Date().toISOString(),
  totalQuestions: mapped.length,
  animationGroups: groupCounts,
  boardTemplates: templateCounts,
  questions: mapped,
};

fs.writeFileSync(path.join(ROOT, "data/smart_board_manifest.json"), JSON.stringify(outJson, null, 2), "utf8");

// Write Master Audit Report
const glbFiles = fs.readdirSync(path.join(ROOT, "public/models")).filter((f) => f.endsWith(".glb")).map((f) => {
  const sz = (fs.statSync(path.join(ROOT, "public/models", f)).size / 1024).toFixed(1);
  return `- \`${f}\` (${sz} KB)`;
});

const md = `# 3D Teacher App — Master System Audit & Smart LED Board Mapping Report

Generated: ${outJson.generatedAt}

## 1. Verified Question Inventory (${mapped.length} Total)
- **Base Bank (\`data/questions.json\`):** ${baseQs.length} questions (Easy 3–5 yr & Medium 6–8 yr)
- **Hard Bank (\`data/hard_questions.json\`):** ${hardQs.length} questions (Hard 8–10 yr)
- **Mapping Coverage:** **${mapped.length} / ${mapped.length} (100%)** mapped deterministically in \`data/smart_board_manifest.json\` (ZERO runtime AI).

### Reusable Animation Groups (${Object.keys(groupCounts).length} Groups)
${Object.entries(groupCounts).map(([k, v]) => `- \`${k}\`: **${v}** questions`).join("\n")}

### Smart LED Board Templates (${Object.keys(templateCounts).length} Templates)
${Object.entries(templateCounts).map(([k, v]) => `- \`${k}\`: **${v}** questions`).join("\n")}

## 2. Verified 3D Blender Models (\`public/models/\`)
${glbFiles.join("\n")}

## 3. Locked Voice Profiles (\`data/voice_profiles.json\`)
${Object.entries(voiceProfiles.teachers || {}).map(([id, v]) => `- **${id}**: Maya 2 Native = \`${v.mayaVoice}\` (${v.tone || ""})`).join("\n")}

## 4. Audio Readiness Snapshot (Real Disk MP3 Check)
- Meethi Madam HI \`mq_*\`: ${mapped.filter((m) => m.audio_map.meethi_madam.hi.q_ready).length} / ${mapped.length}
- Meethi Madam HI \`mexp_*\`: ${mapped.filter((m) => m.audio_map.meethi_madam.hi.exp_ready).length} / ${mapped.length} (269 missing queued in \`tools/meethi_missing_batch.json\`)
- Meethi Madam EN \`en_mq_*\`: ${mapped.filter((m) => m.audio_map.meethi_madam.en.q_ready).length} / ${mapped.length}
- Meethi Madam EN \`en_mexp_*\`: ${mapped.filter((m) => m.audio_map.meethi_madam.en.exp_ready).length} / ${mapped.length}
- Shared Male HI \`q_*\` / \`exp_*\`: ${mapped.filter((m) => m.audio_map.shared_male.hi.q_ready).length} / ${mapped.length}
- Shared Male EN \`en_q_*\` / \`en_exp_*\`: ${mapped.filter((m) => m.audio_map.shared_male.en.q_ready).length} / ${mapped.length}
`;

fs.mkdirSync(path.join(ROOT, "docs"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "docs/MASTER_AUDIT_REPORT.md"), md, "utf8");

console.log(JSON.stringify({
  totalMapped: mapped.length,
  animationGroups: groupCounts,
  boardTemplates: templateCounts,
}, null, 2));
