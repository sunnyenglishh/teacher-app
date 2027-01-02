// The ONLY module allowed to make sound. One turn plays at a time, in the order requested.
import { context, load, log } from "./audioCache";

export type Result = "ended" | "cancelled" | "failed";
export type Status = "idle" | "loading" | "blocked" | "speaking";
type Opts = { interrupt?: boolean; onClip?: (index: number) => void };
type Turn = Opts & {
  key: string; urls: string[]; abort: AbortController;
  promise: Promise<Result>; done: (r: Result) => void;
};

const FADE = 0.008;
const GAP = 0.12; // silence between clips in one turn
const queue: Turn[] = [];
let active: Turn | null = null;
let pumping = false;
let listener: (s: Status) => void = () => {};
export const onStatus = (fn: (s: Status) => void) => { listener = fn; };

/** Queues by default. Pass interrupt only for a deliberate user action. */
export function say(key: string, urls: string[], opts: Opts = {}): Promise<Result> {
  const dup = [active, ...queue].find((t) => t?.key === key && !t.abort.signal.aborted);
  if (dup) return dup.promise; // double effects and double taps collapse into one
  if (opts.interrupt) cancelAll();
  let done!: Turn["done"];
  const promise = new Promise<Result>((r) => (done = r));
  queue.push({ ...opts, key, urls, abort: new AbortController(), promise, done });
  void pump();
  return promise;
}

export function cancelAll() {
  queue.splice(0).forEach((t) => { t.abort.abort(); t.done("cancelled"); });
  active?.abort.abort();
}

async function pump() {
  if (pumping) return;
  pumping = true;
  let turn: Turn | undefined;
  while ((turn = queue.shift())) {
    active = turn;
    let result: Result;
    try { result = await run(turn); }
    catch { result = turn.abort.signal.aborted ? "cancelled" : "failed"; }
    active = null;
    turn.done(result);
  }
  pumping = false;
  listener("idle");
}

function abortable<T>(p: Promise<T>, signal: AbortSignal) {
  return new Promise<T>((resolve, reject) => {
    const stop = () => reject(new Error("aborted"));
    if (signal.aborted) return stop();
    signal.addEventListener("abort", stop, { once: true });
    p.then(resolve, reject);
  });
}

function running(ctx: AudioContext) {
  return new Promise<void>((resolve) => {
    const check = () => {
      if (ctx.state !== "running") return;
      ctx.removeEventListener("statechange", check);
      resolve();
    };
    ctx.addEventListener("statechange", check);
    check();
  });
}

async function run(turn: Turn): Promise<Result> {
  const { signal } = turn.abort;
  listener("loading");
  // Decode the whole turn first, so there is never a fetch between two clips.
  const buffers = await abortable(Promise.all(turn.urls.map((u) => load(u))), signal);
  const ctx = context();
  if (ctx.state !== "running") {
    listener("blocked"); // UI shows "tap to hear"; the turn waits, it is not dropped
    void ctx.resume();
    await abortable(running(ctx), signal);
  }
  if (signal.aborted) return "cancelled";

  const kill = ctx.createGain(); // touched only on cancel
  kill.connect(ctx.destination);
  let at = ctx.currentTime + 0.03;
  const sources = buffers.map((buffer) => {
    const src = ctx.createBufferSource();
    const env = ctx.createGain();
    const fade = Math.min(FADE, buffer.duration / 2);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(1, at + fade);
    env.gain.setValueAtTime(1, at + buffer.duration - fade);
    env.gain.linearRampToValueAtTime(0, at + buffer.duration);
    src.buffer = buffer;
    src.connect(env);
    env.connect(kill);
    src.start(at);
    at += buffer.duration + GAP;
    return src;
  });

  listener("speaking");
  return new Promise<Result>((resolve) => {
    const begin = (i: number) => { log(turn.urls[i], "play"); turn.onClip?.(i); };
    const cancel = () => {
      const now = ctx.currentTime;
      kill.gain.setValueAtTime(1, now);
      kill.gain.linearRampToValueAtTime(0, now + FADE);
      sources.forEach((s) => s.stop(now + FADE + 0.002));
      resolve("cancelled");
    };
    signal.addEventListener("abort", cancel, { once: true });
    sources.forEach((src, i) => {
      src.onended = () => {
        if (signal.aborted) return;
        log(turn.urls[i], "end");
        if (i + 1 < sources.length) return begin(i + 1);
        signal.removeEventListener("abort", cancel);
        kill.disconnect();
        resolve("ended");
      };
    });
    begin(0);
  });
}
