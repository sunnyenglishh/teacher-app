import { fetchBackendAudioManifest } from "./backendClient";

export interface AudioManifestEntry {
  file: string;
  text: string;
  duration: number;
  mood?: string;
  rhubarb?: string;
}

export type RhubarbCueValue = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "X";

export interface RhubarbMouthCue {
  start: number;
  end: number;
  value: RhubarbCueValue;
}

export type VisemeTarget = "closed" | "aa" | "ee" | "oo" | "uu" | "m";

export interface LipSyncFrame {
  cue: RhubarbCueValue;
  viseme: VisemeTarget;
  weight: number; // 0..1 capped cleanly
  isSpeaking: boolean;
  currentTime: number;
  source: "rhubarb" | "analyser" | "idle";
}

export type AudioManifest = Record<string, AudioManifestEntry>;

export type AudioPlaybackStatus = "idle" | "loading" | "buffering" | "playing" | "error";

export interface AudioEngineMetrics {
  format: "opus" | "mp3";
  timeToFirstDataMs: number;
  timeToFirstAudioMs: number;
  startupLatencyMs: number;
  stallCount: number;
  failedCount: number;
  retries: number;
  totalBytesPrefetched: number;
}

export interface AudioStatusSnapshot {
  status: AudioPlaybackStatus;
  progress: number; // 0..1 real buffered progress
  activeId: string | null;
  format: "opus" | "mp3";
  error: string | null;
  metrics: AudioEngineMetrics;
}

type StatusListener = (snapshot: AudioStatusSnapshot) => void;

const AUDIO_CACHE_NAME = "teacher-audio-cache-v4";

/**
 * Monotonic single-channel playback lock.
 * Every new cue calls begin() to invalidate prior tokens and cancel every pending timer.
 */
export class AudioChannelLock {
  private token = 0;
  private timers = new Set<ReturnType<typeof setTimeout>>();

  begin(): number {
    this.cancelAll();
    return ++this.token;
  }

  current(): number {
    return this.token;
  }

  isActive(token: number): boolean {
    return this.token === token;
  }

  schedule(fn: () => void, ms: number, token: number): ReturnType<typeof setTimeout> {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (this.isActive(token)) {
        fn();
      }
    }, ms);
    this.timers.add(timer);
    return timer;
  }

  cancelAll(): void {
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers.clear();
  }
}

function getNetworkProfile(): { saveData: boolean; allowPrefetch: boolean; isSlow: boolean } {
  if (typeof navigator === "undefined") {
    return { saveData: false, allowPrefetch: true, isSlow: false };
  }
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  const saveData = Boolean(nav.connection?.saveData);
  const eff = nav.connection?.effectiveType ?? "4g";
  const isSlow = saveData || eff === "slow-2g" || eff === "2g";
  return {
    saveData,
    isSlow,
    allowPrefetch: !isSlow,
  };
}

function toOpusUrl(mp3Url: string): string {
  return mp3Url.replace(/^\/audio\/([^/]+)\.mp3$/i, "/audio/opus/$1.opus");
}

function withVersion(url: string, version: string): string {
  return url.includes("?") ? `${url}&v=${version}` : `${url}?v=${version}`;
}

class LabAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private voiceGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private mediaSourceNode: MediaElementAudioSourceNode | null = null;
  private timeData: Uint8Array<ArrayBuffer> | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private smoothedAmp = 0;

  // Reusable progressive streaming elements (zero full-file decode wait!)
  private voiceAudio: HTMLAudioElement | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private bgmStarted = false;
  private bgmLoading = false;
  private opusSupported: boolean | null = null;
  private opusDisabled = false;
  private activeElementUsingOpus = false;
  private swRegistered = false;

  private manifest: AudioManifest = {};
  private manifestLoaded = false;
  private manifestPromise: Promise<AudioManifest> | null = null;

  // Small bounded LRU buffer cache strictly for instant gapless short clips (count_1..10 & SFX)
  private bufferCache = new Map<string, AudioBuffer>();
  private inflightBuffers = new Map<string, Promise<AudioBuffer | null>>();
  private inflightPrefetch = new Map<string, Promise<void>>();
  private rhubarbCache = new Map<string, RhubarbMouthCue[] | null>();

  private activeSource: AudioBufferSourceNode | null = null;
  private activeResolve: (() => void) | null = null;
  private activeCleanup: (() => void) | null = null;
  private activeFallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private activeSafetyTimer: ReturnType<typeof setTimeout> | null = null;
  private activeStallTimer: ReturnType<typeof setTimeout> | null = null;
  private activeStartTime = 0;
  private activeRhubarbCues: RhubarbMouthCue[] | null = null;
  private activeClipId: string | null = null;
  private activeMode: "stream" | "buffer" | "none" = "none";
  private voiceToken = 0;
  private readonly channelLock = new AudioChannelLock();

  private voiceMuted = false;
  private bgmMuted = true;
  private isPlayingVoice = false;

  private status: AudioPlaybackStatus = "idle";
  private bufferProgress = 0;
  private errorMessage: string | null = null;
  private listeners = new Set<StatusListener>();
  private metrics: AudioEngineMetrics = {
    format: "mp3",
    timeToFirstDataMs: 0,
    timeToFirstAudioMs: 0,
    startupLatencyMs: 0,
    stallCount: 0,
    failedCount: 0,
    retries: 0,
    totalBytesPrefetched: 0,
  };

  private static readonly ASSET_VERSION = "12";
  private static readonly STALL_TIMEOUT_MS = 3000;
  private static readonly MAX_RETRIES = 1;
  private static readonly SILENT_WAV_DATA_URI =
    "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
  private voicePrimed = false;
  private lastSpamBeepAt = 0;

  constructor() {
    if (typeof window !== "undefined") {
      this.detectOpusSupport();
      this.registerAudioServiceWorker();
    }
  }

  private registerAudioServiceWorker(): void {
    if (this.swRegistered || typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    this.swRegistered = true;
    const reg = () => {
      // Single consolidated root Service Worker (/sw.js) — avoids dual-SW scope conflicts!
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch(() => {
          // Optional enhancement; HTTP + Cache API remain active
        });
    };
    if (document.readyState === "complete") reg();
    else window.addEventListener("load", reg, { once: true });
  }

  private detectOpusSupport(): boolean {
    if (this.opusDisabled) return false;
    if (this.opusSupported !== null) return this.opusSupported;
    if (typeof Audio === "undefined") {
      this.opusSupported = false;
      return false;
    }
    try {
      const probe = new Audio();
      const can = probe.canPlayType('audio/ogg; codecs="opus"');
      this.opusSupported = can === "probably" || can === "maybe";
    } catch {
      this.opusSupported = false;
    }
    this.metrics.format = this.opusSupported ? "opus" : "mp3";
    return this.opusSupported;
  }

  private resolveUrl(mp3Url: string, _forceMp3 = false): { url: string; isOpus: boolean } {
    // Always serve canonical verified Maya 2 MP3 files (never stale legacy Edge-TTS /audio/opus/*.opus!)
    return {
      url: withVersion(mp3Url, LabAudioEngine.ASSET_VERSION),
      isOpus: false,
    };
  }

  private emitStatus(): void {
    const snap: AudioStatusSnapshot = {
      status: this.status,
      progress: this.bufferProgress,
      activeId: this.activeClipId,
      format: this.detectOpusSupport() ? "opus" : "mp3",
      error: this.errorMessage,
      metrics: { ...this.metrics },
    };
    if (typeof window !== "undefined") {
      (window as unknown as Record<string, unknown>).__AUDIO_ENGINE_METRICS__ = snap;
    }
    for (const cb of this.listeners) {
      try {
        cb(snap);
      } catch {
        // Guard listener exceptions
      }
    }
  }

  subscribeStatus(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener(this.getPlaybackState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getPlaybackState(): AudioStatusSnapshot {
    return {
      status: this.status,
      progress: this.bufferProgress,
      activeId: this.activeClipId,
      format: this.detectOpusSupport() ? "opus" : "mp3",
      error: this.errorMessage,
      metrics: { ...this.metrics },
    };
  }

  private setStatus(
    status: AudioPlaybackStatus,
    progress?: number,
    error: string | null = null
  ): void {
    this.status = status;
    if (typeof progress === "number") {
      this.bufferProgress = Math.max(0, Math.min(1, progress));
    }
    this.errorMessage = error;
    this.emitStatus();
  }

  async loadManifest(): Promise<AudioManifest> {
    if (this.manifestLoaded) return this.manifest;
    if (this.manifestPromise) return this.manifestPromise;

    this.manifestPromise = (async () => {
      try {
        // Load authoritative static manifest.json directly (avoid hardcoded meethi_madam/hi backend override)
        const res = await fetch(`/audio/manifest.json?v=${LabAudioEngine.ASSET_VERSION}`, {
          cache: "no-cache",
        });
        if (res.ok) {
          this.manifest = (await res.json()) as AudioManifest;
          this.manifestLoaded = true;
        }
      } catch {
        // Manifest retryable on next call
      } finally {
        this.manifestPromise = null;
      }
      return this.manifest;
    })();

    return this.manifestPromise;
  }

  getEntry(id: string): AudioManifestEntry | undefined {
    return this.manifest[id];
  }

  private getTargetVoiceGain(): number {
    if (this.voiceMuted) return 0;
    // Strong clean boost for phone speakers (protected by brickwall compressor limiter)
    return this.activeElementUsingOpus ? 2.8 : 3.8;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.45;
      this.timeData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = this.getTargetVoiceGain();

      // Punchy broadcast limiter keeps boosted voice loud & crisp on phone speakers with zero clipping
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -6;
      compressor.knee.value = 8;
      compressor.ratio.value = 10;
      compressor.attack.value = 0.002;
      compressor.release.value = 0.12;

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0;

      this.voiceGain.connect(this.analyser);
      this.analyser.connect(compressor);
      compressor.connect(this.ctx.destination);
      this.bgmGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureVoiceElement(): HTMLAudioElement | null {
    if (typeof Audio === "undefined") return null;
    if (!this.voiceAudio) {
      const el = new Audio();
      el.preload = "auto";
      el.crossOrigin = "anonymous";
      el.setAttribute("playsinline", "true");
      this.voiceAudio = el;
    }

    // Wire Web Audio AnalyserNode ONCE for real-time FFT formant lip-sync over progressive streams
    const ctx = this.ensureContext();
    if (ctx && this.voiceGain && !this.mediaSourceNode) {
      try {
        this.mediaSourceNode = ctx.createMediaElementSource(this.voiceAudio);
        this.mediaSourceNode.connect(this.voiceGain);
      } catch {
        // Fallback: native HTMLAudioElement playback volume still works even if MediaElementSource fails
        this.voiceAudio.muted = this.voiceMuted;
        this.voiceAudio.volume = 1;
      }
    }
    return this.voiceAudio;
  }

  /**
   * Unlocks AudioContext and silently primes the reusable HTMLAudioElement synchronously
   * inside the user gesture so mobile Safari/Chrome allow delayed playback after awaits.
   */
  unlockAndStartBgm(): void {
    void this.loadManifest();
    this.ensureContext();
    const el = this.ensureVoiceElement();
    if (el && !this.voicePrimed && !this.isPlayingVoice) {
      this.voicePrimed = true;
      try {
        const prevMuted = el.muted;
        el.muted = true;
        el.src = LabAudioEngine.SILENT_WAV_DATA_URI;
        const p = el.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            el.pause();
            el.currentTime = 0;
            el.muted = prevMuted;
          }).catch(() => {
            this.voicePrimed = false;
            el.muted = prevMuted;
          });
        } else {
          el.muted = prevMuted;
        }
      } catch {
        this.voicePrimed = false;
      }
    }
  }

  private async warmUrlCache(mp3Url: string): Promise<void> {
    if (typeof window === "undefined" || !getNetworkProfile().allowPrefetch) return;
    const { url } = this.resolveUrl(mp3Url);
    if (this.inflightPrefetch.has(url)) return this.inflightPrefetch.get(url);

    const p = (async () => {
      try {
        if ("caches" in window) {
          const store = await window.caches.open(AUDIO_CACHE_NAME);
          const hit = await store.match(url);
          if (hit) return;
          const res = await fetch(url, { cache: "force-cache" });
          if (res.ok) {
            const bytes = Number(res.headers.get("content-length") || 0);
            this.metrics.totalBytesPrefetched += bytes;
            await store.put(url, res.clone());
          }
        } else {
          const res = await fetch(url, { cache: "force-cache" });
          if (res.ok) {
            const bytes = Number(res.headers.get("content-length") || 0);
            this.metrics.totalBytesPrefetched += bytes;
          }
        }
      } catch {
        // Non-fatal speculative prefetch failure
      } finally {
        this.inflightPrefetch.delete(url);
      }
    })();

    this.inflightPrefetch.set(url, p);
    return p;
  }

  /**
   * Smart start-screen / lookahead prefetch for a small list of likely next clip IDs.
   * Respects Save-Data and slow 2G networks automatically.
   */
  async prefetchClipIds(ids: string[]): Promise<void> {
    if (!getNetworkProfile().allowPrefetch) return;
    await this.loadManifest();
    const urls = ids
      .map((id) => this.manifest[id]?.file)
      .filter((u): u is string => Boolean(u));
    for (const url of urls) {
      void this.warmUrlCache(url);
    }
  }

  /**
   * Small decoded Web Audio buffer fetcher strictly for gapless counting (count_1..10) & SFX.
   */
  private async fetchBuffer(mp3Url: string, forceMp3 = false): Promise<AudioBuffer | null> {
    const { url, isOpus } = this.resolveUrl(mp3Url, forceMp3);
    const cached = this.bufferCache.get(url);
    if (cached) return cached;

    const existing = this.inflightBuffers.get(url);
    if (existing) return existing;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const p = (async () => {
      try {
        let arr: ArrayBuffer | null = null;
        if (typeof window !== "undefined" && "caches" in window) {
          try {
            const store = await window.caches.open(AUDIO_CACHE_NAME);
            const hit = await store.match(url);
            if (hit) arr = await hit.arrayBuffer();
          } catch {
            // Fall through to network
          }
        }
        if (!arr) {
          const res = await fetch(url, { cache: "force-cache" });
          if (!res.ok) {
            if (isOpus && !forceMp3) return await this.fetchBuffer(mp3Url, true);
            return null;
          }
          if (typeof window !== "undefined" && "caches" in window) {
            void window.caches
              .open(AUDIO_CACHE_NAME)
              .then((store) => store.put(url, res.clone()))
              .catch(() => {});
          }
          arr = await res.arrayBuffer();
        }

        const decoded = await ctx.decodeAudioData(arr);
        if (this.bufferCache.size >= 24) {
          const oldestKey = this.bufferCache.keys().next().value;
          if (oldestKey) this.bufferCache.delete(oldestKey);
        }
        this.bufferCache.set(url, decoded);
        return decoded;
      } catch {
        if (isOpus && !forceMp3) {
          this.opusDisabled = true;
          this.metrics.format = "mp3";
          return await this.fetchBuffer(mp3Url, true);
        }
        return null;
      } finally {
        this.inflightBuffers.delete(url);
      }
    })();

    this.inflightBuffers.set(url, p);
    return p;
  }

  private clearVoiceTimers(): void {
    if (this.activeFallbackTimer !== null) {
      clearTimeout(this.activeFallbackTimer);
      this.activeFallbackTimer = null;
    }
    if (this.activeSafetyTimer !== null) {
      clearTimeout(this.activeSafetyTimer);
      this.activeSafetyTimer = null;
    }
    if (this.activeStallTimer !== null) {
      clearTimeout(this.activeStallTimer);
      this.activeStallTimer = null;
    }
  }

  private haltActiveSource(): void {
    this.clearVoiceTimers();
    this.channelLock.cancelAll();
    if (this.activeCleanup) {
      const cleanup = this.activeCleanup;
      this.activeCleanup = null;
      cleanup();
    }
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.activeSource = null;
    }
    if (this.voiceAudio) {
      try {
        this.voiceAudio.pause();
        this.voiceAudio.currentTime = 0;
      } catch {
        // Ignore pause/seek error
      }
    }
    this.isPlayingVoice = false;
    this.activeMode = "none";
    this.activeClipId = null;
    this.activeRhubarbCues = null;
    this.smoothedAmp = 0;
    if (this.activeResolve) {
      const r = this.activeResolve;
      this.activeResolve = null;
      r();
    }
  }

  stopVoice(): void {
    this.voiceToken = this.channelLock.begin();
    this.haltActiveSource();
    this.setStatus("idle", 0, null);
  }

  clearSceneCache(): void {
    this.stopVoice();
    for (const key of Array.from(this.bufferCache.keys())) {
      if (!key.includes("bgm") && !key.includes("count_")) {
        this.bufferCache.delete(key);
      }
    }
    if (this.rhubarbCache.size > 24) {
      this.rhubarbCache.clear();
    }
  }

  async preloadClips(ids: string[]): Promise<void> {
    await this.loadManifest();
    const allow = getNetworkProfile().allowPrefetch;
    await Promise.all(
      ids.map((id) => {
        const entry = this.manifest[id];
        if (!entry) return Promise.resolve(null);
        // Gapless short counting clips decode cleanly into tiny AudioBuffers; long clips warm Cache API
        if (id.startsWith("count_")) return this.fetchBuffer(entry.file);
        return allow ? this.warmUrlCache(entry.file) : Promise.resolve();
      })
    );
  }

  private waitCancelable(ms: number, token: number): Promise<void> {
    if (!this.channelLock.isActive(token) || this.voiceToken !== token) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const timer = this.channelLock.schedule(() => {
        if (this.activeFallbackTimer === timer) this.activeFallbackTimer = null;
        if (this.activeResolve === finish) this.activeResolve = null;
        resolve();
      }, ms, token);
      const finish = () => {
        clearTimeout(timer);
        if (this.activeFallbackTimer === timer) this.activeFallbackTimer = null;
        resolve();
      };
      this.activeFallbackTimer = timer;
      this.activeResolve = finish;
    });
  }

  private playBufferClip(
    id: string,
    mp3Url: string,
    rhubarbUrl: string | null,
    myToken: number,
    fallbackMs: number
  ): Promise<void> {
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    this.setStatus("loading", 0.25, null);

    // Opportunistic non-blocking Rhubarb load!
    if (rhubarbUrl) {
      void this.fetchRhubarb(rhubarbUrl).then((cues) => {
        if (this.voiceToken === myToken && this.isPlayingVoice) {
          this.activeRhubarbCues = cues;
        }
      });
    }

    return (async () => {
      const buf = await this.fetchBuffer(mp3Url);
      if (this.voiceToken !== myToken) return;
      if (!buf) {
        this.metrics.failedCount++;
        this.setStatus("error", 0, "आवाज़ लोड नहीं हो पाई — फिर कोशिश करें");
        await this.waitCancelable(fallbackMs, myToken);
        return;
      }

      const ctx = this.ensureContext();
      if (!ctx || !this.voiceGain) {
        await this.waitCancelable(fallbackMs, myToken);
        return;
      }

      this.haltActiveSource();
      if (this.voiceToken !== myToken) return;

      this.activeElementUsingOpus = this.detectOpusSupport();
      this.voiceGain.gain.setValueAtTime(this.getTargetVoiceGain(), ctx.currentTime);

      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      this.metrics.timeToFirstDataMs = Math.round(now - t0);
      this.metrics.timeToFirstAudioMs = Math.round(now - t0);
      this.metrics.startupLatencyMs = Math.round(now - t0);

      await new Promise<void>((resolve) => {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(this.voiceGain!);

        this.activeSource = src;
        this.activeClipId = id;
        this.activeMode = "buffer";
        this.activeStartTime = ctx.currentTime;
        this.isPlayingVoice = true;
        this.setStatus("playing", 1, null);

        let settled = false;
        const settle = () => {
          if (settled) return;
          settled = true;
          this.clearVoiceTimers();
          if (this.activeSource === src) {
            try {
              src.onended = null;
              src.disconnect();
            } catch {
              // Safe disconnect
            }
            this.activeSource = null;
            this.activeRhubarbCues = null;
            this.isPlayingVoice = false;
            this.activeMode = "none";
            this.activeClipId = null;
            this.smoothedAmp = 0;
            this.setStatus("idle", 0, null);
          }
          if (this.activeResolve === settle) this.activeResolve = null;
          resolve();
        };

        this.activeResolve = settle;
        src.onended = settle;
        this.activeSafetyTimer = setTimeout(
          settle,
          Math.max(800, Math.round(buf.duration * 1000) + 900)
        );
        try {
          src.start(0);
        } catch {
          settle();
        }
      });
    })();
  }

  private playStreamClip(
    id: string,
    mp3Url: string,
    rhubarbUrl: string | null,
    myToken: number,
    fallbackMs: number,
    attempt = 0,
    forceMp3 = false
  ): Promise<void> {
    const audio = this.ensureVoiceElement();
    if (!audio) {
      return this.playBufferClip(id, mp3Url, rhubarbUrl, myToken, fallbackMs);
    }

    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const { url, isOpus } = this.resolveUrl(mp3Url, forceMp3);
    this.activeElementUsingOpus = isOpus;
    this.activeClipId = id;
    this.activeMode = "stream";

    if (this.voiceGain && this.ctx) {
      this.voiceGain.gain.setValueAtTime(this.getTargetVoiceGain(), this.ctx.currentTime);
    }

    this.setStatus("loading", 0.08, null);

    // Opportunistic non-blocking Rhubarb load — voice starts IMMEDIATELY without waiting for JSON!
    if (rhubarbUrl) {
      const cachedCues = this.rhubarbCache.get(rhubarbUrl);
      if (cachedCues !== undefined) {
        this.activeRhubarbCues = cachedCues;
      } else {
        this.activeRhubarbCues = null;
        void this.fetchRhubarb(rhubarbUrl).then((cues) => {
          if (this.voiceToken === myToken && this.activeClipId === id) {
            this.activeRhubarbCues = cues;
          }
        });
      }
    } else {
      this.activeRhubarbCues = null;
    }

    return new Promise<void>((resolve) => {
      let settled = false;
      let firstDataRecorded = false;
      let firstAudioRecorded = false;

      const updateBuffered = () => {
        if (!audio.duration || !isFinite(audio.duration) || audio.buffered.length === 0) return;
        try {
          const end = audio.buffered.end(audio.buffered.length - 1);
          this.bufferProgress = Math.max(this.bufferProgress, Math.min(1, end / audio.duration));
          this.emitStatus();
        } catch {
          // Ignore invalid TimeRanges
        }
      };

      const cleanupListeners = () => {
        audio.removeEventListener("loadeddata", onLoadedData);
        audio.removeEventListener("canplay", onCanPlay);
        audio.removeEventListener("playing", onPlaying);
        audio.removeEventListener("waiting", onWaiting);
        audio.removeEventListener("stalled", onStalled);
        audio.removeEventListener("progress", onProgress);
        audio.removeEventListener("ended", onEnded);
        audio.removeEventListener("error", onError);
      };

      const settle = () => {
        if (settled) return;
        settled = true;
        this.clearVoiceTimers();
        cleanupListeners();
        if (this.activeCleanup === cleanupListeners) this.activeCleanup = null;
        if (this.activeResolve === settle) this.activeResolve = null;
        if (this.voiceToken === myToken) {
          this.isPlayingVoice = false;
          this.activeMode = "none";
          this.activeClipId = null;
          this.activeRhubarbCues = null;
          this.smoothedAmp = 0;
          if (this.status !== "error") {
            this.setStatus("idle", 0, null);
          }
        }
        resolve();
      };

      const retryOrFallback = async (reason: "error" | "stall") => {
        if (settled || this.voiceToken !== myToken) {
          settle();
          return;
        }
        cleanupListeners();
        this.clearVoiceTimers();

        // If Opus failed to decode/stream, automatically fall back to MP3 compatibility copy!
        if (isOpus && !forceMp3) {
          this.metrics.retries++;
          if (reason === "error") this.opusDisabled = true;
          this.metrics.format = this.detectOpusSupport() ? "opus" : "mp3";
          await this.playStreamClip(id, mp3Url, rhubarbUrl, myToken, fallbackMs, attempt, true);
          settled = true;
          resolve();
          return;
        }

        if (attempt < LabAudioEngine.MAX_RETRIES) {
          this.metrics.retries++;
          this.setStatus("buffering", 0.15, null);
          await this.waitCancelable(350 * (attempt + 1), myToken);
          if (this.voiceToken !== myToken) {
            settled = true;
            resolve();
            return;
          }
          await this.playStreamClip(id, mp3Url, rhubarbUrl, myToken, fallbackMs, attempt + 1, forceMp3);
          settled = true;
          resolve();
          return;
        }

        this.metrics.failedCount++;
        this.setStatus("error", 0, "आवाज़ लोड नहीं हो पाई — सुनो दबाएँ");
        settle();
      };

      const onLoadedData = () => {
        if (!firstDataRecorded) {
          firstDataRecorded = true;
          const now = typeof performance !== "undefined" ? performance.now() : Date.now();
          this.metrics.timeToFirstDataMs = Math.round(now - t0);
        }
        updateBuffered();
      };

      const onCanPlay = () => {
        updateBuffered();
        if (!settled && this.voiceToken === myToken && audio.paused) {
          audio.play().catch(() => {
            // Autoplay rejected — wait gracefully without hanging forever
            this.setStatus("error", 0, "सुनने के लिए सुनो बटन दबाएँ");
            settle();
          });
        }
      };

      const onPlaying = () => {
        if (this.activeStallTimer !== null) {
          clearTimeout(this.activeStallTimer);
          this.activeStallTimer = null;
        }
        this.isPlayingVoice = true;
        if (!firstAudioRecorded) {
          firstAudioRecorded = true;
          const now = typeof performance !== "undefined" ? performance.now() : Date.now();
          this.metrics.timeToFirstAudioMs = Math.round(now - t0);
          this.metrics.startupLatencyMs = Math.round(now - t0);
        }
        updateBuffered();
        this.setStatus("playing", Math.max(0.25, this.bufferProgress), null);
      };

      const onWaiting = () => {
        if (!settled && this.voiceToken === myToken) {
          this.metrics.stallCount++;
          this.setStatus("buffering", this.bufferProgress, null);
        }
      };

      const onStalled = () => {
        if (!settled && this.voiceToken === myToken) {
          this.metrics.stallCount++;
          this.setStatus("buffering", this.bufferProgress, null);
        }
      };

      const onProgress = () => updateBuffered();
      const onEnded = () => settle();
      const onError = () => void retryOrFallback("error");

      this.activeCleanup = cleanupListeners;
      this.activeResolve = settle;

      audio.addEventListener("loadeddata", onLoadedData);
      audio.addEventListener("canplay", onCanPlay);
      audio.addEventListener("playing", onPlaying);
      audio.addEventListener("waiting", onWaiting);
      audio.addEventListener("stalled", onStalled);
      audio.addEventListener("progress", onProgress);
      audio.addEventListener("ended", onEnded);
      audio.addEventListener("error", onError);

      // Stall watchdog prevents indefinite spinner on broken mobile connections
      this.activeStallTimer = setTimeout(() => {
        if (!firstAudioRecorded && !settled && this.voiceToken === myToken) {
          this.metrics.stallCount++;
          void retryOrFallback("stall");
        }
      }, LabAudioEngine.STALL_TIMEOUT_MS);

      // Hard safety duration guard so a missed onended event never freezes the quiz loop
      this.activeSafetyTimer = setTimeout(
        settle,
        Math.max(2000, fallbackMs + 2500)
      );

      audio.muted = this.mediaSourceNode ? false : this.voiceMuted;
      const targetHref = new URL(url, window.location.origin).href;
      if (audio.src !== targetHref || attempt > 0 || Boolean(audio.error)) {
        audio.src = url;
        audio.load();
      } else {
        audio.currentTime = 0;
      }

      // Kick off progressive playback immediately (browsers start playing on initial buffered chunk!)
      audio.play().catch((err: unknown) => {
        // Ignore AbortError caused by rapid Next click; wait for canplay otherwise
        const name = (err as { name?: string })?.name;
        if (name === "NotAllowedError") {
          this.setStatus("error", 0, "सुनने के लिए सुनो बटन दबाएँ");
          settle();
        }
      });
    });
  }

  async playClip(id: string): Promise<void> {
    // Claim unique monotonic playback token BEFORE any await so concurrent cues NEVER overlap!
    const myToken = this.channelLock.begin();
    this.voiceToken = myToken;
    this.haltActiveSource();

    await this.loadManifest();
    if (!this.channelLock.isActive(myToken) || this.voiceToken !== myToken) return;

    const entry = this.manifest[id];
    const fallbackMs = Math.max(600, Math.round((entry?.duration ?? 1.2) * 1000));

    if (!entry) {
      console.warn(`[AudioEngine] Missing manifest entry for clip: ${id}`);
      await this.waitCancelable(250, myToken);
      return;
    }

    const rhubarbUrl =
      entry.rhubarb ?? (!id.startsWith("opt_") ? `/audio/lipsync/${id}.json` : null);

    // Gapless counting digits use tiny decoded AudioBuffers; everything else streams progressively!
    if (id.startsWith("count_")) {
      await this.playBufferClip(id, entry.file, rhubarbUrl, myToken, fallbackMs);
      return;
    }

    await this.playStreamClip(id, entry.file, rhubarbUrl, myToken, fallbackMs);
  }

  private async fetchRhubarb(url: string): Promise<RhubarbMouthCue[] | null> {
    if (this.rhubarbCache.has(url)) {
      return this.rhubarbCache.get(url) ?? null;
    }
    try {
      const res = await fetch(withVersion(url, LabAudioEngine.ASSET_VERSION), {
        cache: "force-cache",
      });
      if (!res.ok) {
        this.rhubarbCache.set(url, null);
        return null;
      }
      const data = (await res.json()) as { mouthCues?: RhubarbMouthCue[] };
      const cues = data.mouthCues ?? null;
      this.rhubarbCache.set(url, cues);
      return cues;
    } catch {
      this.rhubarbCache.set(url, null);
      return null;
    }
  }

  getActiveRhubarbViseme(): RhubarbMouthCue["value"] | null {
    if (!this.isPlayingVoice || !this.activeRhubarbCues) return null;
    const elapsed = this.getPlaybackTime();
    for (const cue of this.activeRhubarbCues) {
      if (elapsed >= cue.start && elapsed <= cue.end) {
        return cue.value;
      }
    }
    return "X";
  }

  playSpamBeep(): void {
    // Disabled intentionally: harsh beeps feel like scolding to young children.
    // Option buttons stay gently paused during explanation instead.
    return;
  }

  async playSfx(url: string, volume = 0.45): Promise<void> {
    if (this.voiceMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const buf = await this.fetchBuffer(url);
    if (!buf || this.voiceMuted) return;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.buffer = buf;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.onended = () => {
      try {
        src.disconnect();
        gain.disconnect();
      } catch {
        // Safe cleanup
      }
    };
    src.start(0);
  }

  setVoiceMuted(muted: boolean): void {
    this.voiceMuted = muted;
    if (this.voiceGain && this.ctx) {
      this.voiceGain.gain.setTargetAtTime(
        this.getTargetVoiceGain(),
        this.ctx.currentTime,
        0.02
      );
    }
    if (this.voiceAudio && !this.mediaSourceNode) {
      this.voiceAudio.muted = muted;
    }
  }

  setBgmMuted(_muted: boolean): void {
    // Background music permanently disabled per user request
    this.bgmMuted = true;
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio.volume = 0;
    }
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
    }
  }

  getIsSpeaking(): boolean {
    return this.isPlayingVoice && !this.voiceMuted;
  }

  getPlaybackTime(): number {
    if (!this.isPlayingVoice) return 0;
    if (this.activeMode === "stream" && this.voiceAudio) {
      return Math.max(0, this.voiceAudio.currentTime || 0);
    }
    if (!this.ctx) return 0;
    return Math.max(0, this.ctx.currentTime - this.activeStartTime);
  }

  /**
   * Single-source LipSync frame:
   * 1. Offline Rhubarb JSON timestamp-synced viseme (A..H, X) when loaded.
   * 2. Real-time FFT vocal formant bands (Low=oo/uu, Mid=aa, High=ee) via AnalyserNode.
   */
  getLipSyncFrame(): LipSyncFrame {
    const currentTime = this.getPlaybackTime();

    if (!this.isPlayingVoice || !this.analyser || !this.timeData || !this.freqData) {
      this.smoothedAmp = 0;
      return {
        cue: "X",
        viseme: "closed",
        weight: 0,
        isSpeaking: false,
        currentTime: 0,
        source: "idle",
      };
    }

    const rhubarb = this.getActiveRhubarbViseme();
    if (rhubarb) {
      const legacyMap: Record<RhubarbCueValue, VisemeTarget> = {
        X: "closed",
        A: "m",
        B: "ee",
        C: "aa",
        D: "aa",
        E: "oo",
        F: "uu",
        G: "ee",
        H: "oo",
      };
      return {
        cue: rhubarb,
        viseme: legacyMap[rhubarb],
        weight: rhubarb === "X" ? 0 : 1.0,
        isSpeaking: rhubarb !== "X",
        currentTime,
        source: "rhubarb",
      };
    }

    this.analyser.getByteTimeDomainData(this.timeData);
    this.analyser.getByteFrequencyData(this.freqData);

    let sumSq = 0;
    for (let i = 0; i < this.timeData.length; i++) {
      const norm = (this.timeData[i] - 128) / 128;
      sumSq += norm * norm;
    }
    const rms = Math.sqrt(sumSq / this.timeData.length);
    const rawAmp = Math.min(1, Math.max(0, rms - 0.02) * 4.5);

    const alpha = rawAmp > this.smoothedAmp ? 0.38 : 0.24;
    this.smoothedAmp += (rawAmp - this.smoothedAmp) * alpha;

    if (this.smoothedAmp < 0.075) {
      return {
        cue: "X",
        viseme: "closed",
        weight: 0,
        isSpeaking: false,
        currentTime,
        source: "analyser",
      };
    }

    const binHz = (this.ctx?.sampleRate ?? 48000) / 512;
    const bandEnergy = (loHz: number, hiHz: number) => {
      const lo = Math.max(1, Math.floor(loHz / binHz));
      const hi = Math.min(this.freqData!.length - 1, Math.ceil(hiHz / binHz));
      let acc = 0;
      let count = 0;
      for (let i = lo; i <= hi; i++) {
        acc += this.freqData![i];
        count++;
      }
      return count > 0 ? acc / (count * 255) : 0;
    };

    const low = bandEnergy(180, 620);
    const mid = bandEnergy(620, 1450);
    const high = bandEnergy(1750, 3800);

    let cue: RhubarbCueValue = "D";
    let viseme: VisemeTarget = "aa";
    if (high > mid * 1.15 && high > low * 1.2) {
      cue = high > 0.36 ? "B" : "G";
      viseme = "ee";
    } else if (low > mid * 1.22 && low > high * 1.3) {
      cue = this.smoothedAmp > 0.55 ? "E" : "F";
      viseme = this.smoothedAmp > 0.55 ? "oo" : "uu";
    } else if (this.smoothedAmp < 0.22) {
      cue = "A";
      viseme = "m";
    } else {
      cue = this.smoothedAmp > 0.52 ? "D" : "C";
      viseme = "aa";
    }

    return {
      cue,
      viseme,
      weight: Math.min(1.0, this.smoothedAmp),
      isSpeaking: true,
      currentTime,
      source: "analyser",
    };
  }
}

export const audioEngine = new LabAudioEngine();
