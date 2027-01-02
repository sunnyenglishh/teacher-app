-- Idempotent tables for child progress and bug reports.
-- Safe to run in the Supabase SQL editor. The backend also creates these
-- tables on first DATABASE_URL use when the DB role is allowed to CREATE.

create table if not exists public.child_progress (
  child_id text primary key,
  total_answered integer default 0,
  total_correct integer default 0,
  best_streak integer default 0,
  days_played jsonb default '[]'::jsonb,
  by_category jsonb default '{}'::jsonb,
  stickers jsonb default '[]'::jsonb,
  updated_at timestamptz default now()
);

create table if not exists public.bug_reports (
  id text primary key,
  created_at timestamptz not null default now(),
  category text not null,
  message text not null,
  teacher text default 'unknown',
  lang text default 'hi',
  question_id text,
  screen text default 'unknown',
  app_version text default '0.1.0',
  city text,
  region text,
  country text,
  status text not null default 'open' check (status in ('open', 'resolved'))
);

create index if not exists idx_bug_reports_created_at on public.bug_reports (created_at desc);

alter table public.bug_reports enable row level security;
