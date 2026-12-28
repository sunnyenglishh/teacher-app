# ₹0 Audio Hosting Setup — Cloudflare Pages & R2 Guide

**Date:** 29 December 2026  
**Code Status:** Ready! `src/lib/audioEngine.ts` now supports **`NEXT_PUBLIC_AUDIO_BASE_URL`** (empty by default = local `/audio/*` continues working identically).

---

## 1. Free-Forever Comparison (Verified Official Terms)

| Option | Permanent Free? | Credit Card Required? | Limits |
|---|---|---|---|
| **Cloudflare Pages** *(Recommended for ₹0, No Card)* | **Yes (not a 1-yr trial)** | **NO** | Unlimited bandwidth & static requests; **20,000 files/site**; **25 MiB max/file** |
| **Cloudflare R2** *(Standard Tier)* | **Yes (permanent monthly)** | **YES** (billing profile on file for overage protection) | **10 GB/month storage**, **₹0 egress**, **1M Class A writes**, **10M Class B reads/month** |
| **GitHub Public Repo + jsDelivr** | **Yes** | **NO** | Public repo required; fair-use CDN limits |

> Our audio today: **4,337 MP3s (`81.91 MB`)**. Even with **300 levels + Guddi** (`~240–320 MB`, `~10–12K` files), it fits comfortably inside **Cloudflare Pages** (20,000 files, no card!) AND **Cloudflare R2** (10 GB, card required).

---

## 2. Option A: Cloudflare Pages (Zero Cost, Zero Credit Card)

1. Put a copy of `public/audio` into a clean folder (e.g., `dist-audio/audio/`).
2. Add `_headers` file inside `dist-audio/`:
   ```text
   /audio/*
     Access-Control-Allow-Origin: *
     Cache-Control: public, max-age=31536000, immutable

   /audio/shards/*
     Access-Control-Allow-Origin: *
     Cache-Control: public, max-age=300
   ```
3. Upload/deploy `dist-audio` to a **Cloudflare Pages** project (e.g., `https://teacher-audio.pages.dev`).
4. Set environment variable in your frontend host (Vercel / Pages):
   ```env
   NEXT_PUBLIC_AUDIO_BASE_URL=https://teacher-audio.pages.dev
   ```
5. Redeploy frontend! `audioEngine.ts` automatically loads `/audio/*`, `/audio/shards/*`, and `lipsync/*.json` from Cloudflare Pages with full `assets-v1` offline caching.

---

## 3. Option B: Cloudflare R2 (Permanent Free 10 GB, Card Required)

1. Create bucket `teacher-app-audio` in Cloudflare R2 (Standard storage).
2. Attach a custom domain (e.g., `audio.yourdomain.com`) — zero egress fee!
3. Configure CORS policy allowing `GET` from `https://teacher-app-lilac.vercel.app` (and `http://localhost:3000`).
4. Upload `public/audio/*` with `rclone` or `wrangler r2 object put`.
5. Set:
   ```env
   NEXT_PUBLIC_AUDIO_BASE_URL=https://audio.yourdomain.com
   ```
6. Redeploy frontend.

---

## 4. Safety Note (Zero Risk Today)
- Until you explicitly set `NEXT_PUBLIC_AUDIO_BASE_URL`, **nothing changes** in production — all audio continues serving directly from `/audio/*` on `teacher-app-lilac.vercel.app`.
- Always run `node tools/run_tests.mjs && npm run audit:cutoffs && npm run build` after any audio migration.
