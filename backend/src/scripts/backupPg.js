import fs from "node:fs";
import path from "node:path";
import { BACKEND_ROOT } from "../config/env.js";
import { getPgPool } from "../config/pgPool.js";

async function main() {
  const pool = getPgPool();
  if (!pool) throw new Error("DATABASE_URL is not set in backend/.env");

  const [teachers, questions, audioClips, childProgress] = await Promise.all([
    pool.query("select * from public.teachers order by id"),
    pool.query("select * from public.questions order by id"),
    pool.query("select * from public.audio_clips order by id"),
    pool.query("select * from public.child_progress order by child_id"),
  ]);

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = path.join(BACKEND_ROOT, "backups");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `supabase_backup_${stamp}.json`);

  fs.writeFileSync(
    outFile,
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        counts: {
          teachers: teachers.rows.length,
          questions: questions.rows.length,
          audio_clips: audioClips.rows.length,
          child_progress: childProgress.rows.length,
        },
        teachers: teachers.rows,
        questions: questions.rows,
        audio_clips: audioClips.rows,
        child_progress: childProgress.rows,
      },
      null,
      2
    ),
    "utf-8"
  );

  console.log(`[backup] Saved full Supabase snapshot -> ${outFile}`);
  await pool.end();
}

main().catch((err) => {
  console.error("[backup] FAILED:", err.message);
  process.exit(1);
});
