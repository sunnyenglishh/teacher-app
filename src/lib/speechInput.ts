"use client";

/**
 * Clean, isolated SpeechInput adapter for '1 2 3 धमाल' (Voice Counting Pilot).
 *
 * Design principles:
 * - One language per session (`hi-IN` or `en-IN`).
 * - Strict half-duplex: always stops recognition before resolving so teacher audio never echoes into mic.
 * - Checks Capacitor native SpeechRecognition plugin if present, falls back to Web Speech API,
 *   and gracefully reports `"none"` so UI seamlessly uses Tap Mode.
 * - Checks ALL returned speech alternatives against Hindi words, Devanagari digits, English words,
 *   and common ASR homophones / toddler speech approximations.
 */

export type SpeechLang = "hi-IN" | "en-IN";
export type SpeechBackend = "capacitor" | "web" | "none";
export type PermissionOutcome = "granted" | "denied" | "unsupported";

export type ListenStatus = "matched" | "missed" | "timeout" | "denied" | "unsupported" | "aborted";

export interface ListenResult {
  status: ListenStatus;
  heard: string;
  alternatives: string[];
  errorCode?: string;
}

export interface ListenOptions {
  lang: SpeechLang;
  expected: number;
  timeoutMs?: number;
  onInterim?: (heard: string) => void;
  signal?: AbortSignal;
}

// Comprehensive number vocabulary for 1..10: Arabic digits, Devanagari digits,
// Hindi words, Hinglish transliterations, English words, and common ASR homophones.
export const NUMBER_SYNONYMS: Record<number, readonly string[]> = {
  1: ["1", "१", "एक", "इक", "एक़", "ek", "eck", "aik", "ik", "egg", "ake", "one", "won", "wan", "on", "van", "bun"],
  2: ["2", "२", "दो", "दू", "do", "doh", "doo", "two", "to", "too", "tu", "tue", "tho"],
  3: ["3", "३", "तीन", "तिन", "teen", "tin", "tean", "three", "tree", "free", "thee", "sri", "shree", "tri"],
  4: ["4", "४", "चार", "चौर", "char", "chaar", "chaur", "four", "for", "fore", "foor", "floor", "core", "far"],
  5: ["5", "५", "पाँच", "पांच", "पंच", "paanch", "panch", "paach", "pach", "punch", "five", "fife", "hive", "faiv", "faive"],
  6: ["6", "६", "छह", "छः", "छे", "छ", "छै", "chhe", "chhah", "chha", "che", "cheh", "chay", "six", "sicks", "sik", "fix", "sex"],
  7: ["7", "७", "सात", "साथ", "सत्त", "saat", "sat", "saath", "sath", "seven", "sevan", "saven", "heaven", "sevn"],
  8: ["8", "८", "आठ", "आट", "अठ", "aath", "ath", "aat", "at", "eight", "ate", "ait", "hate", "eat", "it"],
  9: ["9", "९", "नौ", "नो", "नव", "nau", "nao", "now", "no", "nav", "nine", "nain", "nyne", "line", "mine"],
  10: ["10", "१०", "दस", "दश", "बस", "das", "dus", "dash", "duss", "ten", "tan", "then", "den", "pen", "tane"],
};

const NORMALIZED_SETS: Record<number, Set<string>> = Object.fromEntries(
  Object.entries(NUMBER_SYNONYMS).map(([num, list]) => [
    Number(num),
    new Set(list.map((item) => normalizeToken(item))),
  ])
);

