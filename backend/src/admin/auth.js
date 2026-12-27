import crypto from "node:crypto";
import { ENV } from "../config/env.js";

const SESSION_COOKIE = "teacher_admin_sid";
const activeSessions = new Set();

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
  const sid = cookies[SESSION_COOKIE];
  return Boolean(sid && activeSessions.has(sid));
}

export function createAdminSession(username, password) {
  const uOk = String(username || "").trim() === ENV.ADMIN_USER;
  const pOk = String(password || "") === ENV.ADMIN_PASS;
  if (!uOk || !pOk) return null;
  const token = crypto.randomBytes(24).toString("hex");
  activeSessions.add(token);
  return `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400`;
}

export function destroyAdminSession(req) {
  const cookies = parseCookies(req);
  const sid = cookies[SESSION_COOKIE];
  if (sid) activeSessions.delete(sid);
  return `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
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
