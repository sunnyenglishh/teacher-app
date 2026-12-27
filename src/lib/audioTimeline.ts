export type Cue = { start: number; end: number; value: string }; // Rhubarb mouthCues
export type ClipRef = {
  audio: string; // versioned URL (e.g. /audio/...mp3?v=<sha8>)
  cues?: string; // optional versioned Rhubarb JSON URL
  id?: string;   // optional clip/option identifier for subtitle/highlight sync
};
type Clip = { buffer: AudioBuffer; cues: Cue[]; id?: string };
type Segment = { start: number; end: number; clip: Clip; source: AudioBufferSourceNode };

const MAX_DECODED = 40; // keep decoded PCM bounded for low-RAM Android phones

/**
 * Sample-accurate Web Audio timeline for native-app feel on Android Chrome / iOS Safari PWA.
 * - Pre-decodes every clip in a turn before scheduling back-to-back on AudioContext.currentTime.
 * - Uses AbortSignal + generation counter so rapid taps/skips cancel cleanly in 0ms.
 * - Drives lip-sync (cueNow) AND active highlight (activeSegmentNow) from the SAME heardTime() clock.
 */
export class AudioTimeline {
  private context?: AudioContext;
  private cache = new Map<string, Promise<Clip>>();
  private segments: Segment[] = [];
  private generation = 0;

  private get ctx(): AudioContext {
    if (!this.context) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.context = new Ctor({ latencyHint: "interactive" });
    }
    return this.context;
  }

  /** Call from every user gesture / tap (and on visibilitychange -> visible). */
  async unlock(): Promise<void> {
    if (this.ctx.state !== "running") {
      try {
        await this.ctx.resume();
      } catch {
        // Ignore resume rejection if called outside user gesture
      }
    }
  }

  load(ref: ClipRef): Promise<Clip> {
    let clip = this.cache.get(ref.audio);
    if (clip) {
      this.cache.delete(ref.audio); // LRU bump to most recent
    } else {
      clip = this.fetchClip(ref);
      clip.catch(() => this.cache.delete(ref.audio)); // allow retry on network blip
    }
    this.cache.set(ref.audio, clip);
    if (this.cache.size > MAX_DECODED) {
      const oldest = this.cache.keys().next().value;
      if (oldest) this.cache.delete(oldest);
    }
    return clip;
  }

  private async fetchClip(ref: ClipRef): Promise<Clip> {
    const getOk = async (url: string) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      return res;
    };

    const audioPromise = getOk(ref.audio).then((r) => r.arrayBuffer());
    const cuesPromise = ref.cues
      ? fetch(ref.cues)
          .then(async (r) => (r.ok ? ((await r.json()).mouthCues as Cue[]) ?? [] : []))
          .catch(() => [] as Cue[])
      : Promise.resolve([] as Cue[]);

    const [audioBytes, cues] = await Promise.all([audioPromise, cuesPromise]);
    const buffer = await this.ctx.decodeAudioData(audioBytes);
    return { buffer, cues, id: ref.id };
  }

  /** Schedules clips back-to-back. Resolves when all finish or AbortSignal triggers. */
  async play(refs: ClipRef[], signal: AbortSignal, gap = 0.15): Promise<void> {
    this.stop();
    const mine = this.generation;
    const clips = await Promise.all(refs.map((r) => this.load(r)));
    if (signal.aborted || mine !== this.generation || clips.length === 0) return;

    await this.unlock();
    if (signal.aborted || mine !== this.generation) return;

    let at = this.ctx.currentTime + 0.05;
    this.segments = clips.map((clip) => {
      const source = this.ctx.createBufferSource();
      source.buffer = clip.buffer;
      source.connect(this.ctx.destination);
      source.start(at);
      const segment: Segment = { start: at, end: at + clip.buffer.duration, clip, source };
      at = segment.end + gap;
      return segment;
    });

    const last = this.segments[this.segments.length - 1].source;
    await new Promise<void>((resolve) => {
      const onAbort = () => {
        if (mine === this.generation) this.stop();
        resolve();
      };
      signal.addEventListener("abort", onAbort, { once: true });
      last.onended = () => {
        signal.removeEventListener("abort", onAbort);
        if (mine === this.generation) this.segments = [];
        resolve();
      };
    });
  }

  stop(): void {
    this.generation++;
    for (const s of this.segments) {
      try {
        s.source.onended = null;
        s.source.stop();
        s.source.disconnect();
      } catch {
        // Source may have already finished naturally
      }
    }
    this.segments = [];
  }

  /** Context time of sound actually leaving the speaker now, as estimated by the browser. */
  private heardTime(): number {
    const ctx = this.ctx;
    const stamp = ctx.getOutputTimestamp?.();
    if (ctx.state === "running" && stamp?.contextTime && stamp.performanceTime) {
      return stamp.contextTime + (performance.now() - stamp.performanceTime) / 1000;
    }
    return ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
  }

  /** Index & optional id of the segment currently audible (drives option highlight & subtitles). */
  activeSegmentNow(): { index: number; id?: string } | null {
    if (!this.segments.length) return null;
    const t = this.heardTime();
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      if (t >= seg.start && t < seg.end) {
        return { index: i, id: seg.clip.id };
      }
    }
    return null;
  }

  /** Mouth shape to display right now (`lead` offsets smoothing/damping delay). */
  cueNow(lead = 0.03): string {
    if (!this.segments.length) return "X";
    const t = this.heardTime() + lead;
    for (const seg of this.segments) {
      const local = t - seg.start;
      if (local >= 0 && local < seg.clip.buffer.duration) {
        return seg.clip.cues.find((c) => local >= c.start && local < c.end)?.value ?? "X";
      }
    }
    return "X";
  }
}

export const audioTimeline = new AudioTimeline();
