import fs from "node:fs";
import { getPgPool } from "../config/pgPool.js";

const pool = getPgPool();
if (!pool) {
  console.error("NO PG POOL — check backend/.env DATABASE_URL");
  process.exit(1);
}

const allHard = JSON.parse(fs.readFileSync("D:/teacher-app/data/hard_questions.json", "utf8"));
const target = allHard.filter((q) => q.id >= 8037 && q.id <= 8056);

const sql = `
  insert into public.questions
    (id, category, difficulty, prompt, prompt_en, options, options_en, answer, a, b, updated_at)
  values
    ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now())
  on conflict (id) do update set
    category = excluded.category,
    difficulty = excluded.difficulty,
    prompt = excluded.prompt,
    prompt_en = excluded.prompt_en,
    options = excluded.options,
    options_en = excluded.options_en,
    answer = excluded.answer,
    a = excluded.a,
    b = excluded.b,
    updated_at = now()
`;

for (const q of target) {
  await pool.query(sql, [
    q.id,
    q.category || "math",
    "hard",
    q.prompt,
    q.promptEn || q.prompt,
    JSON.stringify(q.options),
    JSON.stringify(q.optionsEn || q.options),
    q.answer,
    q.a ?? null,
    q.b ?? null,
  ]);
}

const check = await pool.query("select count(*)::int as c from public.questions where id between 8037 and 8056");
const tot = await pool.query("select count(*)::int as c from public.questions");
console.log("UPSERTED 8037..8056:", check.rows[0].c, "| TOTAL QUESTIONS IN SUPABASE:", tot.rows[0].c);
await pool.end();
