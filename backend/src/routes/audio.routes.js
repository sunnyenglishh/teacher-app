import fs from "node:fs";
import path from "node:path";
import { ENV } from "../config/env.js";
import { dataLoader } from "../services/dataLoader.js";

function hasRealDiskMp3(entry) {
  if (!entry || !entry.file) return false;
  const rel = String(entry.file).replace(/^\/+/, "");
  const abs = path.join(ENV.PUBLIC_DIR, rel);
  try {
    const st = fs.statSync(abs);
    return st.isFile() && st.size > 512;
  } catch {
    return false;
  }
}

function isMayaLockedVoice(entry, lockedVoice) {
  if (!entry || !lockedVoice) return false;
  const v = String(entry.voice || "").toLowerCase();
  const m = String(entry.model || entry.engine || "").toLowerCase();
  return v.includes(lockedVoice.toLowerCase()) && m.includes("maya");
}

/**
 * Sliced per-teacher, per-language audio manifest endpoint.
 * Sends ONLY the requested clip IDs (or teacher/lang subset) instead of the full 722 KB manifest,
 * and ONLY attaches `rhubarb` when the JSON file actually exists on disk (ZERO 404 storms!).
 */
export function handleAudioManifestRoute(url) {
  const teacher = url.searchParams.get("teacher") || "meethi_madam";
  const lang = url.searchParams.get("lang") || "hi";
  const idsParam = url.searchParams.get("ids");

  const full = dataLoader.manifest;
  const sliced = {};
  const missing = [];

  if (idsParam) {
    for (const id of idsParam.split(",").map((s) => s.trim()).filter(Boolean)) {
      const entry = full[id];
      if (!entry || !hasRealDiskMp3(entry)) {
        missing.push(id);
        continue;
      }
      sliced[id] = {
        ...entry,
        rhubarb: dataLoader.existingLipsync.has(id) ? `/audio/lipsync/${id}.json` : null,
      };
    }
  } else {
    const isMeethi = teacher === "meethi_madam";
    for (const [id, entry] of Object.entries(full)) {
      const isEn = id.startsWith("en_");
      if (lang === "en" && !isEn) continue;
      if (lang === "hi" && isEn) continue;
      if (isMeethi && (id.startsWith("danda_") || id.startsWith("arya_"))) continue;
      if (!isMeethi && (id.startsWith("meethi_") || id.startsWith("mq_") || id.startsWith("mexp_"))) continue;
      if (!hasRealDiskMp3(entry)) continue;

      sliced[id] = {
        ...entry,
        rhubarb: dataLoader.existingLipsync.has(id) ? `/audio/lipsync/${id}.json` : null,
      };
    }
  }

  return {
    status: 200,
    body: {
      ok: true,
      stage: "audio_manifest_ready",
      teacher,
      lang,
      clipCount: Object.keys(sliced).length,
      missing,
      clips: sliced,
    },
  };
}

function readJsonFresh(absPath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(absPath, "utf8"));
  } catch {
    return fallback;
  }
}

/**
 * Strict, 100% Honest Voice Coverage & Real-Disk MP3 Audit endpoint:
 * - Reads manifest.json, voice_profiles.json, and option audio maps fresh from disk (no stale cache!).
 * - Verifies actual non-empty .mp3 files on disk.
 * - Counts EXACT mismatched-voice clips (wrong voice or legacy non-Maya engine).
 * - Audits EVERY question option (e.g. catches missing Hard Math numbers like 42, 39, 45, 36!).
 */