function normalizeToken(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFC")
    .replace(/[.,?!।'"()\-:;~`/\\|[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Checks whether ANY returned speech alternative matches the expected number (1..10).
 * Uses token boundaries so "10" never accidentally matches "1".
 */
export function matchSpokenNumber(alternatives: readonly string[], expected: number): boolean {
  const validSet = NORMALIZED_SETS[expected];
  if (!validSet || alternatives.length === 0) return false;

  for (const raw of alternatives) {
    if (!raw) continue;
    const norm = normalizeToken(raw);
    if (!norm) continue;

    // 1. Direct full-phrase match
    if (validSet.has(norm)) return true;

    // 2. Token-by-token match (handles phrases like "number three", "जी एक", "bol do", etc.)
    const tokens = norm.split(" ");
    for (const tok of tokens) {
      if (tok && validSet.has(tok)) return true;
    }

    // 3. Exact digit boundary check for multi-digit vs single-digit safety
    //    e.g., "10" matches 10 only, never 1.
    const asciiDigits = norm.match(/\d+/g);
    if (asciiDigits && asciiDigits.includes(String(expected))) return true;

    const devDigits = norm.match(/[०-९]+/g);
    if (devDigits) {
      const expectedDev = String(expected).replace(/\d/g, (d) => "०१२३४५६७८९"[Number(d)]);
      if (devDigits.includes(expectedDev)) return true;
    }
  }

  return false;
}

type WebSpeechRecognitionCtor = new () => WebSpeechRecognition;

interface WebSpeechRecognitionAlternative {
  transcript: string;
  confidence?: number;
}

interface WebSpeechRecognitionResult extends ArrayLike<WebSpeechRecognitionAlternative> {
  isFinal?: boolean;
}

interface WebSpeechRecognitionEvent {
  results: ArrayLike<WebSpeechRecognitionResult>;
}

interface WebSpeechRecognitionErrorEvent {
  error: string;
}

interface WebSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: WebSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: WebSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface CapacitorSpeechPlugin {
  available?: () => Promise<{ available?: boolean }>;
  requestPermissions?: () => Promise<{ speechRecognition?: string }>;
  checkPermissions?: () => Promise<{ speechRecognition?: string }>;
  start: (opts: {
    language: string;
    maxResults?: number;
    partialResults?: boolean;
    popup?: boolean;
  }) => Promise<{ matches?: string[] } | void>;
  stop?: () => Promise<void>;
  addListener?: (
    eventName: "partialResults",
    listenerFunc: (data: { matches?: string[] }) => void
  ) => Promise<{ remove: () => Promise<void> }>;
}

function getCapacitorSpeechPlugin(): CapacitorSpeechPlugin | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: { SpeechRecognition?: CapacitorSpeechPlugin };
    };
  };
  const plugin = w.Capacitor?.Plugins?.SpeechRecognition;
  if (!plugin || typeof plugin.start !== "function") return null;
  if (typeof w.Capacitor?.isNativePlatform === "function" && !w.Capacitor.isNativePlatform()) {
    return null;
  }
  return plugin;
}

function getWebSpeechCtor(): WebSpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: WebSpeechRecognitionCtor;
    webkitSpeechRecognition?: WebSpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function detectSpeechBackend(): SpeechBackend {
  if (getCapacitorSpeechPlugin()) return "capacitor";
  if (getWebSpeechCtor()) return "web";
  return "none";
}

function collectAllAlternatives(ev: WebSpeechRecognitionEvent): {
  alternatives: string[];
  best: string;
  hasFinal: boolean;
} {
  const seen = new Set<string>();
  const alternatives: string[] = [];
  let best = "";
  let hasFinal = false;

  const count = ev.results?.length ?? 0;
  for (let i = 0; i < count; i++) {
    const res = ev.results[i];
    if (!res) continue;
    if (res.isFinal) hasFinal = true;
    for (let j = 0; j < res.length; j++) {
      const t = (res[j]?.transcript ?? "").trim();
      if (!t) continue;
      if (!best) best = t;
      if (!seen.has(t)) {
        seen.add(t);
        alternatives.push(t);
      }
    }
  }

  return { alternatives, best, hasFinal };
}

export class SpeechInput {
  private permissionState: PermissionOutcome | "unknown" = "unknown";
  private activeStopper: (() => void) | null = null;

  getBackend(): SpeechBackend {
    return detectSpeechBackend();
  }

