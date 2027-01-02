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
        <button onclick="showTab('dialogues', this)" class="nav-btn flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-slate-400 hover:bg-slate-800/70 hover:text-white transition">
          <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>
          Dialogue Versions
          <span class="ml-auto rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">v1/v2</span>
        </button>
        <button onclick="showTab('progress', this)" class="nav-btn flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-slate-400 hover:bg-slate-800/70 hover:text-white transition">
          <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
          Child Progress
        </button>
        <button onclick="showTab('reports', this)" class="nav-btn flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-slate-400 hover:bg-slate-800/70 hover:text-white transition">
          <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>
          Bug Reports
          <span id="navReportCount" class="ml-auto rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">0</span>
        </button>
        <button data-tab="qa" onclick="showTab('qa', this)" class="nav-btn flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-300 hover:bg-slate-800/70 transition">
          <svg class="h-4 w-4 text-emerald-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
          QA Test Center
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
        <button onclick="showTab('dialogues')" class="shrink-0 rounded-md bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">Dialogues</button>
        <button onclick="showTab('progress')" class="shrink-0 rounded-md bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">Progress</button>
        <button onclick="showTab('reports')" class="shrink-0 rounded-md bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">Bug Reports</button>
        <button onclick="showTab('qa')" class="shrink-0 rounded-md bg-emerald-900/60 px-3 py-1 text-xs font-semibold text-emerald-200">QA Center</button>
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
                  <button onclick="showTab('dialogues')" class="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2.5 text-left text-xs font-semibold text-slate-200 hover:border-amber-500/50 transition">Manage Dialogue Versions (v1 / v2) &rarr;</button>
                  <button onclick="showTab('progress')" class="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2.5 text-left text-xs font-semibold text-slate-200 hover:border-amber-500/50 transition">View 7-Day Parent Reports &rarr;</button>
                  <button onclick="showTab('reports')" class="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2.5 text-left text-xs font-semibold text-slate-200 hover:border-rose-500/50 transition">Inspect User Bug Reports &rarr;</button>
                  <button onclick="showTab('qa')" class="w-full rounded-xl border border-emerald-800/60 bg-emerald-950/40 px-4 py-2.5 text-left text-xs font-semibold text-emerald-200 hover:border-emerald-400 transition">Open Automated QA Test Center &rarr;</button>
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

        <!-- DIALOGUE VERSIONS TAB -->
        <section id="tab-dialogues" class="tab-panel hidden space-y-6">
          <div class="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="text-sm font-bold text-white">Dialogue Versions (v1 / v2 / v3)</h2>
                <p class="text-xs text-slate-400">Paste or upload Claude-generated character dialogue JSON, save as a new version, and switch active versions live with 1 click.</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="loadDialogueTemplate()" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-500/50 transition">Load Template JSON</button>
                <label class="cursor-pointer rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 transition">
                  Upload .json File
                  <input id="dlgFileInput" type="file" accept=".json,application/json" onchange="handleDialogueFileUpload(this)" class="hidden" />
                </label>
                <button type="button" onclick="formatDialogueJson()" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 transition">Format JSON</button>
              </div>
            </div>

            <div id="dlgMsg" class="hidden rounded-lg px-3 py-2 text-xs font-semibold"></div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-4 text-xs">
              <div>
                <label class="mb-1 block text-[11px] font-semibold text-slate-400">Character / Teacher</label>
                <select id="dlgTeacher" class="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-semibold text-slate-100">
                  <option value="sheru">sheru (Sheru Lion)</option>
                  <option value="meethi_madam">meethi_madam (Meethi Madam)</option>
                  <option value="scientist">scientist (Scientist Uncle)</option>
                  <option value="aryabhata">aryabhata (Aryabhata Ji)</option>
                  <option value="danda_sir">danda_sir (Jadu Sir)</option>
                  <option value="gappu_robot">gappu_robot (Gappu Robot)</option>
                  <option value="guddi">guddi (Guddi Elephant)</option>
                  <option value="sheru">sheru (Sheru Sir)</option>
                </select>
              </div>
              <div>
                <label class="mb-1 block text-[11px] font-semibold text-slate-400">Language</label>
                <select id="dlgLang" class="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-semibold text-slate-100">
                  <option value="hi">Hindi (hi)</option>
                  <option value="en">English (en)</option>
                </select>
              </div>
              <div>
                <label class="mb-1 block text-[11px] font-semibold text-slate-400">Version Name</label>
                <input id="dlgVersion" value="v2" placeholder="e.g. v2, v3, diwali-v1" class="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none" />
              </div>
              <div>
                <label class="mb-1 block text-[11px] font-semibold text-slate-400">Notes (optional)</label>
                <input id="dlgNotes" placeholder="e.g. Funnier touch lines from Claude" class="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none" />
              </div>
            </div>

            <div>
              <label class="mb-1 block text-[11px] font-semibold text-slate-400">Dialogue Pack JSON (<code class="text-amber-300">welcome, praise, wrong, farewell, touch.{head, nose, stomach}</code>)</label>
              <textarea id="dlgJson" rows="10" spellcheck="false" placeholder='Paste JSON here, e.g. { "welcome": ["..."], "praise": ["..."], "wrong": ["..."], "farewell": ["..."], "touch": { "head": ["..."], "nose": ["..."], "stomach": ["..."] } }' class="w-full rounded-xl border border-slate-700 bg-slate-950 p-3.5 font-mono text-xs text-emerald-300 placeholder-slate-600 focus:border-amber-500 focus:outline-none"></textarea>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3">
              <label class="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 cursor-pointer select-none">
                <input id="dlgSetActive" type="checkbox" checked class="h-4 w-4 rounded border-slate-600 bg-slate-950 text-amber-500 focus:ring-amber-500" />
                Set this version Active immediately on save
              </label>
              <button type="button" onclick="saveDialoguePack()" class="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-sm hover:bg-amber-400 transition">Validate &amp; Save Version</button>
            </div>
          </div>

          <div class="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden">
            <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/60 px-4 py-3">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="text-xs font-bold uppercase tracking-wider text-slate-300">Saved Versions</h3>
                <span id="dlgCountBadge" class="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-amber-300">0 packs</span>
              </div>
              <div class="flex flex-wrap items-center gap-2 text-xs">
                <select id="dlgFilterTeacher" onchange="renderDialogues()" class="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-200">
                  <option value="">All Teachers</option>
                  <option value="sheru">sheru</option>
                  <option value="meethi_madam">meethi_madam</option>
                  <option value="scientist">scientist</option>
                  <option value="aryabhata">aryabhata</option>
                  <option value="danda_sir">danda_sir</option>
                  <option value="gappu_robot">gappu_robot</option>
                  <option value="guddi">guddi</option>
                  <option value="sheru">sheru</option>
                </select>
                <select id="dlgFilterLang" onchange="renderDialogues()" class="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-200">
                  <option value="">All Languages</option>
                  <option value="hi">Hindi (hi)</option>
                  <option value="en">English (en)</option>
                </select>
                <button type="button" onclick="loadDialogues()" class="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition">Refresh</button>
              </div>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-slate-800 bg-slate-950/40 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th class="px-4 py-3">Teacher</th>
                    <th class="px-4 py-3">Lang</th>
                    <th class="px-4 py-3">Version</th>
                    <th class="px-4 py-3">Status</th>
                    <th class="px-4 py-3">Lines Summary</th>
                    <th class="px-4 py-3">Notes</th>
                    <th class="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody id="dlgBody" class="divide-y divide-slate-800/70"></tbody>
              </table>
            </div>
          </div>
        </section>

        <!-- PROGRESS TAB -->
        <section id="tab-progress" class="tab-panel hidden space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-bold text-white">Active Users, Installs &amp; Child Progress</h2>
              <p id="pSummaryMeta" class="text-[11px] text-slate-400">Loading user stats...</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <label class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200">
                <input id="pOnlyEngaged" type="checkbox" onchange="pPage=1;renderProgressPage()" class="accent-emerald-400" />
                <span>Hide 0-Answer Bots</span>
              </label>
              <button id="pAutoBtn" onclick="toggleProgressAuto()" class="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300">🟢 Live 10s: ON</button>
              <button onclick="loadProgress()" class="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800">Refresh</button>
            </div>
          </div>


          <div class="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-slate-800 bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th class="px-3 py-3 w-10">#</th>
                    <th class="px-4 py-3">Child Name / ID</th>
                    <th class="px-4 py-3">Location</th>
                    <th class="px-4 py-3">Platform</th>
                    <th class="px-4 py-3">Answered</th>
                    <th class="px-4 py-3">Correct</th>
                    <th class="px-4 py-3">Best Streak</th>
                    <th class="px-4 py-3">Last Active</th>
                    <th class="px-4 py-3 text-right">Name Audio Prompt</th>
                  </tr>
                </thead>
                <tbody id="pBody" class="divide-y divide-slate-800/70"></tbody>
              </table>
            </div>
            <div id="pPager" class="flex items-center justify-between border-t border-slate-800 bg-slate-950/40 px-4 py-2.5 text-xs text-slate-300">
              <span id="pPageInfo">Page 1 / 1</span>
              <div class="flex items-center gap-2">
                <button id="pPrevBtn" onclick="if(pPage>1){pPage--;renderProgressPage()}" class="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 font-semibold hover:bg-slate-800 disabled:opacity-40">← Prev</button>
                <button id="pNextBtn" onclick="pPage++;renderProgressPage()" class="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 font-semibold hover:bg-slate-800 disabled:opacity-40">Next →</button>
              </div>
            </div>
          </div>
        </section>

        <!-- BUG REPORTS TAB -->
        <section id="tab-reports" class="tab-panel hidden space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div>
              <h2 class="text-sm font-bold text-white">Incoming Bug &amp; Support Reports</h2>
              <p class="text-xs text-slate-400">Zero child PII collected — only category, message &amp; technical context.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <select id="repFilterStatus" onchange="renderReports()" class="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-semibold text-slate-200">
                <option value="">All Statuses</option>
                <option value="open">Open Only</option>
                <option value="resolved">Resolved Only</option>
              </select>
              <select id="repFilterCat" onchange="renderReports()" class="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-semibold text-slate-200">
                <option value="">All Categories</option>
                <option value="audio">Audio / Voice</option>
                <option value="3d">3D Teacher</option>
                <option value="question">Question</option>
                <option value="slate">Writing Slate</option>
                <option value="other">Other</option>
              </select>
              <button type="button" onclick="loadReports()" class="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-semibold text-slate-200 hover:bg-slate-800 transition">Refresh</button>
            </div>
          </div>



          <div class="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-slate-800 bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th class="px-4 py-3">Category</th>
                    <th class="px-4 py-3">Message</th>
                    <th class="px-4 py-3">Context</th>
                    <th class="px-4 py-3">Timestamp</th>
                    <th class="px-4 py-3">Status</th>
                    <th class="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody id="repBody" class="divide-y divide-slate-800/70"></tbody>
              </table>
            </div>
          </div>
        </section>

        <!-- QA TEST CENTER TAB -->
        <section id="tab-qa" class="tab-panel hidden space-y-4">
          <div id="qaReleaseBanner" class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-950/30 p-4">
            <div>
              <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">क्या आज रिलीज़ कर सकते हैं?</p>
              <h2 id="qaReleaseVerdict" class="mt-0.5 text-base font-black text-amber-200">🟡 अभी पक्का नहीं — कोई ज़रूरी जाँच अभी चली नहीं है</h2>
              <p id="qaReleaseHint" class="mt-0.5 text-xs text-slate-300">पहले नीचे "⚡ झटपट जाँच" और "🚀 रिलीज़ से पहले पूरी जाँच" चलाएँ।</p>
            </div>
            <div class="flex items-center gap-2 text-xs">
              <span id="qaStatusPill" class="rounded-full bg-slate-800 px-3 py-1 font-bold text-slate-300">तैयार</span>
              <button id="qaCancelBtn" type="button" onclick="cancelQaRun()" class="hidden rounded-lg border border-rose-500/60 bg-rose-500/20 px-3 py-1.5 font-bold text-rose-200 hover:bg-rose-500/30 transition">रोकें</button>
              <button type="button" onclick="loadQaCenter()" class="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-semibold text-slate-200 hover:bg-slate-800 transition">रिफ़्रेश</button>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 xl:grid-cols-12 items-start">
            <div class="xl:col-span-6 space-y-4">
              <div id="qaSuitesGrid" class="grid grid-cols-1 gap-3 sm:grid-cols-2"></div>
            </div>

            <div class="xl:col-span-6 xl:sticky xl:top-4 rounded-2xl border border-slate-800 bg-slate-950/90 p-4 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <span id="qaSpinner" class="hidden h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent"></span>
                  <span id="qaActiveTitle" class="text-xs font-bold text-slate-200 truncate">बाईं तरफ़ से कोई भी जाँच चुनें — नतीजा यहीं दिखेगा</span>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <span id="qaStepCounter" class="font-mono text-[11px] text-slate-400">तैयार</span>
                  <button id="qaCopyLogBtn" type="button" onclick="copyQaLog(false)" class="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 transition cursor-pointer">Copy Log</button>
                  <button id="qaCopyAiBtn" type="button" onclick="copyQaLog(true)" class="rounded-lg border border-sky-500/50 bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25 transition cursor-pointer">Copy for AI</button>
                </div>
              </div>
              <div class="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div id="qaProgressBar" class="h-full w-0 bg-gradient-to-r from-emerald-400 to-sky-400 transition-all duration-300"></div>
              </div>
              <pre id="qaLogBox" class="h-[460px] overflow-y-auto rounded-xl border border-slate-800 bg-black/70 p-3 font-mono text-[11px] leading-relaxed text-emerald-300 whitespace-pre-wrap">बाईं तरफ़ किसी भी "जाँच चलाएँ" बटन पर क्लिक करो — लाइव लॉग बिना स्क्रॉल किए सीधे यहीं दिखेगा।</pre>
            </div>
          </div>

          <div class="overflow-hidden rounded-2xl border border-amber-500/40 bg-slate-900/70">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
              <div>
                <h3 class="text-xs font-bold text-amber-200">👂 पकड़े गए गलत उच्चारण / संदिग्ध शब्द (Play &amp; Check)</h3>
                <p id="qaAudioReportMeta" class="text-[11px] text-slate-400">लोड हो रहा है...</p>
              </div>
              <label class="cursor-pointer rounded-lg border border-sky-500/50 bg-sky-500/15 px-3 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25 transition">
                📤 Colab JSON अपलोड करें
                <input id="qaAudioReportInput" type="file" accept=".json,application/json" onchange="uploadAudioQaReport(event)" class="hidden" />
              </label>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-slate-800 bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th class="px-4 py-2.5">सही शब्द</th>
                    <th class="px-4 py-2.5">जो सुना गया</th>
                    <th class="px-4 py-2.5">आवाज़ / भाषा</th>
                    <th class="px-4 py-2.5">दिख रही गलती</th>
                    <th class="px-4 py-2.5 text-right">सुनें</th>
                  </tr>
                </thead>
                <tbody id="qaAudioReportBody" class="divide-y divide-slate-800/70"></tbody>
              </table>
            </div>
          </div>

          <div class="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
            <div class="border-b border-slate-800 px-4 py-3 text-xs font-bold text-slate-200">Recent QA Test Runs</div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-slate-800 bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th class="px-4 py-2.5">Suite</th>
                    <th class="px-4 py-2.5">Status</th>
                    <th class="px-4 py-2.5">Steps</th>
                    <th class="px-4 py-2.5">Started</th>
                    <th class="px-4 py-2.5 text-right">Logs</th>
                  </tr>
                </thead>
                <tbody id="qaRunsBody" class="divide-y divide-slate-800/70"></tbody>
              </table>
            </div>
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
    const TITLES = { overview: 'Dashboard Overview', questions: 'Questions Bank', audio: 'Voice & Audio Audit', teachers: '3D Teachers & Voice Locks', dialogues: 'Character Dialogue Versions (v1 / v2)', progress: 'Child Progress Reports', reports: 'Bug & Support Reports', qa: 'Automated QA Test Center' };
    const VALID_TABS = ['overview', 'questions', 'audio', 'teachers', 'dialogues', 'progress', 'reports', 'qa'];
    let cachedQuestions = [];
    let cachedDialoguePacks = [];
    let cachedReports = [];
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
      if (name === 'dialogues') loadDialogues();
      if (name === 'progress') loadProgress();
      if (name === 'reports') loadReports();
      if (name === 'qa') loadQaCenter();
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
        { id: 'guddi', name: 'गुड्डी हाथी (Guddi Elephant)', voice: 'Ahana', accent: 'from-emerald-400 to-teal-500' },
        { id: 'sheru', name: 'शेरू सर (Sheru Sir)', voice: 'Satvik', accent: 'from-amber-400 to-orange-500' },
      ];
      try {
        const tRes = await fetch('/api/teachers');
        const tData = await tRes.json();
        if (tData.ok && Array.isArray(tData.teachers) && tData.teachers.length) {
          const accentPalette = ['from-pink-500 to-rose-400', 'from-sky-500 to-cyan-400', 'from-amber-500 to-orange-400', 'from-violet-500 to-purple-400', 'from-sky-400 to-blue-500', 'from-emerald-400 to-teal-500', 'from-amber-400 to-orange-500'];
          const seen = new Set(teachers.map(x => x.id));
          tData.teachers.forEach((t, idx) => {
            if (!seen.has(t.id)) {
              teachers.push({ id: t.id, name: (t.nameHi || t.name || t.id) + ' (' + (t.nameEn || t.id) + ')', voice: t.mayaVoice || 'Satvik', accent: accentPalette[idx % accentPalette.length] });
            }
          });
        }
      } catch {}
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

    let pAllChildren = [];
    let pPage = 1;
    const P_PAGE_SIZE = 15;
    let pAutoEnabled = true;
    let pAutoTimer = null;

    function toggleProgressAuto() {
      pAutoEnabled = !pAutoEnabled;
      const btn = document.getElementById('pAutoBtn');
      if (btn) {
        btn.textContent = pAutoEnabled ? '🟢 Live 10s: ON' : '⚪ Live 10s: OFF';
        btn.className = pAutoEnabled
          ? 'rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300'
          : 'rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-slate-400';
      }
      if (!pAutoEnabled && pAutoTimer) { clearInterval(pAutoTimer); pAutoTimer = null; }
      if (pAutoEnabled) ensureProgressAutoTimer();
    }

    function ensureProgressAutoTimer() {
      if (pAutoTimer || !pAutoEnabled) return;
      pAutoTimer = setInterval(() => {
        const panel = document.getElementById('tab-progress');
        if (panel && !panel.classList.contains('hidden')) {
          void loadProgress(true);
        }
      }, 10000);
    }

    function renderProgressPage() {
      const onlyEngaged = Boolean(document.getElementById('pOnlyEngaged')?.checked);
      const filtered = onlyEngaged
        ? pAllChildren.filter(c => (c.totalAnswered || 0) > 0 || Boolean(c.displayName) || c.platform === 'android')
        : pAllChildren;
      const totalPages = Math.max(1, Math.ceil(filtered.length / P_PAGE_SIZE));
      if (pPage > totalPages) pPage = totalPages;
      const start = (pPage - 1) * P_PAGE_SIZE;
      const slice = filtered.slice(start, start + P_PAGE_SIZE);
      const nowMs = Date.now();

      const infoEl = document.getElementById('pPageInfo');
      if (infoEl) infoEl.textContent = 'Page ' + pPage + ' / ' + totalPages + ' (' + filtered.length + ' shown)';
      const prevBtn = document.getElementById('pPrevBtn');
      const nextBtn = document.getElementById('pNextBtn');
      if (prevBtn) prevBtn.disabled = pPage <= 1;
      if (nextBtn) nextBtn.disabled = pPage >= totalPages;

      document.getElementById('pBody').innerHTML = slice.length
        ? slice.map((c, idx) => {
            const serial = start + idx + 1;
            const loc = [c.city, c.region, c.country].filter(Boolean).join(', ') || '—';
            const ts = Date.parse(c.lastSeenAt || c.updatedAt || '');
            const isLive = Number.isFinite(ts) && (nowMs - ts) <= 5 * 60 * 1000;
            const liveBadge = isLive
              ? '<span class="ml-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300"><span class="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"></span>LIVE</span>'
              : '';
            const label = c.displayName
              ? '<div class="font-bold text-white">' + escHtml(c.displayName) + liveBadge + '</div><div class="text-[10px] font-mono text-slate-400">' + escHtml(c.childId) + '</div>'
              : '<div class="font-bold text-white">' + escHtml(c.childId) + liveBadge + '</div>';
            const plat = c.platform === 'android'
              ? '<span class="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">Android</span>'
              : '<span class="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">' + escHtml(c.platform || 'web') + '</span>';
            const seen = Number.isFinite(ts) ? new Date(ts).toLocaleString() : '—';
            return '<tr class="hover:bg-slate-800/40' + (isLive ? ' bg-emerald-950/20' : '') + '">' +
              '<td class="px-3 py-3 font-mono text-[11px] text-slate-400">' + serial + '</td>' +
              '<td class="px-4 py-3">' + label + '</td>' +
              '<td class="px-4 py-3 text-slate-300">' + escHtml(loc) + '</td>' +
              '<td class="px-4 py-3">' + plat + '</td>' +
              '<td class="px-4 py-3">' + c.totalAnswered + '</td>' +
              '<td class="px-4 py-3 text-emerald-400 font-bold">' + c.totalCorrect + '</td>' +
              '<td class="px-4 py-3 text-amber-400 font-bold">' + c.bestStreak + '</td>' +
              '<td class="px-4 py-3 text-[11px] text-slate-400">' + escHtml(seen) + '</td>' +
              '<td class="px-4 py-3 text-right"><button data-cname="' + escHtml(c.displayName || c.childId) + '" onclick="copyNameAudioPrompt(this.dataset.cname)" class="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20">Copy Name Audio Prompt</button></td>' +
            '</tr>';
          }).join('')
        : '<tr><td colspan="9" class="px-4 py-6 text-center text-slate-500">No child names or progress recorded yet.</td></tr>';
    }

    async function loadProgress(silent) {
      ensureProgressAutoTimer();
      const res = await fetch('/api/admin/progress');
      const data = await res.json();
      const list = (data.children || []).slice().sort((a, b) =>
        String(b.lastSeenAt || b.updatedAt || '').localeCompare(String(a.lastSeenAt || a.updatedAt || ''))
      );
      pAllChildren = list;
      const nowMs = Date.now();
      const todayIso = new Date().toISOString().slice(0, 10);
      const liveNow = list.filter(c => {
        const ts = Date.parse(c.lastSeenAt || c.updatedAt || '');
        return Number.isFinite(ts) && (nowMs - ts) <= 5 * 60 * 1000;
      }).length;
      const activeToday = list.filter(c => String(c.lastSeenAt || c.updatedAt || '').slice(0, 10) === todayIso).length;
      const androidCount = list.filter(c => c.platform === 'android').length;
      const webCount = list.length - androidCount;
      const metaEl = document.getElementById('pSummaryMeta');
      if (metaEl) {
        metaEl.textContent = '🟢 Live (5m): ' + liveNow + ' · Total Users: ' + list.length + ' · Active Today: ' + activeToday + ' · Android: ' + androidCount + ' · Web: ' + webCount;
      }
      renderProgressPage();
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

    function escHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function loadDialogueTemplate() {
      const teacher = document.getElementById('dlgTeacher').value || 'sheru';
      const lang = document.getElementById('dlgLang').value || 'hi';
      const sample = lang === 'en'
        ? {
            welcome: ['Roar! Hello superstar! Ready to play?', 'Yay! Let us learn something awesome today!'],
            praise: ['Roar-some! That is 100% right!', 'Woohoo! You nailed it!'],
            wrong: ['Nice try! Let us give it one more shot!', 'Almost there, friend! Try again!'],
            farewell: ['Great job today! See you soon!', 'Bye-bye superstar! Come back to play!'],
            touch: {
              head: ['Hehe! Thanks for the gentle head pat!'],
              nose: ['Boop! Careful, my nose is ticklish!'],
              stomach: ['Hahaha! Stop tickling my tummy!']
            }
          }
        : {
            welcome: ['रॉर! नमस्ते दोस्त! चलो मज़ेदार खेल शुरू करें!', 'अरे वाह! तुम आ गए, आज खूब मज़ा आएगा!'],
            praise: ['शाबाश! बिल्कुल सही जवाब दिया तुमने!', 'वाह सुपरस्टार! कमाल कर दिया!'],
            wrong: ['कोई बात नहीं दोस्त, एक बार फिर से कोशिश करो!', 'थोड़ा और सोचो, तुम कर सकते हो!'],
            farewell: ['बहुत मज़ा आया! कल फिर मिलेंगे, बाय-बाय!', 'शाबाश आज के खेल के लिए, जल्दी वापस आना!'],
            touch: {
              head: ['हेहे! सिर पर प्यार से हाथ फेरा, बहुत अच्छा लगा!'],
              nose: ['बूप! मेरी नाक पर गुदगुदी मत करो, आच्छी!'],
              stomach: ['हाहाहा! पेट में गुदगुदी मत करो, हँसी आ रही है!']
            }
          };
      document.getElementById('dlgJson').value = JSON.stringify(sample, null, 2);
      showToast('Loaded ' + lang.toUpperCase() + ' template for ' + teacher);
    }

    function handleDialogueFileUpload(input) {
      const file = input?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result || '');
        document.getElementById('dlgJson').value = text;
        try {
          const parsed = JSON.parse(text);
          if (parsed.teacher) {
            const sel = document.getElementById('dlgTeacher');
            if ([...sel.options].some(o => o.value === parsed.teacher)) sel.value = parsed.teacher;
          }
          if (parsed.lang === 'hi' || parsed.lang === 'en') {
            document.getElementById('dlgLang').value = parsed.lang;
          }
          if (parsed.version) {
            document.getElementById('dlgVersion').value = parsed.version;
          }
          if (parsed.notes) {
            document.getElementById('dlgNotes').value = parsed.notes;
          }
          showToast('Loaded JSON file: ' + file.name);
        } catch {
          showToast('File loaded, but JSON has syntax errors — check before saving.', true);
        }
        input.value = '';
      };
      reader.readAsText(file);
    }

    function formatDialogueJson() {
      const ta = document.getElementById('dlgJson');
      try {
        const parsed = JSON.parse(ta.value);
        ta.value = JSON.stringify(parsed, null, 2);
        showToast('JSON formatted cleanly');
      } catch (err) {
        showToast('Invalid JSON: ' + (err?.message || 'parse error'), true);
      }
    }

    async function loadDialogues() {
      const body = document.getElementById('dlgBody');
      body.innerHTML = '<tr><td colspan="7" class="px-4 py-6 text-center text-slate-400">Loading dialogue versions...</td></tr>';
      try {
        const res = await fetch('/api/admin/dialogues');
        const data = await res.json();
        cachedDialoguePacks = data.packs || [];
        document.getElementById('dlgCountBadge').textContent = cachedDialoguePacks.length + ' pack' + (cachedDialoguePacks.length === 1 ? '' : 's');
        renderDialogues();
      } catch {
        body.innerHTML = '<tr><td colspan="7" class="px-4 py-6 text-center text-rose-400">Failed to load dialogue packs.</td></tr>';
      }
    }

    function renderDialogues() {
      const tFilter = document.getElementById('dlgFilterTeacher')?.value || '';
      const lFilter = document.getElementById('dlgFilterLang')?.value || '';
      const list = cachedDialoguePacks.filter(p =>
        (!tFilter || p.teacher === tFilter) && (!lFilter || p.lang === lFilter)
      );
      const body = document.getElementById('dlgBody');
      if (!list.length) {
        body.innerHTML = '<tr><td colspan="7" class="px-4 py-6 text-center text-slate-500">No dialogue packs match this filter.</td></tr>';
        return;
      }
      body.innerHTML = list.map(p => {
        const l = p.lines || {};
        const t = l.touch || {};
        const touchTotal = (t.head?.length || 0) + (t.nose?.length || 0) + (t.stomach?.length || 0);
        const summary = 'W:' + (l.welcome?.length || 0) + ' • P:' + (l.praise?.length || 0) + ' • X:' + (l.wrong?.length || 0) + ' • F:' + (l.farewell?.length || 0) + ' • Touch:' + touchTotal;
        const statusBadge = p.active
          ? '<span class="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300"><span class="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>ACTIVE</span>'
          : '<span class="inline-flex items-center rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-400">Standby</span>';
        const activateBtn = p.active
          ? '<button disabled class="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 opacity-60 cursor-default">Active</button>'
          : '<button data-teacher="' + escHtml(p.teacher) + '" data-lang="' + escHtml(p.lang) + '" data-version="' + escHtml(p.version) + '" onclick="activateDialoguePack(this.dataset.teacher, this.dataset.lang, this.dataset.version)" class="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400 transition">Set Active</button>';
        return '<tr class="hover:bg-slate-800/40 transition">' +
          '<td class="px-4 py-3 font-mono font-bold text-white">' + escHtml(p.teacher) + '</td>' +
          '<td class="px-4 py-3"><span class="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-300">' + escHtml(p.lang).toUpperCase() + '</span></td>' +
          '<td class="px-4 py-3 font-mono font-bold text-amber-300">' + escHtml(p.version) + '</td>' +
          '<td class="px-4 py-3">' + statusBadge + '</td>' +
          '<td class="px-4 py-3 font-mono text-[11px] text-slate-300">' + summary + '</td>' +
          '<td class="px-4 py-3 text-slate-400 max-w-xs truncate" title="' + escHtml(p.notes || '') + '">' + escHtml(p.notes || '—') + '</td>' +
          '<td class="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">' +
            '<button data-pid="' + escHtml(p.id) + '" onclick="loadPackIntoEditor(this.dataset.pid)" class="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800">Inspect</button>' +
            activateBtn +
          '</td>' +
        '</tr>';
      }).join('');
    }

    function loadPackIntoEditor(packId) {
      const pack = cachedDialoguePacks.find(p => p.id === packId);
      if (!pack) return;
      const sel = document.getElementById('dlgTeacher');
      if ([...sel.options].some(o => o.value === pack.teacher)) sel.value = pack.teacher;
      document.getElementById('dlgLang').value = pack.lang;
      document.getElementById('dlgVersion').value = pack.version;
      document.getElementById('dlgNotes').value = pack.notes || '';
      document.getElementById('dlgJson').value = JSON.stringify(pack.lines, null, 2);
      document.getElementById('dlgSetActive').checked = Boolean(pack.active);
      showToast('Loaded ' + pack.teacher + ' (' + pack.lang + ') ' + pack.version + ' into editor');
    }

    async function saveDialoguePack() {
      const msg = document.getElementById('dlgMsg');
      const teacher = document.getElementById('dlgTeacher').value;
      const lang = document.getElementById('dlgLang').value;
      const version = document.getElementById('dlgVersion').value.trim();
      const notes = document.getElementById('dlgNotes').value.trim();
      const active = document.getElementById('dlgSetActive').checked;
      const jsonText = document.getElementById('dlgJson').value.trim();

      if (!version || !jsonText) {
        msg.className = 'rounded-lg border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300';
        msg.textContent = 'Version name and Dialogue JSON are required.';
        return;
      }

      let parsed;
      try {
        parsed = JSON.parse(jsonText);
      } catch (err) {
        msg.className = 'rounded-lg border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300';
        msg.textContent = 'Invalid JSON: ' + (err?.message || 'Could not parse JSON');
        return;
      }

      const res = await fetch('/api/admin/dialogues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teacher, lang, version, notes, active, lines: parsed }),
      });
      const data = await res.json();
      if (data.ok) {
        msg.className = 'rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300';
        msg.textContent = 'Saved ' + data.pack.teacher + ' (' + data.pack.lang + ') ' + data.pack.version + (data.pack.active ? ' — now ACTIVE!' : ' — saved as standby.');
        showToast('Saved dialogue pack ' + data.pack.teacher + ' ' + data.pack.version);
        loadDialogues();
      } else {
        msg.className = 'rounded-lg border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300';
        msg.textContent = data.error || 'Failed to save dialogue pack.';
      }
    }

    async function activateDialoguePack(teacher, lang, version) {
      const res = await fetch('/api/admin/dialogues/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teacher, lang, version }),
      });
      const data = await res.json();
      if (data.ok) {
        showToast('Active version for ' + teacher + ' (' + lang + ') switched to ' + version + '!');
        loadDialogues();
      } else {
        showToast(data.error || 'Failed to activate version', true);
      }
    }

    async function loadReports() {
      const body = document.getElementById('repBody');
      if (body) body.innerHTML = '<tr><td colspan="6" class="px-4 py-6 text-center text-slate-400">Loading bug reports...</td></tr>';
      try {
        const res = await fetch('/api/admin/reports');
        const data = await res.json();
        cachedReports = data.reports || [];
        updateReportBadge(data.openCount ?? cachedReports.filter(r => r.status === 'open').length);
        renderReports();
      } catch {
        if (body) body.innerHTML = '<tr><td colspan="6" class="px-4 py-6 text-center text-rose-400">Failed to load bug reports.</td></tr>';
      }
    }

    function updateReportBadge(openCount) {
      const el = document.getElementById('navReportCount');
      if (!el) return;
      el.textContent = String(openCount || 0);
      el.className = openCount > 0
        ? 'ml-auto rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300'
        : 'ml-auto rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-400';
    }

    function formatReportTime(iso) {
      if (!iso) return '—';
      try {
        return new Date(iso).toLocaleString();
      } catch {
        return String(iso);
      }
    }

    function renderReports() {
      const body = document.getElementById('repBody');
      if (!body) return;
      const st = document.getElementById('repFilterStatus')?.value || '';
      const cat = document.getElementById('repFilterCat')?.value || '';
      const list = cachedReports.filter(r => (!st || r.status === st) && (!cat || r.category === cat));
      if (!list.length) {
        body.innerHTML = '<tr><td colspan="6" class="px-4 py-8 text-center text-slate-500">No bug reports in this filter.</td></tr>';
        return;
      }
      const catStyles = {
        audio: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
        '3d': 'border-amber-500/40 bg-amber-500/15 text-amber-300',
        question: 'border-violet-500/40 bg-violet-500/15 text-violet-300',
        slate: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
        other: 'border-slate-600 bg-slate-800 text-slate-300',
      };
      body.innerHTML = list.map(r => {
        const cStyle = catStyles[r.category] || catStyles.other;
        const isResolved = r.status === 'resolved';
        const statusBadge = isResolved
          ? '<span class="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300"><span class="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>Resolved</span>'
          : '<span class="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-300"><span class="h-1.5 w-1.5 rounded-full bg-rose-400 animate-pulse"></span>Open</span>';
        const ctxParts = [
          'teacher: ' + escHtml(r.teacher || '—'),
          'lang: ' + escHtml((r.lang || 'hi').toUpperCase()),
          r.questionId ? ('Q#' + escHtml(r.questionId)) : null,
          r.screen ? ('screen: ' + escHtml(r.screen)) : null,
          r.appVersion ? ('v' + escHtml(r.appVersion)) : null,
        ].filter(Boolean);
        const actionBtn = isResolved
          ? '<span class="text-[11px] font-semibold text-slate-500">Done</span>'
          : '<button data-rid="' + escHtml(r.id) + '" onclick="resolveReport(this.dataset.rid)" class="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400 transition">Mark Resolved</button>';
        return '<tr class="hover:bg-slate-800/40 transition align-top">' +
          '<td class="px-4 py-3 whitespace-nowrap"><span class="inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ' + cStyle + '">' + escHtml(r.category) + '</span></td>' +
          '<td class="px-4 py-3 max-w-md text-slate-100 whitespace-pre-wrap break-words">' + escHtml(r.message) + '</td>' +
          '<td class="px-4 py-3 font-mono text-[11px] text-slate-300"><div class="flex flex-wrap gap-1">' +
            ctxParts.map(p => '<span class="rounded bg-slate-800/90 px-1.5 py-0.5">' + p + '</span>').join('') +
          '</div></td>' +
          '<td class="px-4 py-3 whitespace-nowrap text-slate-400 text-[11px]">' + escHtml(formatReportTime(r.createdAt)) + '</td>' +
          '<td class="px-4 py-3 whitespace-nowrap">' + statusBadge + '</td>' +
          '<td class="px-4 py-3 text-right whitespace-nowrap">' + actionBtn + '</td>' +
        '</tr>';
      }).join('');
    }

    async function resolveReport(id) {
      const res = await fetch('/api/admin/reports/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (data.ok) {
        showToast('Report ' + id + ' marked as resolved!');
        loadReports();
      } else {
        showToast(data.error || 'Failed to resolve report', true);
      }
    }

    let qaPollTimer = null;
    let qaActiveRunId = null;

    function qaStatusLabel(status) {
      if (status === 'PASS') return 'ठीक है';
      if (status === 'FAIL') return 'गड़बड़ है';
      if (status === 'SKIPPED') return 'जाँच हुई ही नहीं';
      if (status === 'RUNNING') return 'चल रही है...';
      if (status === 'REVIEW') return 'देखें';
      if (status === 'CANCELLED') return 'रोकी गई';
      return 'तैयार';
    }

    function qaStepsSummary(r) {
      if (!r) return '';
      if (r.status === 'SKIPPED') return 'सेटअप बाकी है, डेवलपर को बताएँ';
      if (r.failedSteps > 0) return r.totalSteps + ' में से ' + r.failedSteps + ' में दिक़्क़त';
      if (r.status === 'PASS') return r.totalSteps + ' में से ' + r.totalSteps + ' ठीक';
      return r.passedSteps + '/' + r.totalSteps + ' ठीक';
    }

    function qaBadge(status) {
      const map = {
        PASS: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        FAIL: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
        RUNNING: 'bg-amber-500/20 text-amber-200 border-amber-500/40 animate-pulse',
        SKIPPED: 'bg-slate-700/60 text-slate-300 border-slate-500/50',
        REVIEW: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
        CANCELLED: 'bg-slate-700/60 text-slate-300 border-slate-600',
      };
      const cls = map[status] || 'bg-slate-800 text-slate-300 border-slate-700';
      return '<span class="inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ' + cls + '">' + escHtml(qaStatusLabel(status)) + '</span>';
    }

    function updateReleaseBanner(runs) {
      const banner = document.getElementById('qaReleaseBanner');
      const verdict = document.getElementById('qaReleaseVerdict');
      const hint = document.getElementById('qaReleaseHint');
      if (!banner || !verdict || !hint) return;
      const latestBySuite = {};
      for (const r of (runs || [])) {
        if (!latestBySuite[r.suiteId]) latestBySuite[r.suiteId] = r;
      }
      const smoke = latestBySuite['smoke'];
      const full = latestBySuite['full'];
      const failed = Object.values(latestBySuite).filter((r) => r.status === 'FAIL');
      if (failed.length > 0) {
        const f = failed[0];
        banner.className = 'flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/50 bg-rose-950/35 p-4';
        verdict.className = 'mt-0.5 text-base font-black text-rose-200';
        verdict.textContent = '🔴 नहीं: ' + f.suiteName + ' में ' + f.failedSteps + ' दिक़्क़त';
        hint.textContent = 'पहले उसका लॉग देखकर ("Copy for AI") ठीक करवाएँ, फिर दोबारा चलाएँ।';
      } else if (full && full.status === 'PASS' && smoke && smoke.status === 'PASS') {
        banner.className = 'flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/50 bg-emerald-950/35 p-4';
        verdict.className = 'mt-0.5 text-base font-black text-emerald-200';
        verdict.textContent = '🟢 ऑटो जाँच ठीक: अब फ़ोन पर एक बार खुद देखें';
        hint.textContent = 'ध्यान दें: उच्चारण और "टुक" की आवाज़ अलग से सुनकर (या Colab जाँच से) पक्का करें।';
      } else {
        banner.className = 'flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-950/30 p-4';
        verdict.className = 'mt-0.5 text-base font-black text-amber-200';
        verdict.textContent = '🟡 अभी पक्का नहीं: कोई ज़रूरी जाँच बाकी है';
        hint.textContent = 'रिलीज़ से पहले "⚡ झटपट जाँच" और "🚀 रिलीज़ से पहले पूरी जाँच" ज़रूर चलाएँ।';
      }
    }

    let qaCurrentAudio = null;

    function playQaFlaggedClip(file) {
      if (qaCurrentAudio) {
        qaCurrentAudio.pause();
        qaCurrentAudio = null;
      }
      const audio = new Audio('/api/admin/audio-file?file=' + encodeURIComponent(file));
      qaCurrentAudio = audio;
      audio.play().catch(() => showToast('ऑडियो प्ले नहीं हो पाया।', true));
    }

    async function loadAudioQaReport() {
      try {
        const res = await fetch('/api/admin/qa/audio-report');
        const data = await res.json();
        const meta = document.getElementById('qaAudioReportMeta');
        const body = document.getElementById('qaAudioReportBody');
        if (!data.ok || !body) return;
        const rep = data.report || {};
        const items = rep.items || [];
        if (meta) {
          const srcTxt = rep.source === 'verified_listen_sample'
            ? 'सुनकर पकड़े गए नमूने (' + items.length + ' खराब) — पूरी 4,801 रिपोर्ट के लिए Colab JSON अपलोड करें'
            : (rep.totalScanned || 0) + ' जाँची गईं · ' + (rep.flaggedCount || items.length) + ' संदिग्ध शब्द';
          meta.textContent = srcTxt;
        }
        if (!items.length) {
          body.innerHTML = '<tr><td colspan="5" class="px-4 py-5 text-center text-slate-500">अभी कोई खराब शब्द रिपोर्ट अपलोड नहीं हुई है।</td></tr>';
          return;
        }
        body.innerHTML = items.map((it) =>
          '<tr class="hover:bg-slate-900/60">' +
            '<td class="px-4 py-2.5 font-bold text-white">' + escHtml(it.expected_text || it.clip_id) + '<div class="font-mono text-[10px] font-normal text-slate-500">' + escHtml(it.clip_id) + '</div></td>' +
            '<td class="px-4 py-2.5 font-semibold text-rose-300">' + escHtml(it.heard_text || '—') + '</td>' +
            '<td class="px-4 py-2.5 text-[11px] text-slate-300">' + escHtml((it.voice || '—') + ' · ' + (it.lang || '').toUpperCase()) + '</td>' +
            '<td class="px-4 py-2.5 text-[11px] text-amber-200">' + escHtml(it.reason || '') + '</td>' +
            '<td class="px-4 py-2.5 text-right"><button type="button" onclick="playQaFlaggedClip(\\\'' + escHtml(it.file || '') + '\\\')" class="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer">▶ सुनें</button></td>' +
          '</tr>'
        ).join('');
      } catch {}
    }

    async function uploadAudioQaReport(ev) {
      const f = ev && ev.target && ev.target.files ? ev.target.files[0] : null;
      if (!f) return;
      try {
        const text = await f.text();
        const parsed = JSON.parse(text);
        const res = await fetch('/api/admin/qa/audio-report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(parsed),
        });
        const data = await res.json();
        if (!data.ok) {
          showToast(data.error || 'रिपोर्ट अपलोड फ़ेल', true);
          return;
        }
        showToast('ऑडियो रिपोर्ट अपलोड हो गई!');
        loadAudioQaReport();
      } catch {
        showToast('सही audio_qa_report.json फ़ाइल चुनें।', true);
      }
      ev.target.value = '';
    }

    async function loadQaCenter() {
      loadAudioQaReport();
      try {
        const res = await fetch('/api/admin/qa/suites');
        const data = await res.json();
        if (!data.ok) return;
        const runs = data.runs || [];
        updateReleaseBanner(runs);
        const latestBySuite = {};
        for (const r of runs) {
          if (!latestBySuite[r.suiteId]) latestBySuite[r.suiteId] = r;
        }
        const grid = document.getElementById('qaSuitesGrid');
        if (grid) {
          grid.innerHTML = (data.suites || []).map((s) => {
            const last = latestBySuite[s.id];
            const lastLine = last
              ? '<div class="flex items-center justify-between gap-2 text-[11px]">' + qaBadge(last.status) + '<span class="text-slate-400">' + escHtml(qaStepsSummary(last)) + '</span></div>' +
                '<div class="text-[10px] text-slate-500">आख़िरी जाँच: ' + escHtml(formatReportTime(last.startedAt)) + '</div>'
              : '<div class="text-[11px] text-slate-500">अभी तक नहीं चली</div>';
            const caveat = s.id === 'audio_cutoffs'
              ? '<div class="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[10px] text-amber-200">नोट: उच्चारण और "टुक" की आवाज़ इसमें नहीं जाँची गई।</div>'
              : '';
            const details = s.techDetails
              ? '<details class="text-[10px] text-slate-500"><summary class="cursor-pointer hover:text-slate-300">Details</summary><p class="mt-1 font-mono">' + escHtml(s.techDetails) + '</p></details>'
              : '';
            return '<div class="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4 gap-3">' +
              '<div class="space-y-2">' +
                '<div class="flex items-center justify-between gap-2">' +
                  '<h3 class="text-xs font-bold text-white">' + escHtml(s.name) + '</h3>' +
                  '<span class="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">~' + s.estimatedSec + 's</span>' +
                '</div>' +
                '<p class="text-[11px] leading-relaxed text-slate-300">' + escHtml(s.description) + '</p>' +
                caveat +
                lastLine +
                details +
              '</div>' +
              '<button type="button" onclick="startQaSuite(\\\'' + escHtml(s.id) + '\\\')" class="w-full rounded-xl bg-emerald-500 px-3 py-2 text-xs font-black text-slate-950 hover:bg-emerald-400 transition cursor-pointer">▶ जाँच चलाएँ</button>' +
            '</div>';
          }).join('');
        }
        renderQaRuns(runs);
        if (data.activeRunId) {
          qaActiveRunId = data.activeRunId;
          pollQaRun(data.activeRunId);
        }
      } catch {}
    }

    function renderQaRuns(runs) {
      const body = document.getElementById('qaRunsBody');
      if (!body) return;
      if (!runs.length) {
        body.innerHTML = '<tr><td colspan="5" class="px-4 py-6 text-center text-slate-500">अभी कोई जाँच नहीं चली है।</td></tr>';
        return;
      }
      body.innerHTML = runs.map((r) =>
        '<tr class="hover:bg-slate-900/60">' +
          '<td class="px-4 py-2.5 font-semibold text-slate-100">' + escHtml(r.suiteName) + '</td>' +
          '<td class="px-4 py-2.5">' + qaBadge(r.status) + '</td>' +
          '<td class="px-4 py-2.5 text-[11px] text-slate-300">' + escHtml(qaStepsSummary(r)) + '</td>' +
          '<td class="px-4 py-2.5 text-[11px] text-slate-400">' + escHtml(formatReportTime(r.startedAt)) + '</td>' +
          '<td class="px-4 py-2.5 text-right whitespace-nowrap"><button type="button" onclick="inspectQaRun(\\\'' + escHtml(r.id) + '\\\')" class="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800">लॉग देखें</button> <button type="button" onclick="copyQaRunById(\\\'' + escHtml(r.id) + '\\\', true)" class="rounded-lg border border-sky-500/40 bg-sky-500/10 px-2 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/20">Copy AI</button></td>' +
        '</tr>'
      ).join('');
    }

    async function startQaSuite(suiteId) {
      const res = await fetch('/api/admin/qa/runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ suiteId }),
      });
      const data = await res.json();
      if (!data.ok) {
        showToast(data.error || 'Could not start QA suite', true);
        return;
      }
      qaActiveRunId = data.run.id;
      updateQaTerminal(data.run);
      pollQaRun(data.run.id);
    }

    async function inspectQaRun(id) {
      const res = await fetch('/api/admin/qa/runs/' + encodeURIComponent(id));
      const data = await res.json();
      if (data.ok && data.run) updateQaTerminal(data.run);
    }

    async function cancelQaRun() {
      if (!qaActiveRunId) return;
      await fetch('/api/admin/qa/runs/' + encodeURIComponent(qaActiveRunId) + '/cancel', { method: 'POST' });
      showToast('Cancel signal sent to QA runner.');
    }

    let qaSelectedRun = null;

    async function writeClipboardText(text) {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    }

    function formatQaRunForAi(run) {
      const fence = String.fromCharCode(96).repeat(3);
      return [
        'Please analyze this 3D Teacher App QA Test run log and explain any failures/warnings plus exact fixes:',
        '',
        '- Suite: ' + run.suiteName + ' (' + run.suiteId + ')',
        '- Run ID: ' + run.id,
        '- Status: ' + run.status,
        '- Steps: ' + (run.passedSteps || 0) + '/' + (run.totalSteps || 0) + ' passed, ' + (run.failedSteps || 0) + ' failed, ' + (run.skippedSteps || 0) + ' skipped',
        '- Started: ' + (run.startedAt || 'unknown'),
        '- Finished: ' + (run.finishedAt || 'running'),
        '',
        fence + 'text',
        (run.logs || '').trim(),
        fence,
      ].join('\\n');
    }

    async function copyQaLog(forAi) {
      const box = document.getElementById('qaLogBox');
      const rawText = qaSelectedRun ? (qaSelectedRun.logs || '') : (box ? box.textContent || '' : '');
      if (!rawText.trim()) {
        showToast('No QA log to copy yet.', true);
        return;
      }
      const payload = (forAi && qaSelectedRun) ? formatQaRunForAi(qaSelectedRun) : rawText;
      try {
        const ok = await writeClipboardText(payload);
        if (ok) showToast(forAi ? 'AI-ready QA log copied!' : 'Raw QA log copied!');
        else showToast('Copy failed — please select text manually.', true);
      } catch {
        showToast('Copy failed — please select text manually.', true);
      }
    }

    async function copyQaRunById(id, forAi) {
      try {
        const res = await fetch('/api/admin/qa/runs/' + encodeURIComponent(id));
        const data = await res.json();
        if (!data.ok || !data.run) {
          showToast('Could not load QA run log.', true);
          return;
        }
        qaSelectedRun = data.run;
        updateQaTerminal(data.run);
        const payload = forAi ? formatQaRunForAi(data.run) : (data.run.logs || '');
        const ok = await writeClipboardText(payload);
        if (ok) showToast(forAi ? 'AI-ready QA log copied!' : 'Raw QA log copied!');
        else showToast('Copy failed — please select text manually.', true);
      } catch {
        showToast('Copy failed.', true);
      }
    }

    function updateQaTerminal(run) {
      qaSelectedRun = run;
      const pill = document.getElementById('qaStatusPill');
      const title = document.getElementById('qaActiveTitle');
      const counter = document.getElementById('qaStepCounter');
      const bar = document.getElementById('qaProgressBar');
      const box = document.getElementById('qaLogBox');
      const spin = document.getElementById('qaSpinner');
      const cancelBtn = document.getElementById('qaCancelBtn');
      const isRunning = run.status === 'RUNNING';
      if (pill) pill.innerHTML = qaBadge(run.status);
      if (title) title.textContent = run.suiteName + ' (' + run.id + ')';
      const done = (run.passedSteps || 0) + (run.failedSteps || 0) + (run.skippedSteps || 0);
      const pct = isRunning ? Math.max(12, Math.round((done / Math.max(1, run.totalSteps)) * 100)) : 100;
      if (counter) counter.textContent = qaStepsSummary(run);
      if (bar) {
        bar.style.width = (run.status === 'SKIPPED' ? 100 : pct) + '%';
        bar.className = 'h-full transition-all duration-300 ' + (
          run.status === 'SKIPPED'
            ? 'bg-slate-600'
            : run.status === 'FAIL'
              ? 'bg-rose-500'
              : 'bg-gradient-to-r from-emerald-400 to-sky-400'
        );
      }
      if (spin) spin.classList.toggle('hidden', !isRunning);
      if (cancelBtn) cancelBtn.classList.toggle('hidden', !isRunning);
      if (box) {
        box.textContent = run.logs || '';
        box.scrollTop = box.scrollHeight;
      }
    }

    function pollQaRun(id) {
      if (qaPollTimer) clearInterval(qaPollTimer);
      qaPollTimer = setInterval(async () => {
        try {
          const res = await fetch('/api/admin/qa/runs/' + encodeURIComponent(id));
          const data = await res.json();
          if (data.ok && data.run) {
            updateQaTerminal(data.run);
            if (data.run.status !== 'RUNNING') {
              clearInterval(qaPollTimer);
              qaPollTimer = null;
              qaActiveRunId = null;
              loadQaCenter();
            }
          }
        } catch {}
      }, 1000);
    }

    loadHealth();
    loadReports();
    showTab(tabFromPath(), null, false);
  </script>
</body>
</html>`;
}
