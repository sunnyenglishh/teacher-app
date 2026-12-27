export function renderAdminHtml() {
  return `<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>3D Teacher App — Admin Console</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          colors: {
            brand: { 400: '#fbbf24', 500: '#f59e0b', 600: '#d97706' }
          }
        }
      }
    }
  </script>
</head>
<body class="bg-slate-950 text-slate-100 antialiased selection:bg-amber-500/30">
  <div class="flex min-h-screen">
    <!-- Left Sidebar -->
    <aside class="hidden w-64 shrink-0 flex-col border-r border-slate-800/80 bg-slate-900/70 backdrop-blur md:flex">
      <div class="flex h-16 items-center gap-3 border-b border-slate-800/80 px-5">
        <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 font-black text-slate-950 shadow-lg shadow-amber-500/20">
          3D
        </div>
        <div>
          <div class="text-sm font-bold tracking-tight text-white">Teacher App</div>
          <div class="text-[11px] font-medium text-slate-400">Admin Console v1.0</div>
        </div>
      </div>

      <nav class="flex-1 space-y-1 p-3 text-sm font-medium">
        <button onclick="showTab('overview', this)" class="nav-btn active flex w-full items-center gap-3 rounded-lg bg-amber-500/15 px-3 py-2.5 text-amber-400 transition">
          <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/></svg>
          Overview
        </button>
        <button onclick="showTab('questions', this)" class="nav-btn flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-slate-400 hover:bg-slate-800/70 hover:text-white transition">
          <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
          Questions Bank
          <span id="navQCount" class="ml-auto rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">256</span>
        </button>
        <button onclick="showTab('audio', this)" class="nav-btn flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-slate-400 hover:bg-slate-800/70 hover:text-white transition">
          <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"/></svg>
          Voice &amp; Audio Audit
        </button>
        <button onclick="showTab('teachers', this)" class="nav-btn flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-slate-400 hover:bg-slate-800/70 hover:text-white transition">
          <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
          3D Teachers
        </button>
        <button onclick="showTab('progress', this)" class="nav-btn flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-slate-400 hover:bg-slate-800/70 hover:text-white transition">
          <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
          Child Progress
        </button>
      </nav>

      <div class="border-t border-slate-800/80 p-4">
        <div class="rounded-xl bg-slate-950/80 p-3 text-xs">
          <div class="font-semibold text-slate-300">Non-Destructive Sync</div>
          <p class="mt-1 text-slate-500 leading-relaxed">New questions &amp; voice clips upsert safely by ID — existing data is never overwritten.</p>
        </div>
      </div>
    </aside>

    <!-- Main Content -->
    <div class="flex flex-1 flex-col min-w-0">
      <!-- Top Navbar -->
      <header class="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-800/80 bg-slate-950/85 px-6 backdrop-blur">
        <div class="flex items-center gap-3">
          <h1 id="pageTitle" class="text-base font-bold text-white sm:text-lg">Dashboard Overview</h1>
          <span id="dbBadge" class="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
            <span class="h-2 w-2 rounded-full bg-amber-400 animate-pulse"></span>
            Checking DB...
          </span>
        </div>
        <div class="flex items-center gap-3">
          <a href="/api/health" target="_blank" class="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-700 hover:text-white transition">API Health</a>
          <button onclick="openModal()" class="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-sm hover:bg-amber-400 transition">+ Add Question</button>
          <button onclick="logoutAdmin()" class="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition">Logout</button>
        </div>
      </header>

      <!-- Mobile Tab Bar -->
      <div class="flex gap-2 overflow-x-auto border-b border-slate-800 bg-slate-900/60 px-4 py-2 md:hidden">
        <button onclick="showTab('overview')" class="shrink-0 rounded-md bg-slate-800 px-3 py-1 text-xs font-semibold text-white">Overview</button>
        <button onclick="showTab('questions')" class="shrink-0 rounded-md bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">Questions</button>
        <button onclick="showTab('audio')" class="shrink-0 rounded-md bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">Audio</button>
        <button onclick="showTab('teachers')" class="shrink-0 rounded-md bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">Teachers</button>
        <button onclick="showTab('progress')" class="shrink-0 rounded-md bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">Progress</button>
      </div>

      <main class="flex-1 p-6 max-w-7xl w-full mx-auto">
        <!-- OVERVIEW TAB -->
        <section id="tab-overview" class="tab-panel space-y-6">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" id="statsGrid"></div>

          <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div class="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div class="flex items-center justify-between mb-3">
                <h2 class="text-sm font-bold text-white">Live System Telemetry</h2>
                <span class="text-xs text-slate-400">PostgreSQL + Node.js API</span>
              </div>
              <pre id="healthJson" class="overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs text-sky-300 border border-slate-800/80"></pre>
            </div>

            <div class="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col justify-between">
              <div>
                <h2 class="text-sm font-bold text-white">Quick Actions</h2>
                <p class="mt-1 text-xs text-slate-400">Manage bilingual questions, audit Maya 2 voice coverage, and monitor kids' learning progress.</p>
                <div class="mt-4 space-y-2.5">
                  <button onclick="showTab('questions')" class="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2.5 text-left text-xs font-semibold text-slate-200 hover:border-amber-500/50 transition">Browse &amp; Edit 256 Questions &rarr;</button>
                  <button onclick="showTab('audio')" class="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2.5 text-left text-xs font-semibold text-slate-200 hover:border-amber-500/50 transition">Inspect Missing Voice Clips &rarr;</button>
                  <button onclick="showTab('progress')" class="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2.5 text-left text-xs font-semibold text-slate-200 hover:border-amber-500/50 transition">View 7-Day Parent Reports &rarr;</button>
                </div>
              </div>
              <div class="mt-6 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-emerald-300">
                RLS Enabled on all 4 Supabase tables.
              </div>
            </div>
          </div>
        </section>

        <!-- QUESTIONS TAB -->
        <section id="tab-questions" class="tab-panel hidden space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div class="flex flex-wrap items-center gap-2.5">
              <select id="qCat" onchange="loadQuestions()" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200">
                <option value="all">All Categories</option>
                <option value="math">Math</option>
                <option value="english">English</option>
                <option value="hindi">Hindi</option>
                <option value="science">Science</option>
                <option value="colors">Colors</option>
              </select>
              <select id="qDiff" onchange="loadQuestions()" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200">
                <option value="easy">Easy (3-5 yr)</option>
                <option value="medium">Medium (6-8 yr)</option>
                <option value="hard">Hard (8-10 yr)</option>
              </select>
              <select id="qLang" onchange="loadQuestions()" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200">
                <option value="hi">Hindi (hi)</option>
                <option value="en">English (en)</option>
              </select>
              <input id="qSearch" oninput="filterTable()" placeholder="Search prompt..." class="w-48 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none" />
            </div>
            <div class="flex items-center gap-3">
              <span id="qMeta" class="text-xs font-medium text-slate-400"></span>
              <button onclick="openModal()" class="rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition">+ New Question</button>
            </div>
          </div>

          <div class="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-slate-800 bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th class="px-4 py-3">S.No</th>
                    <th class="px-4 py-3">Category</th>
                    <th class="px-4 py-3">Prompt</th>
                    <th class="px-4 py-3">Options</th>
                    <th class="px-4 py-3">Answer</th>
                    <th class="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody id="qBody" class="divide-y divide-slate-800/70"></tbody>
              </table>
            </div>
            <div class="flex items-center justify-between border-t border-slate-800 bg-slate-950/50 px-4 py-3 text-xs">
              <span id="qPageInfo" class="text-slate-400">Page 1</span>
              <div class="flex gap-2">
                <button id="qPrevBtn" onclick="changeQPage(-1)" class="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40">&larr; Prev</button>
                <button id="qNextBtn" onclick="changeQPage(1)" class="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40">Next &rarr;</button>
              </div>
            </div>
          </div>
        </section>

        <!-- AUDIO AUDIT TAB -->
        <section id="tab-audio" class="tab-panel hidden space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="text-sm font-bold text-white">All Teachers — Hindi &amp; English Voice Readiness</h2>
              <p class="text-xs text-slate-400">Live audit across all 5 3D teachers (zero dropdown switching needed).</p>
            </div>
            <button onclick="loadAudit()" class="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition">Refresh Audit</button>
          </div>
          <div id="auditBox" class="grid grid-cols-1 gap-4 lg:grid-cols-2"></div>
        </section>

        <!-- TEACHERS TAB -->
        <section id="tab-teachers" class="tab-panel hidden">
          <div class="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
            <table class="w-full text-left text-xs">
              <thead class="border-b border-slate-800 bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th class="px-4 py-3">Teacher ID</th>
                  <th class="px-4 py-3">Name</th>
                  <th class="px-4 py-3">Select Maya 2 Voice (10 Models)</th>
                  <th class="px-4 py-3">3D Pointer</th>
                  <th class="px-4 py-3">Catchphrase</th>
                  <th class="px-4 py-3 text-right">Colab Pipeline</th>
                </tr>
              </thead>
              <tbody id="tBody" class="divide-y divide-slate-800/70"></tbody>
            </table>
          </div>
        </section>

        <!-- PROGRESS TAB -->
        <section id="tab-progress" class="tab-panel hidden space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold text-white">Recorded Child Progress &amp; 7-Day Streaks</h2>
            <button onclick="loadProgress()" class="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800">Refresh</button>
          </div>
          <div class="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
            <table class="w-full text-left text-xs">
              <thead class="border-b border-slate-800 bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th class="px-4 py-3">Child Name / ID</th>
                  <th class="px-4 py-3">Answered</th>
                  <th class="px-4 py-3">Correct</th>
                  <th class="px-4 py-3">Best Streak</th>
                  <th class="px-4 py-3">Days Played</th>
                  <th class="px-4 py-3 text-right">Name Audio Prompt</th>
                </tr>
              </thead>
              <tbody id="pBody" class="divide-y divide-slate-800/70"></tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  </div>

  <!-- Add Question Modal -->
  <div id="addModal" class="fixed inset-0 z-50 hidden items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
    <div class="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-base font-bold text-white">Add Bilingual Question (Non-Destructive)</h3>
        <button onclick="closeModal()" class="text-slate-400 hover:text-white">&times;</button>
      </div>
      <div id="qMsg" class="mb-3 hidden rounded-lg px-3 py-2 text-xs font-semibold"></div>
      <div class="grid grid-cols-2 gap-3 text-xs">
        <select id="newCat" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white">
          <option value="math">math</option>
          <option value="english">english</option>
          <option value="hindi">hindi</option>
          <option value="science">science</option>
          <option value="colors">colors</option>
        </select>
        <select id="newDiff" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white">
          <option value="easy">easy (3-5 yr)</option>
          <option value="medium">medium (6-8 yr)</option>
          <option value="hard">hard (8-10 yr)</option>
        </select>
        <input id="newPromptHi" placeholder="Hindi Prompt (e.g. 3 + 2 = ?)" class="col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
        <input id="newPromptEn" placeholder="English Prompt (e.g. 3 + 2 = ?)" class="col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
        <input id="newOptsHi" placeholder="4 Hindi Options (comma separated)" class="col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
        <input id="newOptsEn" placeholder="4 English Options (comma separated)" class="col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
        <input id="newAns" placeholder="Exact Correct Answer" class="col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white" />
      </div>
      <div class="mt-5 flex justify-end gap-2">
        <button onclick="closeModal()" class="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800">Cancel</button>
        <button onclick="addQuestion()" class="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400">Save to Database</button>
      </div>
    </div>
  </div>

  <script>
    const TITLES = { overview: 'Dashboard Overview', questions: 'Questions Bank', audio: 'Voice & Audio Audit', teachers: '3D Teachers & Voice Locks', progress: 'Child Progress Reports' };
    const VALID_TABS = ['overview', 'questions', 'audio', 'teachers', 'progress'];
    let cachedQuestions = [];
    let qPage = 0;
    const Q_PAGE_SIZE = 20;
    let qTotal = 0;

    function tabFromPath() {
      const parts = window.location.pathname.split('/').filter(Boolean);
      const seg = parts[0] === 'admin' ? (parts[1] || 'overview') : 'overview';
      return VALID_TABS.includes(seg) ? seg : 'overview';
    }

    function showTab(name, btn, pushUrl = true) {
      if (!VALID_TABS.includes(name)) name = 'overview';
      document.querySelectorAll('.tab-panel').forEach(el => el.classList.add('hidden'));
      document.getElementById('tab-' + name).classList.remove('hidden');
      document.getElementById('pageTitle').textContent = TITLES[name] || 'Admin Console';
      document.querySelectorAll('.nav-btn').forEach(b => {
        const isMatch = b.getAttribute('onclick')?.includes("'" + name + "'");
        b.classList.toggle('bg-amber-500/15', Boolean(isMatch));
        b.classList.toggle('text-amber-400', Boolean(isMatch));
        b.classList.toggle('text-slate-400', !isMatch);
      });
      if (pushUrl) {
        const target = name === 'overview' ? '/admin/overview' : '/admin/' + name;
        if (window.location.pathname !== target) {
          window.history.pushState({ tab: name }, '', target);
        }
      }
      if (name === 'questions') loadQuestions();
      if (name === 'audio') loadAudit();
      if (name === 'teachers') loadTeachers();
      if (name === 'progress') loadProgress();
    }

    window.addEventListener('popstate', () => showTab(tabFromPath(), null, false));

    function openModal() {
      const m = document.getElementById('addModal');
      m.classList.remove('hidden');
      m.classList.add('flex');
    }
    function closeModal() {
      const m = document.getElementById('addModal');
      m.classList.add('hidden');
      m.classList.remove('flex');
    }

    async function loadHealth() {
      const res = await fetch('/api/health');
      const data = await res.json();
      const badge = document.getElementById('dbBadge');
      const isPg = data.database === 'supabase-postgres';
      badge.className = isPg
        ? 'inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300'
        : 'inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300';
      badge.innerHTML = '<span class="h-2 w-2 rounded-full ' + (isPg ? 'bg-emerald-400' : 'bg-amber-400') + '"></span>' + (isPg ? 'Supabase PostgreSQL Live' : 'Local JSON Mode');
      document.getElementById('healthJson').textContent = JSON.stringify(data, null, 2);
      const s = data.stats || {};
      const totalQ = (s.baseQuestions || 0) + (s.hardQuestions || 0);
      document.getElementById('navQCount').textContent = totalQ;
      document.getElementById('statsGrid').innerHTML = [
        ['Total Questions', totalQ, '5 Categories • 3 Tiers', 'text-amber-400'],
        ['Audio Manifest', s.audioClips || 0, 'HI + EN Voice Entries', 'text-sky-400'],
        ['Lipsync Files', s.lipsyncFiles || 0, 'Zero 404 Indexed', 'text-emerald-400'],
        ['3D Teachers', 5, 'Locked Maya 2 Profiles', 'text-fuchsia-400']
      ].map(([l, v, sub, color]) =>
        '<div class="rounded-2xl border border-slate-800 bg-slate-900/60 p-5"><div class="text-xs font-semibold uppercase tracking-wider text-slate-400">' + l + '</div><div class="mt-2 text-3xl font-black ' + color + '">' + v + '</div><div class="mt-1 text-xs text-slate-500">' + sub + '</div></div>'
      ).join('');
    }

    async function loadQuestions(resetPage = true) {
      if (resetPage) qPage = 0;
      const cat = document.getElementById('qCat').value;
      const diff = document.getElementById('qDiff').value;
      const lang = document.getElementById('qLang').value;
      const offset = qPage * Q_PAGE_SIZE;
      const res = await fetch('/api/questions?category=' + cat + '&difficulty=' + diff + '&lang=' + lang + '&limit=' + Q_PAGE_SIZE + '&offset=' + offset);
      const data = await res.json();
      cachedQuestions = data.questions || [];
      qTotal = data.meta?.total || cachedQuestions.length;
      const totalPages = Math.max(1, Math.ceil(qTotal / Q_PAGE_SIZE));
      document.getElementById('qMeta').textContent = 'Source: ' + (data.source || 'local') + ' • Total: ' + qTotal;
      document.getElementById('qPageInfo').textContent = 'Page ' + (qPage + 1) + ' of ' + totalPages + ' (' + (qTotal === 0 ? 0 : offset + 1) + '-' + Math.min(offset + cachedQuestions.length, qTotal) + ' of ' + qTotal + ')';
      document.getElementById('qPrevBtn').disabled = qPage <= 0;
      document.getElementById('qNextBtn').disabled = qPage + 1 >= totalPages;
      renderQuestions(cachedQuestions, offset);
    }

    function changeQPage(delta) {
      qPage = Math.max(0, qPage + delta);
      loadQuestions(false);
    }

    function filterTable() {
      const q = (document.getElementById('qSearch').value || '').toLowerCase();
      renderQuestions(cachedQuestions.filter(item => String(item.prompt || '').toLowerCase().includes(q)), qPage * Q_PAGE_SIZE);
    }

    function renderQuestions(list, offset = 0) {
      document.getElementById('qBody').innerHTML = list.length ? list.map((q, idx) =>
        '<tr class="hover:bg-slate-800/40 transition"><td class="px-4 py-3 font-mono font-bold text-amber-300">' + (offset + idx + 1) + ' <span class="text-[10px] font-normal text-slate-500">(#' + q.id + ')</span></td><td class="px-4 py-3"><span class="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">' + q.category + '</span></td><td class="px-4 py-3 font-medium text-white">' + q.prompt + '</td><td class="px-4 py-3 text-slate-400">' + (q.options || []).join(' • ') + '</td><td class="px-4 py-3 font-bold text-emerald-400">' + q.answer + '</td><td class="px-4 py-3 text-right"><button onclick="deleteQuestion(' + q.id + ')" class="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20">Delete</button></td></tr>'
      ).join('') : '<tr><td colspan="6" class="px-4 py-8 text-center text-slate-500">No questions in this filter.</td></tr>';
    }

    async function addQuestion() {
      const msg = document.getElementById('qMsg');
      const payload = {
        category: document.getElementById('newCat').value,
        difficulty: document.getElementById('newDiff').value,
        promptHi: document.getElementById('newPromptHi').value,
        promptEn: document.getElementById('newPromptEn').value,
        optionsHi: document.getElementById('newOptsHi').value.split(',').map(s => s.trim()).filter(Boolean),
        optionsEn: document.getElementById('newOptsEn').value.split(',').map(s => s.trim()).filter(Boolean),
        answer: document.getElementById('newAns').value.trim(),
      };
      const res = await fetch('/api/admin/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      msg.classList.remove('hidden');
      if (data.ok) {
        msg.className = 'mb-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-3 py-2 text-xs font-semibold text-emerald-300';
        msg.textContent = 'Saved question #' + data.question.id + ' to ' + data.savedTo;
        loadQuestions();
        setTimeout(() => { closeModal(); msg.classList.add('hidden'); }, 900);
      } else {
        msg.className = 'mb-3 rounded-lg bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs font-semibold text-rose-300';
        msg.textContent = data.error || 'Failed to save question';
      }
    }

    async function deleteQuestion(id) {
      if (!confirm('Delete question #' + id + '?')) return;
      await fetch('/api/admin/questions/' + id, { method: 'DELETE' });
      loadQuestions();
    }

    async function loadAudit() {
      const box = document.getElementById('auditBox');
      box.innerHTML = '<div class="col-span-full rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-400">Loading all 4 teachers (HI + EN)...</div>';
      const teachers = [
        { id: 'meethi_madam', name: 'मीठी मैडम (Meethi Madam)', voice: 'Ahana', accent: 'from-pink-500 to-rose-400' },
        { id: 'scientist', name: 'वैज्ञानिक अंकल (Scientist Uncle)', voice: 'Satvik', accent: 'from-sky-500 to-cyan-400' },
        { id: 'aryabhata', name: 'आर्यभट्ट जी (Aryabhata Ji)', voice: 'Satvik', accent: 'from-amber-500 to-yellow-400' },
        { id: 'danda_sir', name: 'जादू सर (Jadu Sir)', voice: 'Satvik', accent: 'from-violet-500 to-purple-400' },
        { id: 'gappu_robot', name: 'गप्पू रोबोट (Gappu Robot)', voice: 'Satvik', accent: 'from-sky-400 to-blue-500' },
      ];
      const results = await Promise.all(
        teachers.map(async (t) => {
          const [hi, en] = await Promise.all([
            fetch('/api/audio/audit?teacher=' + t.id + '&lang=hi').then(r => r.json()),
            fetch('/api/audio/audit?teacher=' + t.id + '&lang=en').then(r => r.json()),
          ]);
          return { ...t, hi, en };
        })
      );

      function renderLangBlock(label, data, accent) {
        const present = data.totalPresent ?? 0;
        const required = data.totalRequired ?? 0;
        const mayaPct = data.mayaPct ?? 0;
        const missingTotal = Math.max(0, required - present);
        const missingList = Object.values(data.breakdown || {}).flatMap(b => b.missingSample || []);
        const pct = data.readinessPct ?? 0;
        const statusColor = pct >= 95 ? 'text-emerald-400' : pct >= 60 ? 'text-amber-400' : 'text-rose-400';
        const mayaColor = mayaPct >= 95 ? 'text-emerald-400' : 'text-amber-300';
        return (
          '<div class="rounded-xl border border-slate-800/80 bg-slate-950/70 p-3.5">' +
            '<div class="flex items-center justify-between text-xs">' +
              '<span class="font-bold text-slate-200">' + label + '</span>' +
              '<span class="font-black ' + statusColor + '">' + pct + '% <span class="font-normal text-slate-400">(' + present + '/' + required + ' MP3)</span></span>' +
            '</div>' +
            '<div class="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-900">' +
              '<div class="h-full rounded-full bg-gradient-to-r ' + accent + '" style="width:' + pct + '%"></div>' +
            '</div>' +
            '<div class="mt-2 flex items-center justify-between text-[11px]">' +
              '<span class="text-slate-400">Maya 2 Native:</span>' +
              '<span class="font-bold ' + mayaColor + '">' + mayaPct + '% (' + (data.totalMayaNative ?? 0) + '/' + required + ')</span>' +
            '</div>' +
            (missingTotal > 0
              ? '<details class="mt-2"><summary class="cursor-pointer text-[11px] font-semibold text-rose-300 hover:text-rose-200">Missing MP3 on disk: ' + missingTotal + ' (view)</summary>' +
                '<div class="mt-2 flex flex-wrap gap-1">' +
                  missingList.slice(0, 24).map(c => '<span class="rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-rose-300">' + c + '</span>').join('') +
                  (missingTotal > 24 ? '<span class="px-1.5 py-0.5 text-[10px] text-slate-400">+' + (missingTotal - 24) + ' more</span>' : '') +
                '</div></details>'
              : '<div class="mt-2 text-[11px] font-semibold text-emerald-400">All Q/Exp/Sys MP3 verified on disk</div>') +
            ((data.totalMismatched ?? 0) > 0
              ? '<details class="mt-1"><summary class="cursor-pointer text-[11px] font-semibold text-amber-300 hover:text-amber-200">Mismatched Voice: ' + data.totalMismatched + ' clip(s) (view)</summary>' +
                '<div class="mt-1 flex flex-wrap gap-1">' +
                  (data.mismatchedSample || []).map(c => '<span class="rounded border border-amber-500/30 bg-amber-950/40 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">' + c + '</span>').join('') +
                '</div></details>'
              : '<div class="mt-1 text-[11px] font-semibold text-emerald-400">Mismatched Voice: 0</div>') +
            ((data.missingOptionsCount ?? 0) > 0
              ? '<details class="mt-1"><summary class="cursor-pointer text-[11px] font-semibold text-rose-300 hover:text-rose-200">Missing Option Audio: ' + data.missingOptionsCount + ' (view)</summary>' +
                '<div class="mt-1 flex flex-wrap gap-1">' +
                  (data.missingOptionsSample || []).map(c => '<span class="rounded border border-rose-500/30 bg-rose-950/40 px-1.5 py-0.5 text-[10px] text-rose-200">' + c + '</span>').join('') +
                '</div></details>'
              : '<div class="mt-1 text-[11px] font-semibold text-emerald-400">Option Audio: 100% mapped</div>') +
          '</div>'
        );
      }

      box.innerHTML = results.map(t =>
        '<div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">' +
          '<div class="flex items-center justify-between">' +
            '<div><h3 class="text-sm font-bold text-white">' + t.name + '</h3><div class="text-[11px] text-slate-400">ID: <code>' + t.id + '</code></div></div>' +
            '<span class="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">Maya: ' + (t.hi?.lockedVoice || t.voice) + '</span>' +
          '</div>' +
          '<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">' +
            renderLangBlock('Hindi (HI)', t.hi, t.accent) +
            renderLangBlock('English (EN)', t.en, t.accent) +
          '</div>' +
        '</div>'
      ).join('');
    }

    async function loadTeachers() {
      const [tRes, vRes] = await Promise.all([fetch('/api/teachers'), fetch('/api/admin/voices')]);
      const data = await tRes.json();
      const vData = await vRes.json();
      const voices = vData.voices || [];
      document.getElementById('tBody').innerHTML = (data.teachers || []).map(t => {
        const opts = voices.map(v =>
          '<option value="' + v.id + '"' + (v.id === t.mayaVoice ? ' selected' : '') + '>' +
            v.id + ' (' + (v.gender === 'female' ? 'F' : 'M') + ' • ' + v.style.split(' ')[0] + ')' +
          '</option>'
        ).join('');
        return '<tr class="hover:bg-slate-800/40">' +
          '<td class="px-4 py-3 font-mono text-slate-400">' + t.id + '</td>' +
          '<td class="px-4 py-3 font-bold text-white">' + (t.nameHi || t.name || t.id) + '</td>' +
          '<td class="px-4 py-3"><select data-tid="' + t.id + '" onchange="updateTeacherVoice(this.dataset.tid, this.value)" class="rounded-lg border border-amber-500/40 bg-slate-950 px-2.5 py-1 text-xs font-bold text-amber-300">' + opts + '</select></td>' +
          '<td class="px-4 py-3 text-slate-300">' + (t.pointer || '—') + '</td>' +
          '<td class="px-4 py-3 text-slate-400">' + (t.catchphraseHi || '—') + '</td>' +
          '<td class="px-4 py-3 text-right space-x-1.5">' +
            '<button data-tid="' + t.id + '" onclick="playTeacherSample(this.dataset.tid)" class="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20">&#9654; Test</button>' +
            '<button data-tid="' + t.id + '" data-voice="' + (t.mayaVoice || 'Ahana') + '" onclick="copyColabCmd(this.dataset.tid, this.dataset.voice)" class="rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/20">Copy Colab Sync</button>' +
          '</td>' +
        '</tr>';
      }).join('');
    }

    let sampleAudio = null;
    function showToast(msg, isErr = false) {
      let el = document.getElementById('adminToast');
      if (!el) {
        el = document.createElement('div');
        el.id = 'adminToast';
        el.className = 'fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border px-4 py-3 text-xs font-semibold shadow-2xl transition-opacity duration-300';
        document.body.appendChild(el);
      }
      el.className = 'fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border px-4 py-3 text-xs font-semibold shadow-2xl transition-opacity duration-300 ' +
        (isErr ? 'border-rose-500/40 bg-rose-950/95 text-rose-200' : 'border-emerald-500/40 bg-emerald-950/95 text-emerald-200');
      el.textContent = msg;
      el.style.opacity = '1';
      clearTimeout(el._t);
      el._t = setTimeout(() => { el.style.opacity = '0'; }, 3200);
    }

    function playTeacherSample(teacherId) {
      if (sampleAudio) { sampleAudio.pause(); sampleAudio = null; }
      const sel = document.querySelector('select[data-tid="' + teacherId + '"]');
      const voice = sel ? sel.value : '';
      const url = '/api/audio/sample/' + encodeURIComponent(teacherId) + '?voice=' + encodeURIComponent(voice) + '&t=' + Date.now();
      sampleAudio = new Audio(url);
      sampleAudio.play().then(() => showToast('Playing preview: ' + teacherId + (voice ? ' (' + voice + ')' : ''))).catch(() => showToast('Sample audio could not play for ' + (voice || teacherId), true));
    }

    async function updateTeacherVoice(teacherId, mayaVoice) {
      const res = await fetch('/api/admin/teachers/' + encodeURIComponent(teacherId) + '/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mayaVoice }),
      });
      const data = await res.json();
      if (data.ok) {
        const btn = document.querySelector('button[data-tid="' + teacherId + '"][data-voice]');
        if (btn) btn.dataset.voice = mayaVoice;
        showToast('Saved ' + teacherId + ' → Maya 2 voice: ' + mayaVoice + ' (' + data.savedTo + ')');
      } else {
        showToast(data.error || 'Failed to update voice', true);
      }
    }

    function copyColabCmd(teacherId, voice) {
      const url = window.location.origin + '/api/admin/colab-batch/' + encodeURIComponent(teacherId) + '?voice=' + encodeURIComponent(voice);
      const cmd = '!curl -sL "' + url + '" -o /content/batch.json && echo "Ready for Maya 2 (' + voice + ')"';
      navigator.clipboard?.writeText(cmd);
      showToast('Colab sync command copied for ' + teacherId + ' (' + voice + ')!');
    }

    async function loadProgress() {
      const res = await fetch('/api/admin/progress');
      const data = await res.json();
      document.getElementById('pBody').innerHTML = (data.children || []).length
        ? data.children.map(c =>
            '<tr class="hover:bg-slate-800/40">' +
              '<td class="px-4 py-3 font-bold text-white">' + c.childId + '</td>' +
              '<td class="px-4 py-3">' + c.totalAnswered + '</td>' +
              '<td class="px-4 py-3 text-emerald-400 font-bold">' + c.totalCorrect + '</td>' +
              '<td class="px-4 py-3 text-amber-400 font-bold">' + c.bestStreak + '</td>' +
              '<td class="px-4 py-3">' + (c.daysPlayed?.length || 0) + '</td>' +
              '<td class="px-4 py-3 text-right"><button data-cname="' + c.childId + '" onclick="copyNameAudioPrompt(this.dataset.cname)" class="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20">Copy Name Audio Prompt</button></td>' +
            '</tr>'
          ).join('')
        : '<tr><td colspan="6" class="px-4 py-6 text-center text-slate-500">No child names or progress recorded yet.</td></tr>';
    }

    function copyNameAudioPrompt(name) {
      const lines = [
        'for tid, voice in [("meethi_madam","Ahana"),("scientist","Ritvik"),("aryabhata","Siddhant"),("danda_sir","Abhay"),("gappu_robot","Nakul")]:',
        '    sf.write(f"/tmp/name_{tid}_hi.wav", tts.generate("शाबाश ' + name + '! बिल्कुल सही जवाब!", lang="hi", voice=voice, normalize=True), 24000)',
        '    sf.write(f"/tmp/name_{tid}_en.wav", tts.generate("Great job, ' + name + '! That is right!", lang="en", voice=voice, normalize=True), 24000)'
      ];
      navigator.clipboard?.writeText(lines.join('\\n'));
      showToast('Copied ALL-5-MODELS Name Audio command for "' + name + '"!');
    }

    async function logoutAdmin() {
      await fetch('/api/admin/logout', { method: 'POST' });
      window.location.reload();
    }

    loadHealth();
    showTab(tabFromPath(), null, false);
  </script>
</body>
</html>`;
}
