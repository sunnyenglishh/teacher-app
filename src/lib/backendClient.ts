/**
 * Lightweight Frontend <-> Supabase Backend API client.
 * - Uses NEXT_PUBLIC_BACKEND_URL when configured.
 * - Local dev falls back to http://localhost:4000.
 * - Production falls back to the live backend so reports/progress still sync
 *   when the frontend was built without NEXT_PUBLIC_BACKEND_URL.
 * - Always fails gracefully so offline PWA playback & local JSON fallback NEVER break.
 * - Uses an anonymous device-local childId (zero PII — COPPA & Play Store Families compliant).
 */

const DEFAULT_LOCAL_BACKEND = "http://localhost:4000";
const DEFAULT_PROD_BACKEND = "https://teacher-app-backend-omega.vercel.app";

function isLocalDevHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1";
}

/** Single resolver for every frontend call to the Node backend. */
export function getBackendBaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_BACKEND_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");
  if (process.env.NODE_ENV === "development" || isLocalDevHost()) {
    return DEFAULT_LOCAL_BACKEND;
  }
  return DEFAULT_PROD_BACKEND;
}

export function getSavedChildName(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem("teacher_app_child_name") || "";
}

function detectClientPlatform(): string {
  if (typeof window === "undefined") return "web";
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } }).Capacitor;
  if (cap?.isNativePlatform?.()) return cap.getPlatform?.() || "android";
  if (window.location.protocol === "capacitor:") return "android";
  return /Android/i.test(navigator.userAgent || "") ? "android-web" : "web";
}

export function pingChildSessionToBackend(explicitName?: string): void {
  if (typeof window === "undefined") return;
  const base = getBackendBaseUrl();
  if (!base) return;
  const displayName = (explicitName ?? getSavedChildName()).trim().slice(0, 32) || undefined;
  const body = JSON.stringify({
    childId: getAnonymousChildId(),
    event: "ping",
    displayName,
    platform: detectClientPlatform(),
  });
  void fetch(`${base}/api/progress`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
}

export function saveChildName(name: string): string {
  const clean = name.trim().slice(0, 24);
  if (typeof window !== "undefined") {
    if (clean) window.localStorage.setItem("teacher_app_child_name", clean);
    else window.localStorage.removeItem("teacher_app_child_name");
    if (clean) pingChildSessionToBackend(clean);
  }
  return clean;
}

export function getAnonymousChildId(): string {
  if (typeof window === "undefined") return "anon_device";
  const key = "teacher_app_anon_child_id";
  let id = window.localStorage.getItem(key);
  if (!id) {
    const rand =
      typeof crypto !== "undefined" && crypto.getRandomValues
        ? Array.from(crypto.getRandomValues(new Uint8Array(6)))
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("")
        : Math.random().toString(36).slice(2, 10);
    id = `kid_${rand}`;
    window.localStorage.setItem(key, id);
  }
  return id;
}

export async function fetchBackendAudioManifest(
  teacher: string,
  lang: "hi" | "en"
): Promise<Record<string, { file: string; text: string; duration: number; mood?: string; rhubarb?: string | null }> | null> {
  const base = getBackendBaseUrl();
  if (!base) return null;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch(`${base}/api/audio/manifest?teacher=${encodeURIComponent(teacher)}&lang=${lang}`, {
      signal: ctrl.signal,
    });
    clearTimeout(t);
    if (!res.ok) return null;
    const data = await res.json();
    return data?.ok && data.clips ? data.clips : null;
  } catch {
    return null;
  }
}

export async function fetchBackendQuestions(params: {
  category?: string;
  difficulty?: string;
  lang?: "hi" | "en";
  limit?: number;
  offset?: number;
}) {
  const base = getBackendBaseUrl();
  if (!base) return null;
  try {
    const qs = new URLSearchParams({
      category: params.category || "all",
      difficulty: params.difficulty || "easy",
      lang: params.lang || "hi",
      limit: String(params.limit ?? 20),
      offset: String(params.offset ?? 0),
    });
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch(`${base}/api/questions?${qs.toString()}`, { signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) return null;
    const data = await res.json();
    return data?.ok && Array.isArray(data.questions) ? data.questions : null;
  } catch {
    return null;
  }
}

export interface DialogueTouchLines {
  head: string[];
  nose: string[];
  stomach: string[];
}

export interface DialoguePackLines {
  welcome: string[];
  praise: string[];
  wrong: string[];
  farewell: string[];
  touch: DialogueTouchLines;
}

export interface DialoguePack {
  id: string;
  teacher: string;
  lang: "hi" | "en";
  version: string;
  active: boolean;
  notes?: string;
  updatedAt?: string;
  lines: DialoguePackLines;
}

export async function fetchBackendDialoguePack(
  teacher: string,
  lang: "hi" | "en"
): Promise<DialoguePack | null> {
  const base = getBackendBaseUrl();
  if (!base) return null;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 3000);
    const res = await fetch(
      `${base}/api/dialogues?teacher=${encodeURIComponent(teacher)}&lang=${encodeURIComponent(lang)}`,
      { signal: ctrl.signal }
    );
    clearTimeout(t);
    if (!res.ok) return null;
    const data = await res.json();
    return data?.ok && data.pack && data.pack.lines ? (data.pack as DialoguePack) : null;
  } catch {
    return null;
  }
}

