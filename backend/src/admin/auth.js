import crypto from "node:crypto";
import { ENV } from "../config/env.js";

const SESSION_COOKIE = "teacher_admin_sid";
const SESSION_TTL_SEC = 86400;

function getSessionSecret() {
  return process.env.ADMIN_SESSION_SECRET || ENV.ADMIN_PASS || "";
}

function signPayload(payloadB64) {
  const secret = getSessionSecret();
  if (!secret) return "";
  return crypto.createHmac("sha256", secret).update(payloadB64).digest("base64url");
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a || ""), "utf8");
  const bb = Buffer.from(String(b || ""), "utf8");
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const map = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) {
      map[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return map;
}

export function isAdminAuthenticated(req) {
  if (!ENV.ADMIN_PASS) return false;
  const cookies = parseCookies(req);
  const raw = cookies[SESSION_COOKIE];
  if (!raw) return false;
  const parts = raw.split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, sig] = parts;
  const expected = signPayload(payloadB64);
  if (!expected || !safeEqual(sig, expected)) return false;
  try {
    const data = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    return data?.u === ENV.ADMIN_USER && Number(data?.exp) > Date.now();
  } catch {
    return false;
  }
}

export function createAdminSession(username, password) {
  if (!ENV.ADMIN_PASS) return null;
  const uOk = safeEqual(String(username || "").trim(), ENV.ADMIN_USER);
  const pOk = safeEqual(String(password || ""), ENV.ADMIN_PASS);
  if (!uOk || !pOk) return null;
  const payloadB64 = Buffer.from(
    JSON.stringify({ u: ENV.ADMIN_USER, exp: Date.now() + SESSION_TTL_SEC * 1000 })
  ).toString("base64url");
  const sig = signPayload(payloadB64);
  const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
  const secure = isProd ? "; Secure" : "";
  return `${SESSION_COOKIE}=${payloadB64}.${sig}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_SEC}${secure}`;
}

export function destroyAdminSession() {
  const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
  const secure = isProd ? "; Secure" : "";
  return `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`;
}

export function renderLoginHtml() {
  return `<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Admin Login — 3D Teacher App</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-100 antialiased">
  <div class="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900/80 p-7 shadow-2xl backdrop-blur">
    <div class="mb-6 flex items-center gap-3">
      <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 font-black text-slate-950 shadow-lg shadow-amber-500/20">
        3D
      </div>
      <div>
        <h1 class="text-base font-bold text-white">Teacher App Admin</h1>
        <p class="text-xs text-slate-400">Protected Console Login</p>
      </div>
    </div>

    <div id="errBox" class="mb-4 hidden rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300"></div>

    <form id="loginForm" class="space-y-4">
      <div>
        <label class="mb-1.5 block text-xs font-semibold text-slate-300">Username</label>
        <input id="username" type="text" required autocomplete="username" class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none" placeholder="Enter admin username" />
      </div>
      <div>
        <label class="mb-1.5 block text-xs font-semibold text-slate-300">Password</label>
        <input id="password" type="password" required autocomplete="current-password" class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none" placeholder="Enter password" />
      </div>
      <button type="submit" class="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-400 transition">
        Sign In to Admin Console
      </button>
    </form>
  </div>

  <script>
    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('errBox');
      errBox.classList.add('hidden');
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: document.getElementById('username').value,
          password: document.getElementById('password').value,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        window.location.href = '/admin';
      } else {
        errBox.textContent = data.error || 'Invalid username or password';
        errBox.classList.remove('hidden');
      }
    });
  </script>
</body>
</html>`;
}