export function handleAudioAuditRoute(url) {
  const teacher = url.searchParams.get("teacher") || "meethi_madam";
  const lang = url.searchParams.get("lang") || "hi";
  const manifestPath = path.join(ENV.PUBLIC_DIR, "audio", "manifest.json");
  const rootDataDir = path.resolve(ENV.PUBLIC_DIR, "..", "data");
  const m = readJsonFresh(manifestPath, dataLoader.manifest);
  const voiceProfiles = readJsonFresh(path.join(rootDataDir, "voice_profiles.json"), dataLoader.voiceProfiles);
  const allQs = dataLoader.getAllQuestions();
  const voiceProfile = voiceProfiles?.teachers?.[teacher] ?? null;
  const lockedVoice = voiceProfile?.mayaVoice ?? (teacher === "meethi_madam" ? "Ahana" : "Satvik");

  const mismatchedSample = [];
  let totalMismatched = 0;

  const checkIds = (ids) => {
    let present = 0;
    let mayaNative = 0;
    let mismatched = 0;
    const missing = [];
    for (const id of ids) {
      const entry = m[id];
      if (entry && hasRealDiskMp3(entry)) {
        present++;
        if (isMayaLockedVoice(entry, lockedVoice)) {
          mayaNative++;
        } else {
          mismatched++;
          totalMismatched++;
          if (mismatchedSample.length < 15) {
            mismatchedSample.push(`${id} (${entry.voice || entry.engine || "legacy"})`);
          }
        }
      } else {
        missing.push(id);
      }
    }
    return {
      present,
      mayaNative,
      mismatched,
      total: ids.length,
      missingSample: missing.slice(0, 12),
    };
  };

  const isMeethi = teacher === "meethi_madam";
  const qPrefix = lang === "en" ? (isMeethi ? "en_mq_" : "en_q_") : (isMeethi ? "mq_" : "q_");
  const expPrefix = lang === "en" ? (isMeethi ? "en_mexp_" : "en_exp_") : (isMeethi ? "mexp_" : "exp_");
  const countPrefix = lang === "en" ? (isMeethi ? "en_mcount_" : "en_count_") : (isMeethi ? "mcount_" : "count_");

  const dialogueIds =
    lang === "en"
      ? [`en_${teacher}_intro`, `en_${teacher}_happy_1`, `en_${teacher}_wrong_1`, `en_${teacher}_farewell`]
      : isMeethi
        ? ["meethi_intro", "meethi_happy_1", "meethi_wrong_1", "meethi_farewell_1"]
        : teacher === "scientist"
          ? ["intro", "happy_1", "angry_1", "farewell_good"]
          : teacher === "aryabhata"
            ? ["intro_aryabhata", "arya_happy_1", "arya_wrong_1", "farewell_good"]
            : teacher === "gappu_robot"
              ? ["intro", "happy_1", "angry_1", "farewell_good"]
              : ["intro_danda", "danda_happy_1", "danda_wrong_1", "farewell_good"];

  // Real option audio coverage check (catches missing numbers like 42, 39, 45, 36!)
  const optMapFile =
    lang === "en"
      ? isMeethi
        ? "option_audio_map_en.json"
        : "option_audio_map_en_male.json"
      : isMeethi
        ? "option_audio_map_hi_female.json"
        : "option_audio_map.json";
  const optMap = readJsonFresh(path.join(rootDataDir, optMapFile), {});
  const missingOptionLabels = new Set();
  const mappedOptionIds = new Set();
  for (const q of allQs) {
    const arr = lang === "en" ? (q.optionsEn || q.options || []) : (q.options || []);
    for (const label of arr) {
      const key = optMap[label];
      if (!key || !m[key] || !hasRealDiskMp3(m[key])) {
        missingOptionLabels.add(String(label));
      } else {
        mappedOptionIds.add(key);
      }
    }
  }
  const optAudit = checkIds([...mappedOptionIds]);

  const report = {
    questions: checkIds(allQs.map((q) => `${qPrefix}${q.id}`)),
    explanations: checkIds(allQs.map((q) => `${expPrefix}${q.id}`)),
    counting: checkIds(Array.from({ length: 10 }, (_, i) => `${countPrefix}${i + 1}`)),
    dialogues: checkIds(dialogueIds),
    touch: checkIds(["nose", "head", "body"].map((z) => `touch_${teacher}_${z}_${lang}`)),
    options: {
      ...optAudit,
      missingLabelsCount: missingOptionLabels.size,
      missingLabelsSample: [...missingOptionLabels].slice(0, 20),
    },
  };

  const totalRequired =
    report.questions.total +
    report.explanations.total +
    report.counting.total +
    report.dialogues.total +
    report.touch.total;
  const totalPresent =
    report.questions.present +
    report.explanations.present +
    report.counting.present +
    report.dialogues.present +
    report.touch.present;
  const totalMayaNative =
    report.questions.mayaNative +
    report.explanations.mayaNative +
    report.counting.mayaNative +
    report.dialogues.mayaNative +
    report.touch.mayaNative;

  return {
    status: 200,
    body: {
      ok: true,
      teacher,
      lang,
      lockedVoice,
      diskVerified: true,
      readinessPct: totalRequired > 0 ? Math.round((totalPresent / totalRequired) * 100) : 0,
      mayaPct: totalRequired > 0 ? Math.round((totalMayaNative / totalRequired) * 100) : 0,
      totalPresent,
      totalMayaNative,
      totalRequired,
      totalMismatched,
      mismatchedSample,
      missingOptionsCount: missingOptionLabels.size,
      missingOptionsSample: [...missingOptionLabels].slice(0, 20),
      breakdown: report,
    },
  };
}