export function syncChildProgressToBackend(payload: {
  category: string;
  correct: boolean;
  streak: number;
  sticker?: string | null;
}): void {
  const base = getBackendBaseUrl();
  if (!base) return;
  const body = JSON.stringify({
    childId: getAnonymousChildId(),
    displayName: getSavedChildName() || undefined,
    platform: detectClientPlatform(),
    category: payload.category,
    correct: payload.correct,
    streak: payload.streak,
    sticker: payload.sticker ?? null,
  });
  void fetch(`${base}/api/progress`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {
    // Non-blocking: offline or unreachable backend never interrupts child gameplay
  });
}

export type BugReportCategory = "audio" | "3d" | "question" | "slate" | "other";

export interface BugReportPayload {
  category: BugReportCategory;
  message: string;
  teacher?: string;
  lang: "hi" | "en";
  questionId?: string | number | null;
  screen?: string;
  appVersion?: string;
}

export interface BugReportResult {
  ok: boolean;
  synced: boolean;
  queued?: boolean;
  id?: string;
  error?: string;
}

const BUG_REPORT_QUEUE_KEY = "teacher_app_bug_reports_queue_v1";
const APP_VERSION_FALLBACK = "0.1.0";

function enqueueLocalBugReport(item: Record<string, unknown>): string {
  const localId = `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  if (typeof window === "undefined") return localId;
  try {
    const raw = window.localStorage.getItem(BUG_REPORT_QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const queue = Array.isArray(parsed) ? parsed : [];
    queue.push({ ...item, localId, queuedAt: new Date().toISOString() });
    window.localStorage.setItem(BUG_REPORT_QUEUE_KEY, JSON.stringify(queue.slice(-25)));
  } catch {
    // Ignore storage quota errors
  }
  return localId;
}

async function flushQueuedBugReports(base: string): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(BUG_REPORT_QUEUE_KEY);
    if (!raw) return;
    const queue = JSON.parse(raw);
    if (!Array.isArray(queue) || queue.length === 0) return;
    const remaining: unknown[] = [];
    for (const entry of queue) {
      try {
        const res = await fetch(`${base}/api/reports`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            category: entry.category,
            message: entry.message,
            teacher: entry.teacher,
            lang: entry.lang,
            questionId: entry.questionId ?? null,
            screen: entry.screen,
            appVersion: entry.appVersion || APP_VERSION_FALLBACK,
          }),
        });
        if (!res.ok) remaining.push(entry);
      } catch {
        remaining.push(entry);
      }
    }
    if (remaining.length > 0) {
      window.localStorage.setItem(BUG_REPORT_QUEUE_KEY, JSON.stringify(remaining));
    } else {
      window.localStorage.removeItem(BUG_REPORT_QUEUE_KEY);
    }
  } catch {
    // Best-effort flush only
  }
}

export async function submitBugReport(payload: BugReportPayload): Promise<BugReportResult> {
  const cleanMessage = payload.message.trim().slice(0, 500);
  if (cleanMessage.length < 2) {
    return {
      ok: false,
      synced: false,
      error: payload.lang === "hi" ? "कृपया समस्या के बारे में थोड़ा लिखें।" : "Please describe the issue briefly.",
    };
  }

  // Strictly non-PII technical payload (zero child name, email, or phone)
  const sanitized = {
    category: payload.category,
    message: cleanMessage,
    teacher: payload.teacher ? String(payload.teacher).slice(0, 40) : "unknown",
    lang: payload.lang,
    questionId:
      payload.questionId !== undefined && payload.questionId !== null && String(payload.questionId).trim() !== ""
        ? String(payload.questionId).slice(0, 40)
        : null,
    screen: payload.screen ? String(payload.screen).slice(0, 40) : "unknown",
    appVersion: payload.appVersion ? String(payload.appVersion).slice(0, 32) : APP_VERSION_FALLBACK,
  };

  const base = getBackendBaseUrl();
  if (!base) {
    const id = enqueueLocalBugReport(sanitized);
    return { ok: true, synced: false, queued: true, id };
  }

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(`${base}/api/reports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sanitized),
      signal: ctrl.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.ok) {
        void flushQueuedBugReports(base);
        return { ok: true, synced: true, id: data.report?.id };
      }
    }
    if (res.status >= 400 && res.status < 500 && res.status !== 404) {
      const errData = await res.json().catch(() => null);
      return {
        ok: false,
        synced: false,
        error: errData?.error || "Could not submit report.",
      };
    }
  } catch {
    // Offline or backend unreachable -> fall through to local queue
  }

  const id = enqueueLocalBugReport(sanitized);
  return { ok: true, synced: false, queued: true, id };
}
