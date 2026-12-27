import { getSupabase } from "../config/supabase.js";
import { getPgPool } from "../config/pgPool.js";
import { dataLoader } from "../services/dataLoader.js";

function classifyBaseDifficulty(q) {
  if (q.category === "math") {
    return (q.a ?? 0) + (q.b ?? 0) <= 9 && q.id <= 70 ? "easy" : "medium";
  }
  if (q.category === "english") return q.id <= 112 ? "easy" : "medium";
  if (q.category === "hindi") return q.id <= 150 ? "easy" : "medium";
  if (q.category === "science") return q.id <= 60 ? "easy" : "medium";
  return q.id <= 210 ? "easy" : "medium";
}

function formatQuestion(q, difficulty, lang) {
  return {
    id: q.id,
    category: q.category,
    difficulty,
    prompt: lang === "en" ? (q.promptEn ?? q.prompt_en ?? q.prompt ?? q.prompt_hi) : (q.prompt ?? q.prompt_hi),
    options: lang === "en" ? (q.optionsEn ?? q.options_en ?? q.options ?? q.options_hi) : (q.options ?? q.options_hi),
    answer: q.answer,
    colorSwatch: q.colorSwatch ?? q.color_swatch ?? null,
    a: q.a ?? null,
    b: q.b ?? null,
  };
}

export async function handleQuestionsRoute(url) {
  const category = url.searchParams.get("category") || "all";
  const difficulty = url.searchParams.get("difficulty") || "easy";
  const lang = url.searchParams.get("lang") || "hi";
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") || 10)));
  const offset = Math.max(0, Number(url.searchParams.get("offset") || 0));

  const pgPool = getPgPool();
  if (pgPool) {
    try {
      const params = [difficulty];
      let where = "where difficulty = $1";
      if (category !== "all") {
        params.push(category);
        where += ` and category = $${params.length}`;
      }
      const countRes = await pgPool.query(`select count(*)::int as total from public.questions ${where}`, params);
      const total = countRes.rows[0]?.total ?? 0;
      const rowsRes = await pgPool.query(
        `select * from public.questions ${where} order by id asc limit $${params.length + 1} offset $${params.length + 2}`,
        [...params, limit, offset]
      );
      if (rowsRes.rows.length > 0) {
        return {
          status: 200,
          body: {
            ok: true,
            source: "supabase-postgres",
            stage: "questions_ready",
            meta: { category, difficulty, lang, total, offset, limit, returned: rowsRes.rows.length },
            questions: rowsRes.rows.map((q) => formatQuestion(q, difficulty, lang)),
          },
        };
      }
    } catch {
      // Fall through cleanly if DB unreachable
    }
  }

  const sb = getSupabase();
  if (sb) {
    let query = sb
      .from("questions")
      .select("*", { count: "exact" })
      .eq("difficulty", difficulty)
      .order("id", { ascending: true })
      .range(offset, offset + limit - 1);

    if (category !== "all") {
      query = query.eq("category", category);
    }

    const { data, count, error } = await query;
    if (!error && Array.isArray(data) && data.length > 0) {
      return {
        status: 200,
        body: {
          ok: true,
          source: "supabase-postgres",
          stage: "questions_ready",
          meta: { category, difficulty, lang, total: count ?? data.length, offset, limit, returned: data.length },
          questions: data.map((q) => formatQuestion(q, difficulty, lang)),
        },
      };
    }
  }

  let pool =
    difficulty === "hard"
      ? dataLoader.hardQuestions
      : dataLoader.questions.filter((q) => classifyBaseDifficulty(q) === difficulty);

  if (category !== "all") {
    pool = pool.filter((q) => q.category === category);
  }

  const slice = pool.slice(offset, offset + limit).map((q) => formatQuestion(q, difficulty, lang));

  return {
    status: 200,
    body: {
      ok: true,
      source: "local-json",
      stage: "questions_ready",
      meta: { category, difficulty, lang, total: pool.length, offset, limit, returned: slice.length },
      questions: slice,
    },
  };
}
