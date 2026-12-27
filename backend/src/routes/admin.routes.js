import { getSupabase } from "../config/supabase.js";
import { getPgPool } from "../config/pgPool.js";
import { dataLoader } from "../services/dataLoader.js";
import { progressStore } from "../storage/progressStore.js";

export async function handleAdminListProgress() {
  const children = await progressStore.listAllChildren(100);
  return {
    status: 200,
    body: { ok: true, count: children.length, children },
  };
}

export async function handleAdminCreateQuestion(body) {
  const category = String(body?.category || "math").trim().toLowerCase();
  const difficulty = String(body?.difficulty || "easy").trim().toLowerCase();
  const promptHi = String(body?.promptHi || body?.prompt || "").trim();
  const promptEn = String(body?.promptEn || promptHi).trim();
  const optionsHi = Array.isArray(body?.optionsHi) ? body.optionsHi.map(String) : [];
  const optionsEn = Array.isArray(body?.optionsEn) && body.optionsEn.length === 4
    ? body.optionsEn.map(String)
    : optionsHi;
  const answer = String(body?.answer || "").trim();

  if (!promptHi || optionsHi.length !== 4 || !answer) {
    return {
      status: 400,
      body: { ok: false, error: "promptHi, 4 optionsHi, and answer are required." },
    };
  }

  const allIds = [...dataLoader.questions, ...dataLoader.hardQuestions].map((q) => Number(q.id) || 0);
  const nextId = Number(body?.id) || (Math.max(0, ...allIds) + 1);

  const row = {
    id: nextId,
    category,
    difficulty,
    prompt: promptHi,
    prompt_en: promptEn,
    options: optionsHi,
    options_en: optionsEn,
    answer,
    color_swatch: body?.colorSwatch || null,
    a: body?.a != null ? Number(body.a) : null,
    b: body?.b != null ? Number(body.b) : null,
  };

  const pool = getPgPool();
  const sb = getSupabase();
  let savedTo = "memory-only";
  if (pool) {
    await pool.query(
      `insert into public.questions (id, category, difficulty, prompt, prompt_en, options, options_en, answer, color_swatch, a, b, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now())
       on conflict (id) do update set
         category = excluded.category, difficulty = excluded.difficulty, prompt = excluded.prompt,
         prompt_en = excluded.prompt_en, options = excluded.options, options_en = excluded.options_en,
         answer = excluded.answer, color_swatch = excluded.color_swatch, a = excluded.a, b = excluded.b, updated_at = now()`,
      [row.id, row.category, row.difficulty, row.prompt, row.prompt_en, JSON.stringify(row.options), JSON.stringify(row.options_en), row.answer, row.color_swatch, row.a, row.b]
    );
    savedTo = "supabase-postgres";
  } else if (sb) {
    const { error } = await sb.from("questions").upsert(row, { onConflict: "id" });
    if (error) {
      return { status: 500, body: { ok: false, error: error.message } };
    }
    savedTo = "supabase-postgres";
  }

  const memItem = {
    id: nextId,
    category,
    difficulty,
    prompt: promptHi,
    promptEn,
    options: optionsHi,
    optionsEn,
    answer,
    colorSwatch: row.color_swatch,
    a: row.a,
    b: row.b,
  };
  if (difficulty === "hard") {
    dataLoader.hardQuestions.push(memItem);
  } else {
    dataLoader.questions.push(memItem);
  }

  return {
    status: 201,
    body: {
      ok: true,
      savedTo,
      question: memItem,
    },
  };
}

export async function handleAdminDeleteQuestion(idParam) {
  const id = Number(idParam);
  if (!Number.isFinite(id)) {
    return { status: 400, body: { ok: false, error: "Invalid question id" } };
  }

  const pool = getPgPool();
  const sb = getSupabase();
  let deletedFrom = "memory-only";
  if (pool) {
    await pool.query("delete from public.questions where id = $1", [id]);
    deletedFrom = "supabase-postgres";
  } else if (sb) {
    const { error } = await sb.from("questions").delete().eq("id", id);
    if (error) {
      return { status: 500, body: { ok: false, error: error.message } };
    }
    deletedFrom = "supabase-postgres";
  }

  dataLoader.questions = dataLoader.questions.filter((q) => q.id !== id);
  dataLoader.hardQuestions = dataLoader.hardQuestions.filter((q) => q.id !== id);

  return {
    status: 200,
    body: { ok: true, deletedId: id, deletedFrom },
  };
}

export const MAYA2_VOICE_CATALOG = [
  { id: "Ahana", gender: "female", style: "Warm Kindergarten Teacher (Hindi/English)" },
  { id: "Ananya", gender: "female", style: "Bright Storytelling Female" },
  { id: "Ira", gender: "female", style: "Gentle Friendly Female" },
  { id: "Kavya", gender: "female", style: "Clear Crisp Female" },
  { id: "Ritvik", gender: "male", style: "Energetic Scientist Male" },
  { id: "Siddhant", gender: "male", style: "Wise Calm Mentor Male" },
  { id: "Abhay", gender: "male", style: "Playful Jadu Sir Male" },
  { id: "Nakul", gender: "male", style: "Fun Robot Buddy Male" },
  { id: "Akshat", gender: "male", style: "Clear Bilingual Narrator Male" },
  { id: "Aarav", gender: "male", style: "Cheerful Young Teacher Male" },
];

export async function handleAdminUpdateTeacherVoice(teacherId, body) {
  const voice = String(body?.mayaVoice || "").trim();
  if (!MAYA2_VOICE_CATALOG.some((v) => v.id === voice)) {
    return { status: 400, body: { ok: false, error: `Unknown Maya 2 voice: ${voice}` } };
  }
  const pool = getPgPool();
  const sb = getSupabase();
  let savedTo = "memory-only";
  if (pool) {
    await pool.query("update public.teachers set maya_voice = $1, updated_at = now() where id = $2", [voice, teacherId]);
    savedTo = "supabase-postgres";
  } else if (sb) {
    await sb.from("teachers").update({ maya_voice: voice, updated_at: new Date().toISOString() }).eq("id", teacherId);
    savedTo = "supabase-postgres";
  }
  if (dataLoader.voiceProfiles?.teachers?.[teacherId]) {
    dataLoader.voiceProfiles.teachers[teacherId].mayaVoice = voice;
  }
  return { status: 200, body: { ok: true, teacherId, mayaVoice: voice, savedTo } };
}

export function handleAdminColabBatch(teacherId, url) {
  const voice = url.searchParams.get("voice") || dataLoader.voiceProfiles?.teachers?.[teacherId]?.mayaVoice || "Ahana";
  const allQs = dataLoader.getAllQuestions();
  const isMeethi = teacherId === "meethi_madam";
  const qPrefix = isMeethi ? "mq_" : `${teacherId.slice(0, 1)}q_`;
  const items = allQs.slice(0, 50).map((q) => ({
    id: `${qPrefix}${q.id}`,
    lang: "hi",
    voice,
    text: q.prompt,
  }));
  return { status: 200, body: { ok: true, teacherId, voice, count: items.length, items } };
}
