// Loading only. All playback goes through audioQueue.ts.
type State = "fetch" | "ready" | "play" | "end" | "error";

let ctx: AudioContext | null = null;
const bytes = new Map<string, Promise<ArrayBuffer>>();
const decoded = new Map<string, Promise<AudioBuffer>>(); // LRU by insertion order
const MAX_DECODED = 48;

export const log = (url: string, state: State) => {
  const w = window as unknown as { __audioLog?: unknown[] };
  w.__audioLog?.push({ url, state, t: performance.now() }); // Playwright defines the array
};
export const context = () => (ctx ??= new AudioContext());

/** Call synchronously inside every pointerdown (capture phase). */
export function unlock() {
  if (context().state !== "running") void context().resume();
}

function fetchBytes(url: string, priority: "high" | "low") {
  let p = bytes.get(url);
  if (!p) {
    log(url, "fetch");
    p = fetch(url, { priority } as RequestInit).then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return r.arrayBuffer();
    });
    p.catch(() => bytes.delete(url)); // allow retry
    bytes.set(url, p);
  }
  return p;
}

/** Fetch + decode. Decoding works before the context is unlocked. */
export function load(url: string, priority: "high" | "low" = "high") {
  let p = decoded.get(url);
  if (p) decoded.delete(url);
  else {
    p = fetchBytes(url, priority)
      .then((b) => context().decodeAudioData(b.slice(0))) // decode detaches its input
      .then((buf) => (log(url, "ready"), buf));
    p.catch(() => (decoded.delete(url), log(url, "error")));
  }
  decoded.set(url, p);
  if (decoded.size > MAX_DECODED) decoded.delete(decoded.keys().next().value!);
  return p;
}

export function prefetch(urls: string[], priority: "high" | "low" = "low") {
  urls.forEach((u) => void load(u, priority).catch(() => {}));
}
