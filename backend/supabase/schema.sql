-- 3D Teacher Kids Learning App — Supabase (PostgreSQL) Schema
-- Run once in Supabase SQL Editor (Dashboard -> SQL Editor -> New Query -> Run)

create table if not exists public.teachers (
  id text primary key,
  name text not null,
  name_en text not null,
  subtitle text default '',
  pointer text,
  catchphrase text,
  maya_voice text not null,
  alternate_voice text,
  has_3d_model boolean default true,
  states jsonb default '{}'::jsonb,
  updated_at timestamptz default now()
);

create table if not exists public.questions (
  id integer primary key,
  category text not null check (category in ('math', 'english', 'hindi', 'science', 'colors')),
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  prompt text not null,
  prompt_en text default '',
  options jsonb not null,
  options_en jsonb default '[]'::jsonb,
  answer text not null,
  color_swatch text,
  a integer,
  b integer,
  updated_at timestamptz default now()
);

create index if not exists idx_questions_cat_diff on public.questions (category, difficulty);

create table if not exists public.audio_clips (
  id text primary key,
  file text not null,
  opus text,
  text text default '',
  voice text,
  lang text default 'hi',
  model text,
  teacher text,
  duration real,
  has_rhubarb boolean default false,
  updated_at timestamptz default now()
);

create index if not exists idx_audio_teacher_lang on public.audio_clips (teacher, lang);

create table if not exists public.child_progress (
  child_id text primary key,
  display_name text,
  city text,
  region text,
  country text,
  platform text,
  first_seen_at timestamptz default now(),
  last_seen_at timestamptz default now(),
  total_answered integer default 0,
  total_correct integer default 0,
  best_streak integer default 0,
  days_played jsonb default '[]'::jsonb,
  by_category jsonb default '{}'::jsonb,
  stickers jsonb default '[]'::jsonb,
  updated_at timestamptz default now()
);

-- Shared counters for the backend rate limiter (Vercel serverless instances).
-- The API also creates this table idempotently on first use.
create table if not exists public.rate_limits (
  key text primary key,
  count integer not null,
  reset_at timestamptz not null
);

create index if not exists idx_rate_limits_reset_at on public.rate_limits (reset_at);

alter table public.rate_limits enable row level security;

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