  getPermissionState(): PermissionOutcome | "unknown" {
    return this.permissionState;
  }

  /**
   * Requests microphone/speech permission ONCE at session start and caches the result.
   */
  async requestPermissionOnce(): Promise<PermissionOutcome> {
    if (this.permissionState === "granted") return "granted";

    const backend = detectSpeechBackend();
    if (backend === "none") {
      this.permissionState = "unsupported";
      return "unsupported";
    }

    if (backend === "capacitor") {
      const plugin = getCapacitorSpeechPlugin();
      if (!plugin) {
        this.permissionState = "unsupported";
        return "unsupported";
      }
      try {
        if (plugin.available) {
          const av = await plugin.available();
          if (av && av.available === false) {
            this.permissionState = "unsupported";
            return "unsupported";
          }
        }
        if (plugin.requestPermissions) {
          const perm = await plugin.requestPermissions();
          const state = perm?.speechRecognition ?? "granted";
          this.permissionState = state === "denied" ? "denied" : "granted";
          return this.permissionState;
        }
        this.permissionState = "granted";
        return "granted";
      } catch {
        this.permissionState = "denied";
        return "denied";
      }
    }

    // Web Speech API: STRICTLY require a real working microphone via getUserMedia.
    // Never lie and return "granted" if mediaDevices is missing or throws an error.
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      this.permissionState = "unsupported";
      return "unsupported";
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const hasTrack = stream.getAudioTracks().some((t) => t.readyState === "live");
      stream.getTracks().forEach((track) => track.stop());
      if (!hasTrack) {
        this.permissionState = "unsupported";
        return "unsupported";
      }
      this.permissionState = "granted";
      return "granted";
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        this.permissionState = "unsupported";
        return "unsupported";
      }
      this.permissionState = "denied";
      return "denied";
    }
  }

  /**
   * Immediately halts any active recognition session (guarantees zero echo).
   */
  stop(): void {
    const stopper = this.activeStopper;
    this.activeStopper = null;
    stopper?.();
  }

  /**
   * Opens the mic for `timeoutMs` (default 4500ms) and checks ALL alternatives
   * against `expected`. Stops the mic BEFORE resolving.
   */
  async listenForNumber(options: ListenOptions): Promise<ListenResult> {
    this.stop();

    const { lang, expected, timeoutMs = 4500, onInterim, signal } = options;
    if (signal?.aborted) {
      return { status: "aborted", heard: "", alternatives: [] };
    }

    const backend = detectSpeechBackend();
    if (backend === "none") {
      return { status: "unsupported", heard: "", alternatives: [] };
    }

    if (backend === "capacitor") {
      return this.listenWithCapacitor({ lang, expected, timeoutMs, onInterim, signal });
    }

    return this.listenWithWebSpeech({ lang, expected, timeoutMs, onInterim, signal });
  }

  private async listenWithCapacitor(options: Required<Pick<ListenOptions, "lang" | "expected" | "timeoutMs">> & Pick<ListenOptions, "onInterim" | "signal">): Promise<ListenResult> {
    const plugin = getCapacitorSpeechPlugin();
    if (!plugin) return { status: "unsupported", heard: "", alternatives: [] };

    const { lang, expected, timeoutMs, onInterim, signal } = options;

    return await new Promise<ListenResult>((resolve) => {
      let settled = false;
      let latestAlts: string[] = [];
      let latestHeard = "";
      let listenerHandle: { remove: () => Promise<void> } | null = null;

      const finish = (status: ListenStatus) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        this.activeStopper = null;
        void listenerHandle?.remove().catch(() => {});
        void plugin.stop?.().catch(() => {});
        resolve({ status, heard: latestHeard, alternatives: latestAlts });
      };

      const onAbort = () => finish("aborted");
      signal?.addEventListener("abort", onAbort, { once: true });

      this.activeStopper = () => finish("aborted");

      const timer = window.setTimeout(() => {
        finish(matchSpokenNumber(latestAlts, expected) ? "matched" : "timeout");
      }, timeoutMs);

      const handleMatches = (matches: string[] | undefined) => {
        if (settled || !matches || matches.length === 0) return;
        latestAlts = matches;
        latestHeard = matches[0] ?? "";
        if (latestHeard) onInterim?.(latestHeard);
        if (matchSpokenNumber(matches, expected)) {
          finish("matched");
        }
      };

      void (async () => {
        try {
          if (plugin.addListener) {
            listenerHandle = await plugin.addListener("partialResults", (data) => {
              handleMatches(data?.matches);
            });
          }
          const res = await plugin.start({
            language: lang,
            maxResults: 5,
            partialResults: true,
            popup: false,
          });
          if (res && Array.isArray(res.matches)) {
            handleMatches(res.matches);
          }
          if (!settled) {
            finish(matchSpokenNumber(latestAlts, expected) ? "matched" : "missed");
          }
        } catch {
          finish("missed");
        }
      })();
    });
  }

  private async listenWithWebSpeech(options: Required<Pick<ListenOptions, "lang" | "expected" | "timeoutMs">> & Pick<ListenOptions, "onInterim" | "signal">): Promise<ListenResult> {
    const Ctor = getWebSpeechCtor();
    if (!Ctor) return { status: "unsupported", heard: "", alternatives: [] };

    const { lang, expected, timeoutMs, onInterim, signal } = options;

    return await new Promise<ListenResult>((resolve) => {
      let settled = false;
      const allAlts = new Set<string>();
      let latestHeard = "";

      const rec = new Ctor();
      rec.lang = lang;
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 5;

      const cleanupAndResolve = (status: ListenStatus, abortRec: boolean, errorCode?: string) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        if (this.activeStopper === stopper) {
          this.activeStopper = null;
        }
        try {
          if (abortRec) rec.abort();
          else rec.stop();
        } catch {
          // Safe cleanup
        }
        resolve({
          status,
          heard: latestHeard,
          alternatives: Array.from(allAlts),
          errorCode,
        });
      };

      const stopper = () => cleanupAndResolve("aborted", true);
      this.activeStopper = stopper;

      const onAbort = () => cleanupAndResolve("aborted", true);
      signal?.addEventListener("abort", onAbort, { once: true });

      const timer = window.setTimeout(() => {
        const matched = matchSpokenNumber(Array.from(allAlts), expected);
        cleanupAndResolve(matched ? "matched" : "timeout", false);
      }, timeoutMs);

      rec.onresult = (ev) => {
        if (settled) return;
        const { alternatives, best, hasFinal } = collectAllAlternatives(ev);
        for (const alt of alternatives) allAlts.add(alt);
        if (best) {
          latestHeard = best;
          onInterim?.(best);
        }
        // Instant positive match as soon as ANY alternative matches the expected number!
        if (matchSpokenNumber(alternatives, expected)) {
          cleanupAndResolve("matched", false);
          return;
        }
        if (hasFinal) {
          const matched = matchSpokenNumber(Array.from(allAlts), expected);
          cleanupAndResolve(matched ? "matched" : "missed", false);
        }
      };

      rec.onerror = (ev) => {
        if (settled) return;
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          this.permissionState = "denied";
          cleanupAndResolve("denied", true, ev.error);
          return;
        }
        if (ev.error === "aborted") {
          cleanupAndResolve("aborted", true, ev.error);
          return;
        }
        const matched = matchSpokenNumber(Array.from(allAlts), expected);
        cleanupAndResolve(matched ? "matched" : "missed", false, ev.error);
      };

      rec.onend = () => {
        if (settled) return;
        const matched = matchSpokenNumber(Array.from(allAlts), expected);
        cleanupAndResolve(matched ? "matched" : "missed", false);
      };

      try {
        rec.start();
      } catch {
        cleanupAndResolve("missed", true);
      }
    });
  }
}

export const speechInput = new SpeechInput();
