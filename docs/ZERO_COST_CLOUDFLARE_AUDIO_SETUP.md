# ₹0 Audio Hosting Setup — Cloudflare Pages & R2 Guide

**Date:** 29 December 2026  
**Code Status:** Ready! `src/lib/audioEngine.ts` supports **`NEXT_PUBLIC_AUDIO_BASE_URL`** (empty by default = local `/audio/*` continues working identically).

---

## 1. Free-Forever Comparison (Verified Official Terms)

| Option | Permanent Free? | Credit Card Required? | Limits |
|---|---|---|---|
| **Cloudflare Pages** *(Recommended for ₹0, No Card)* | **Yes (not a 1-yr trial)** | **NO** | Unlimited bandwidth & static requests; **20,000 files/site**; **25 MiB max/file** |
| **Cloudflare R2** *(Standard Tier)* | **Yes (permanent monthly)** | **YES** (billing profile on file for overage protection) | **10 GB/month storage**, **₹0 egress**, **1M Class A writes**, **10M Class B reads/month** |
| **GitHub Public Repo + jsDelivr** | **Yes** | **NO** | Public repo required; fair-use CDN limits |

> Our audio today: **4,337 MP3s (`81.91 MB`)**.

---

## 2. Critical Cloudflare Pages Gotchas (Verified Review)

1. **Use Wrangler CLI — NOT Dashboard drag-and-drop!** Dashboard drag-and-drop caps at **1,000 files**; we have **4,337 files**.
2. **Add a top-level `404.html`!** Without it, Pages treats the site as an SPA and returns `index.html` with HTTP `200` for missing MP3s.
3. **Only put `immutable` on hashed paths (`/audio/v/*`)!** Do NOT mark unhashed legacy `/audio/*` MP3s as `max-age=31536000, immutable` or regenerated clips stay stale for a year.
4. **Move ONLY audio — keep the app on its current domain!** Moving `teacher-app-lilac.vercel.app` to a new domain wipes every user's `localStorage` saves.
5. **Keep Vercel `/audio/*` copies alive for a few weeks** after switching (`NEXT_PUBLIC_AUDIO_BASE_URL` is baked at build time, so old installed PWAs still fetch Vercel URLs).
6. **Keep it purely static:** zero Pages Functions (which count toward the 100k/day Workers quota).
7. **Test `*.pages.dev` on Jio & Airtel mobile data** before switching live users.
8. **Keep old hashed files across deploys** (each Pages deploy is a full snapshot).

---

## 3. Option A: Cloudflare Pages (Zero Cost, Zero Credit Card)

1. Copy `public/audio` into `dist-audio/audio/`.
2. Add a tiny `dist-audio/404.html` (`<!doctype html><title>Not found</title>404`).
3. Add `dist-audio/_headers`:
   ```text
   /audio/v/*
     Access-Control-Allow-Origin: *
     Cache-Control: public, max-age=31536000, immutable

   /audio/*
     Access-Control-Allow-Origin: *
     Cache-Control: public, max-age=3600

   /audio/shards/*
     Access-Control-Allow-Origin: *
     Cache-Control: public, max-age=300
   ```
4. Deploy with **Wrangler CLI**:
   ```bash
   npx wrangler pages deploy dist-audio --project-name=teacher-audio
   ```
5. Test audio playback on **Jio & Airtel**, then set frontend env var:
   ```env
   NEXT_PUBLIC_AUDIO_BASE_URL=https://teacher-audio.pages.dev
   ```
6. Redeploy frontend!

---

## 4. Safety Note
- Until you explicitly set `NEXT_PUBLIC_AUDIO_BASE_URL`, **nothing changes** in production.
- Delay migrating until Vercel usage approaches its limit or you go commercial (Vercel Hobby is non-commercial).
