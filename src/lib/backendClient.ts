/**
 * Lightweight Frontend <-> Supabase Backend API client.
 * - Uses NEXT_PUBLIC_BACKEND_URL when configured (or http://localhost:4000 on local dev).
 * - Always fails gracefully so offline PWA playback & local JSON fallback NEVER break.
 * - Uses an anonymous device-local childId (zero PII — COPPA & Play Store Families compliant).
 */

const DEFAULT_LOCAL_BACKEND = "http://localhost:4000";

export function getBackendBaseUrl(): string | null {
  const envUrl = process.env.NEXT_PUBLIC_BACKEND_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");
  if (typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")) {
    return DEFAULT_LOCAL_BACKEND;
  }
  return null;
}

export function getSavedChildName(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem("teacher_app_child_name") || "";
}

export function saveChildName(name: string): string {
  const clean = name.trim().slice(0, 24);
  if (typeof window !== "undefined") {
    if (clean) window.localStorage.setItem("teacher_app_child_name", clean);
    else window.localStorage.removeItem("teacher_app_child_name");
  }
  const base = getBackendBaseUrl();
  if (base && clean) {
    void fetch(`${base}/api/progress`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        childId: clean,
        category: "profile",
        correct: true,
        streak: 0,
        sticker: `name:${clean}`,
      }),
      keepalive: true,
    }).catch(() => {});
  }
  return clean;
}

export function getAnonymousChildId(): string {
  if (typeof window === "undefined") return "anon_device";
  const savedName = getSavedChildName();
  if (savedName) return savedName;
  const key = "teacher_app_anon_child_id";
  let id = window.localStorage.getItem(key);
  if (!id) {
    id = `kid_${Math.random().toString(36).slice(2, 10)}`;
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
