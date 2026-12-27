import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { ENV } from "../config/env.js";
import { dataLoader } from "../services/dataLoader.js";

const { Client } = pg;

function classifyBaseDifficulty(q) {
  if (q.category === "math") {
    return (q.a ?? 0) + (q.b ?? 0) <= 9 && q.id <= 70 ? "easy" : "medium";
  }
  if (q.category === "english") return q.id <= 112 ? "easy" : "medium";
  if (q.category === "hindi") return q.id <= 150 ? "easy" : "medium";
  if (q.category === "science") return q.id <= 60 ? "easy" : "medium";
  return q.id <= 210 ? "easy" : "medium";
}

function inferTeacher(clipId) {
  if (/^(en_)?(mq_|mexp_|mcount_|meethi_)/.test(clipId)) return "meethi_madam";
  if (/^(en_)?(aryabhata_|aq_)/.test(clipId)) return "aryabhata";
  if (/^(en_)?(danda_|jadu_)/.test(clipId)) return "danda_sir";
  if (/^(en_)?(scientist_|intro$)/.test(clipId)) return "scientist";
  return "shared";
}

async function connectWorkingClient() {
  const explicit = process.env.DATABASE_URL;
  const pw = process.env.SUPABASE_DB_PASSWORD || "";
  const ref = (ENV.SUPABASE_URL || "").match(/https:\/\/([a-z0-9]+)\.supabase\.co/i)?.[1] || "";

  const candidates = [];
  if (explicit) candidates.push(explicit);
  if (pw && ref) {
    candidates.push(
      `postgresql://postgres.${ref}:${encodeURIComponent(pw)}@aws-0-ap-south-1.pooler.supabase.com:6543/postgres`,
      `postgresql://postgres.${ref}:${encodeURIComponent(pw)}@aws-0-ap-south-1.pooler.supabase.com:5432/postgres`,
      `postgresql://postgres.${ref}:${encodeURIComponent(pw)}@aws-1-ap-south-1.pooler.supabase.com:6543/postgres`,
      `postgresql://postgres.${ref}:${encodeURIComponent(pw)}@aws-1-ap-south-1.pooler.supabase.com:5432/postgres`,
      `postgresql://postgres:${encodeURIComponent(pw)}@db.${ref}.supabase.co:5432/postgres`
    );
  }

  for (const url of candidates) {
    const client = new Client({
      connectionString: url,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 6000,
    });
    try {
      await client.connect();
      return { client, url };
    } catch (err) {
      console.warn(`[seedPg] skipped ${url.split("@")[1]}: ${err.message}`);
    }
  }
  throw new Error("Could not connect to any Supabase PostgreSQL endpoint. Check DATABASE_URL or SUPABASE_DB_PASSWORD.");
}

