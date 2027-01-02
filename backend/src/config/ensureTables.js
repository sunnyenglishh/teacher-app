import { getPgPool } from "./pgPool.js";

const CREATE_CHILD_PROGRESS_SQL = `
CREATE TABLE IF NOT EXISTS public.child_progress (
  child_id text PRIMARY KEY,
  display_name text,
  city text,
  region text,
  country text,
  platform text,
  first_seen_at timestamptz DEFAULT now(),
  last_seen_at timestamptz DEFAULT now(),
  total_answered integer DEFAULT 0,
  total_correct integer DEFAULT 0,
  best_streak integer DEFAULT 0,
  days_played jsonb DEFAULT '[]'::jsonb,
  by_category jsonb DEFAULT '{}'::jsonb,
  stickers jsonb DEFAULT '[]'::jsonb,
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE public.child_progress ADD COLUMN IF NOT EXISTS display_name text;
ALTER TABLE public.child_progress ADD COLUMN IF NOT EXISTS city text;
ALTER TABLE public.child_progress ADD COLUMN IF NOT EXISTS region text;
ALTER TABLE public.child_progress ADD COLUMN IF NOT EXISTS country text;
ALTER TABLE public.child_progress ADD COLUMN IF NOT EXISTS platform text;
ALTER TABLE public.child_progress ADD COLUMN IF NOT EXISTS first_seen_at timestamptz DEFAULT now();
ALTER TABLE public.child_progress ADD COLUMN IF NOT EXISTS last_seen_at timestamptz DEFAULT now()`;

const CREATE_BUG_REPORTS_SQL = `
CREATE TABLE IF NOT EXISTS public.bug_reports (
  id text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  category text NOT NULL,
  message text NOT NULL,
  teacher text DEFAULT 'unknown',
  lang text DEFAULT 'hi',
  question_id text,
  screen text DEFAULT 'unknown',
  app_version text DEFAULT '0.1.0',
  city text,
  region text,
  country text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved'))
);
CREATE INDEX IF NOT EXISTS idx_bug_reports_created_at ON public.bug_reports (created_at DESC);
ALTER TABLE public.bug_reports ENABLE ROW LEVEL SECURITY`;

let tablesReady = false;
let tablesEnsurePromise = null;

function isIgnorableDdlError(err) {
  const code = err?.code;
  // Concurrent CREATE TABLE IF NOT EXISTS can race on pg_type / pg_class.
  return code === "42P07" || code === "23505" || code === "42710";
}

export async function ensureProgressAndReportsTables() {
  const pool = getPgPool();
  if (!pool) return null;
  if (tablesReady) return pool;
  if (!tablesEnsurePromise) {
    tablesEnsurePromise = pool
      .query(CREATE_CHILD_PROGRESS_SQL)
      .then(() => pool.query(CREATE_BUG_REPORTS_SQL))
      .then(() => {
        tablesReady = true;
      })
      .catch((err) => {
        tablesEnsurePromise = null;
        if (isIgnorableDdlError(err)) {
          tablesReady = true;
          return;
        }
        throw err;
      });
  }
  await tablesEnsurePromise;
  return pool;
}
