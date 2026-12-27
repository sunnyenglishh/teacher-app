# 3D Teacher App — Node.js + Supabase Backend (`D:\teacher-app\backend`)

Fast, modular Node.js 20+ ESM backend backed by **Supabase (PostgreSQL)** with automatic local JSON fallback when offline. Eliminates frontend data bloat, 2,661 lipsync 404 storms, and silent missing-audio bugs.

## Folder Structure
```text
backend/
├── package.json
├── .env.example               # SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, PORT
├── README.md
├── supabase/
│   └── schema.sql             # PostgreSQL tables: teachers, questions, audio_clips, child_progress
├── storage/                   # Auto-created local fallback JSON when Supabase env is unset
└── src/
    ├── server.js              # HTTP server entry point (default port 4000)
    ├── app.js                 # Router, CORS, JSON parser, unified error envelope
    ├── config/
    │   ├── env.js             # Loads .env, PORT, DATA_DIR, PUBLIC_DIR, Supabase keys
    │   └── supabase.js        # Supabase client singleton + isSupabaseConfigured()
    ├── services/
    │   └── dataLoader.js      # Loads questions, manifest, teachers & indexes real lipsync files
    ├── storage/
    │   └── progressStore.js   # Dual-mode async progress & 7-day report repo (Supabase / JSON)
    ├── scripts/
    │   └── seedSupabase.js    # 1-command idempotent batch seeder (teachers, questions, audio)
    └── routes/
        ├── teachers.routes.js # GET /api/teachers (Character Bible roster + locked Maya voices)
        ├── questions.routes.js# GET /api/questions?category=math&difficulty=easy&lang=hi&limit=10
        ├── audio.routes.js    # GET /api/audio/manifest & GET /api/audio/audit
        └── progress.routes.js # GET /api/progress/:childId & POST /api/progress
```

## Supabase Setup (3 Steps)
1. Open your **Supabase Dashboard -> SQL Editor**, paste and run [`supabase/schema.sql`](./supabase/schema.sql).
2. Copy `.env.example` to `.env` and fill in `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
3. Seed all 5 teachers, 256 questions, and 3,574 audio manifest rows in one command:
```powershell
cd D:\teacher-app\backend
npm run seed
npm run dev
```

## Key Endpoints
- `GET /api/health` — Live server status, `database: "supabase-postgres" | "local-json"`, and dataset counts.
- `GET /api/teachers` — All 5 characters (`meethi_madam`, `scientist`, `aryabhata`, `danda_sir`/Jadu Sir, `gappu_robot`) with locked Maya 2 Native voices.
- `GET /api/questions?category=math&difficulty=easy&lang=hi&limit=10` — Chunked questions on demand (no huge upfront dump).
- `GET /api/audio/manifest?teacher=meethi_madam&lang=hi` — Sliced manifest with **zero** missing-lipsync 404s.
- `GET /api/audio/audit?teacher=meethi_madam&lang=hi` — Exact readiness % and missing clip list so no character ever goes silent unexpectedly.
- `GET /api/progress/:childId` / `POST /api/progress` — Child accuracy, 7-day challenge progress, stickers & parent report (saved in Supabase `child_progress`).
