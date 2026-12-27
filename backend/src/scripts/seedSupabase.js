import "dotenv/config";
import { getSupabase } from "../config/supabase.js";
import { dataLoader } from "../services/dataLoader.js";

function classifyBaseDifficulty(q) {
  if (q.category === "math") return (q.a ?? 0) + (q.b ?? 0) <= 9 && q.id <= 70 ? "easy" : "medium";
  if (q.category === "english") return q.id <= 112 ? "easy" : "medium";
  if (q.category === "hindi") return q.id <= 150 ? "easy" : "medium";
  if (q.category === "science") return q.id <= 60 ? "easy" : "medium";
  return q.id <= 210 ? "easy" : "medium";
}

async function upsertInBatches(supabase, table, rows, chunkSize = 250) {
  for (let i = 0; i < rows.length; i += chunkSize) {
    const batch = rows.slice(i, i + chunkSize);
    const { error } = await supabase.from(table).upsert(batch, { onConflict: "id" });
    if (error) throw new Error(`${table} batch ${i}..${i + batch.length}: ${error.message}`);
  }
}

async function seed() {
  const supabase = getSupabase();
  if (!supabase) {
    console.error("ERROR: Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env first.");
    process.exit(1);
  }

  // 1. Teachers (all 5 from Character Bible)
  const voiceTeachers = dataLoader.voiceProfiles?.teachers ?? {};
  const ids = Array.from(new Set([...Object.keys(voiceTeachers), ...Object.keys(dataLoader.teachers)]));
  const teacherRows = ids.map((id) => {
    const t = dataLoader.teachers[id] ?? {};
    const v = voiceTeachers[id] ?? {};
    return {
      id,
      name: t.name ?? v.name ?? id,
      name_en: t.nameEn ?? v.nameEn ?? id,
      subtitle: t.subtitle ?? v.tone ?? "",
      pointer: t.pointer ?? null,
      catchphrase: t.catchphrase ?? null,
      maya_voice: v.mayaVoice ?? t.voice?.mayaVoice ?? "Ahana",
      alternate_voice: v.alternateVoice ?? t.voice?.alternateVoice ?? null,
      has_3d_model: id !== "gappu_robot",
      states: t.states ?? {},
    };
  });
  await upsertInBatches(supabase, "teachers", teacherRows, 50);
  console.log(`[seed] Uploaded ${teacherRows.length} teachers`);

  // 2. Questions (220 base + 36 hard = 256)
  const questionRows = [
    ...dataLoader.questions.map((q) => ({
      id: q.id,
      category: q.category,
      difficulty: classifyBaseDifficulty(q),
      prompt: q.prompt,
      prompt_en: q.promptEn ?? "",
      options: q.options,
      options_en: q.optionsEn ?? [],
      answer: q.answer,
      color_swatch: q.colorSwatch ?? null,
      a: q.a ?? null,
      b: q.b ?? null,
    })),
    ...dataLoader.hardQuestions.map((q) => ({
      id: q.id,
      category: q.category,
      difficulty: "hard",
      prompt: q.prompt,
      prompt_en: q.promptEn ?? "",
      options: q.options,
      options_en: q.optionsEn ?? [],
      answer: q.answer,
      color_swatch: q.colorSwatch ?? null,
      a: q.a ?? null,
      b: q.b ?? null,
    })),
  ];
  await upsertInBatches(supabase, "questions", questionRows, 200);
  console.log(`[seed] Uploaded ${questionRows.length} questions`);

  // 3. Audio Clips Manifest (all 3,574 entries with real lipsync flag)
  const audioRows = Object.entries(dataLoader.manifest).map(([id, entry]) => {
    const lang = id.startsWith("en_") ? "en" : "hi";
    const teacher =
      id.includes("meethi") || id.startsWith("mq_") || id.startsWith("en_mq_") || id.startsWith("en_mexp_")
        ? "meethi_madam"
        : id.includes("danda")
          ? "danda_sir"
          : id.includes("arya")
            ? "aryabhata"
            : "shared";
    return {
      id,
      file: entry.file,
      opus: entry.opus ?? null,
      text: entry.text ?? "",
      voice: entry.voice ?? null,
      lang: entry.lang ?? lang,
      model: entry.model ?? null,
      teacher: entry.teacher ?? teacher,
      duration: typeof entry.duration === "number" ? entry.duration : null,
      has_rhubarb: dataLoader.existingLipsync.has(id),
    };
  });
  await upsertInBatches(supabase, "audio_clips", audioRows, 300);
  console.log(`[seed] Uploaded ${audioRows.length} audio clip entries to Supabase!`);
}

seed().catch((err) => {
  console.error("[seed] Failed:", err.message);
  process.exit(1);
});