async function main() {
  const { client, url } = await connectWorkingClient();
  console.log(`[seedPg] Connected to ${url.split("@")[1]}`);

  // 1. Teachers (non-destructive upsert)
  const profiles = dataLoader.voiceProfiles?.characters ?? {};
  const teachers = [
    { id: "meethi_madam", name: "मीठी मैडम", name_en: "Meethi Madam", has_3d_model: true },
    { id: "scientist", name: "वैज्ञानिक अंकल", name_en: "Scientist Uncle", has_3d_model: true },
    { id: "aryabhata", name: "आर्यभट्ट जी", name_en: "Aryabhata Ji", has_3d_model: true },
    { id: "danda_sir", name: "जादू सर", name_en: "Jadu Sir", has_3d_model: true },
    { id: "gappu_robot", name: "गप्पू रोबोट", name_en: "Gappu Robot", has_3d_model: false },
  ];

  for (const t of teachers) {
    const bible = dataLoader.teachers[t.id] ?? {};
    const prof = profiles[t.id] ?? {};
    await client.query(
      `insert into public.teachers (id, name, name_en, subtitle, pointer, catchphrase, maya_voice, alternate_voice, has_3d_model, states, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,now())
       on conflict (id) do update set
         name = excluded.name,
         name_en = excluded.name_en,
         subtitle = excluded.subtitle,
         pointer = excluded.pointer,
         catchphrase = excluded.catchphrase,
         maya_voice = excluded.maya_voice,
         alternate_voice = excluded.alternate_voice,
         has_3d_model = excluded.has_3d_model,
         states = excluded.states,
         updated_at = now()`,
      [
        t.id,
        t.name,
        t.name_en,
        bible.subtitle ?? "",
        bible.pointer ?? null,
        bible.catchphrase ?? null,
        prof.mayaVoice ?? bible.voice ?? "Ahana",
        prof.alternateVoice ?? null,
        t.has_3d_model,
        JSON.stringify(bible.states ?? {}),
      ]
    );
  }
  console.log(`[seedPg] Upserted ${teachers.length} teachers`);

  // 2. Questions (220 base + 36 hard = 256, non-destructive upsert)
  const allQuestions = [
    ...dataLoader.questions.map((q) => ({ ...q, _diff: classifyBaseDifficulty(q) })),
    ...dataLoader.hardQuestions.map((q) => ({ ...q, _diff: "hard" })),
  ];

  await client.query("begin");
  for (const q of allQuestions) {
    await client.query(
      `insert into public.questions (id, category, difficulty, prompt, prompt_en, options, options_en, answer, color_swatch, a, b, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now())
       on conflict (id) do update set
         category = excluded.category,
         difficulty = excluded.difficulty,
         prompt = excluded.prompt,
         prompt_en = excluded.prompt_en,
         options = excluded.options,
         options_en = excluded.options_en,
         answer = excluded.answer,
         color_swatch = excluded.color_swatch,
         a = excluded.a,
         b = excluded.b,
         updated_at = now()`,
      [
        q.id,
        q.category,
        q._diff,
        q.prompt,
        q.promptEn ?? q.prompt,
        JSON.stringify(q.options ?? []),
        JSON.stringify(q.optionsEn ?? q.options ?? []),
        q.answer,
        q.colorSwatch ?? null,
        q.a ?? null,
        q.b ?? null,
      ]
    );
  }
  await client.query("commit");
  console.log(`[seedPg] Upserted ${allQuestions.length} questions`);

  // 3. Audio Clips (3,574 rows in fast multi-row batches of 200)
  const rawManifest = dataLoader.manifest?.clips ?? dataLoader.manifest ?? {};
  const clipEntries = Object.entries(rawManifest).filter(([, v]) => v && typeof v === "object");
  const batchSize = 200;
  for (let i = 0; i < clipEntries.length; i += batchSize) {
    const slice = clipEntries.slice(i, i + batchSize);
    const values = [];
    const placeholders = [];
    slice.forEach(([id, c], idx) => {
      const base = idx * 10;
      placeholders.push(
        `($${base + 1},$${base + 2},$${base + 3},$${base + 4},$${base + 5},$${base + 6},$${base + 7},$${base + 8},$${base + 9},$${base + 10},now())`
      );
      values.push(
        id,
        c.file ?? `/audio/${id}.mp3`,
        c.opus ?? null,
        c.text ?? "",
        c.voice ?? null,
        c.lang ?? (id.startsWith("en_") ? "en" : "hi"),
        c.model ?? null,
        inferTeacher(id),
        typeof c.duration === "number" ? c.duration : null,
        Boolean(dataLoader.lipsyncIds?.has(id))
      );
    });
    await client.query(
      `insert into public.audio_clips (id, file, opus, text, voice, lang, model, teacher, duration, has_rhubarb, updated_at)
       values ${placeholders.join(",")}
       on conflict (id) do update set
         file = excluded.file,
         opus = excluded.opus,
         text = excluded.text,
         voice = excluded.voice,
         lang = excluded.lang,
         model = excluded.model,
         teacher = excluded.teacher,
         duration = excluded.duration,
         has_rhubarb = excluded.has_rhubarb,
         updated_at = now()`,
      values
    );
  }
  console.log(`[seedPg] Upserted ${clipEntries.length} audio_clips`);

  // Verify final row counts from Postgres
  const counts = await client.query(`
    select
      (select count(*)::int from public.teachers) as teachers,
      (select count(*)::int from public.questions) as questions,
      (select count(*)::int from public.audio_clips) as audio_clips,
      (select count(*)::int from public.child_progress) as child_progress
  `);
  console.log("[seedPg] VERIFIED SUPABASE COUNTS:", counts.rows[0]);
  await client.end();
}

main().catch((err) => {
  console.error("[seedPg] FAILED:", err.message);
  process.exit(1);
});
