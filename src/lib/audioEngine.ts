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
  weight: number;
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
  progress: number;
  activeId: string | null;
  format: "opus" | "mp3";
  error: string | null;
  metrics: AudioEngineMetrics;
}

type StatusListener = (snapshot: AudioStatusSnapshot) => void;

const AUDIO_CACHE_NAME = "assets-v14";
// Optional external ₹0 CDN (e.g. Cloudflare Pages or R2 custom domain). Empty = local /audio/*
const AUDIO_BASE_URL = (process.env.NEXT_PUBLIC_AUDIO_BASE_URL ?? "").trim().replace(/\/+$/, "");

function withAudioBase(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const normalized = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return AUDIO_BASE_URL ? `${AUDIO_BASE_URL}${normalized}` : normalized;
}

/**
 * Monotonic single-channel playback lock.
 * Every new cue calls begin() to invalidate prior tokens and cancel pending timers.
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
      if (this.isActive(token)) fn();
    }, ms);
    this.timers.add(timer);
    return timer;
  }

  cancelAll(): void {
    for (const timer of this.timers) clearTimeout(timer);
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
  return { saveData, isSlow, allowPrefetch: !isSlow };
}

function withVersion(url: string, version: string): string {
  return url.includes("?") ? `${url}&v=${version}` : `${url}?v=${version}`;
}

function setIosAudioSession(mode: "playback" | "play-and-record"): void {
  try {
    const nav = navigator as unknown as { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = mode;
  } catch {
    // Unsupported browser
  }
}

/**
 * Pure Web Audio Engine (fetch -> decodeAudioData -> AudioBufferSourceNode).
 * Replaces HTMLAudioElement/Range streaming to eliminate mobile stall timers,
 * Range 206 quirks, and iOS silent-switch / createMediaElementSource muting.
 */
class LabAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private voiceGain: GainNode | null = null;
  private timeData: Uint8Array<ArrayBuffer> | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private smoothedAmp = 0;

  private swRegistered = false;
  private manifest: AudioManifest = {};
  private loadedShards = new Set<string>();
  private shardPromises = new Map<string, Promise<AudioManifest>>();
  private activeTeacherId = "scientist";
  private activeLang: "hi" | "en" = "hi";
  private manifestLoaded = false;
  private manifestPromise: Promise<AudioManifest> | null = null;
  private preloadEpoch = 0;

  // Bounded LRU cache of decoded AudioBuffers (instant replay, zero re-decode)
  private rawAudioCache = new Map<string, ArrayBuffer>();
  private inflightRaw = new Map<string, Promise<ArrayBuffer | null>>();
  private pendingWarmUrls = new Set<string>();
  private bufferCache = new Map<string, AudioBuffer>();
  private inflightBuffers = new Map<string, Promise<AudioBuffer | null>>();
  private inflightPrefetch = new Map<string, Promise<void>>();
  private rhubarbCache = new Map<string, RhubarbMouthCue[] | null>();

  private activeSource: AudioBufferSourceNode | null = null;
  private activeSourceGain: GainNode | null = null;
  private activeSeqItems: Array<{
    id: string;
    src: AudioBufferSourceNode;
    gain: GainNode;
    at: number;
    offset: number;
    dur: number;
    rhubarbCues: RhubarbMouthCue[] | null;
  }> = [];
  private trimCache = new WeakMap<AudioBuffer, { offset: number; dur: number }>();
  private activeResolve: (() => void) | null = null;
  private activeFallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private activeSafetyTimer: ReturnType<typeof setTimeout> | null = null;
  private activeStartTime = 0;
  private activeRhubarbCues: RhubarbMouthCue[] | null = null;
  private activeClipId: string | null = null;
  private voiceToken = 0;
  private readonly channelLock = new AudioChannelLock();

  private voiceMuted = false;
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

  private static readonly ASSET_VERSION = "14";
  private static readonly FETCH_TIMEOUT_MS = 5000;
  private static readonly MAX_BUFFERS = 48;

  constructor() {
    if (typeof window !== "undefined") {
      this.registerAudioServiceWorker();
    }
  }

  private registerAudioServiceWorker(): void {
    if (this.swRegistered || typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    this.swRegistered = true;
    const reg = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    };
    if (document.readyState === "complete") reg();
    else window.addEventListener("load", reg, { once: true });
  }

  private resolveUrl(mp3Url: string): string {
    return withVersion(withAudioBase(mp3Url), LabAudioEngine.ASSET_VERSION);
  }

  private emitStatus(): void {
    const snap: AudioStatusSnapshot = {
      status: this.status,
      progress: this.bufferProgress,
      activeId: this.activeClipId,
      format: "mp3",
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
      format: "mp3",
      error: this.errorMessage,
      metrics: { ...this.metrics },
    };
  }

  private setStatus(status: AudioPlaybackStatus, progress?: number, error: string | null = null): void {
    this.status = status;
    if (typeof progress === "number") {
      this.bufferProgress = Math.max(0, Math.min(1, progress));
    }
    this.errorMessage = error;
    this.emitStatus();
  }

  /**
   * Tracks the active teacher + language and cancels stale background preloads when changed.
   */
  setActiveSession(teacherId: string, lang: "hi" | "en"): void {
    if (this.activeTeacherId === teacherId && this.activeLang === lang) return;
    this.activeTeacherId = teacherId;
    this.activeLang = lang;
    this.cancelPendingPreloads();
  }

  cancelPendingPreloads(): void {
    this.preloadEpoch++;
    this.pendingWarmUrls.clear();
  }

  private async ensureActiveShard(): Promise<AudioManifest> {
    const key = `${this.activeTeacherId}_${this.activeLang}`;
    if (this.loadedShards.has(key)) return this.manifest;
    return this.loadShard(this.activeTeacherId, this.activeLang);
  }

  /**
   * Loads the lightweight per-teacher+language shard (~106-184 KB instead of 1.39 MB!).
   * Shares one in-flight promise per shard key; falls back to manifest.json ONLY if shard fetch fails.
   */
  async loadShard(teacherId: string, lang: "hi" | "en"): Promise<AudioManifest> {
    const shardTeacher = teacherId;
    const key = `${shardTeacher}_${lang}`;
    if (this.loadedShards.has(key)) return this.manifest;
    const inflight = this.shardPromises.get(key);
    if (inflight) return inflight;

    const p = (async () => {
      try {
        const res = await fetch(withAudioBase(`/audio/shards/${key}.json?v=${LabAudioEngine.ASSET_VERSION}`), {
          cache: "no-cache",
        });
        if (res.ok) {
          const data = (await res.json()) as AudioManifest;
          this.manifest = { ...this.manifest, ...data };
          this.loadedShards.add(key);
          this.manifestLoaded = true;
          return this.manifest;
        }
      } catch {
        // Fall through to full manifest fallback
      } finally {
        this.shardPromises.delete(key);
      }
      return this.loadManifest();
    })();

    this.shardPromises.set(key, p);
    return p;
  }

  async loadManifest(): Promise<AudioManifest> {
    if (this.manifestLoaded && Object.keys(this.manifest).length > 0) return this.manifest;
    if (this.manifestPromise) return this.manifestPromise;

    this.manifestPromise = (async () => {
      try {
        const res = await fetch(withAudioBase(`/audio/manifest.json?v=${LabAudioEngine.ASSET_VERSION}`), {
          cache: "no-cache",
        });
        if (res.ok) {
          const full = (await res.json()) as AudioManifest;
          this.manifest = { ...full, ...this.manifest };
          this.manifestLoaded = true;
        }
      } catch {
        // Retryable on next call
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
    // Maya 2 files are normalized to -14 LUFS; gentle 1.8x boost protected by limiter keeps voice loud & clean
    return 1.8;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.45;
      this.timeData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = this.getTargetVoiceGain();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -6;
      compressor.knee.value = 8;
      compressor.ratio.value = 10;
      compressor.attack.value = 0.002;
      compressor.release.value = 0.12;

      this.voiceGain.connect(this.analyser);
      this.analyser.connect(compressor);
      compressor.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Call synchronously inside a user tap!
   * Sets iOS audioSession to 'playback' (plays even with silent switch on) and unlocks AudioContext.
   */
  unlockAudio(): void {
    setIosAudioSession("playback");
    const ctx = this.ensureContext();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    if (ctx && this.pendingWarmUrls.size > 0) {
      const urls = Array.from(this.pendingWarmUrls);
      this.pendingWarmUrls.clear();
      for (const mp3Url of urls) {
        void this.fetchBuffer(mp3Url);
      }
    }
  }

  unlockAndStartBgm(): void {
    this.unlockAudio();
  }

  private async warmUrlCache(mp3Url: string, expectedEpoch: number): Promise<void> {
    if (
      typeof window === "undefined" ||
      !getNetworkProfile().allowPrefetch ||
      expectedEpoch !== this.preloadEpoch
    ) {
      return;
    }
    const url = this.resolveUrl(mp3Url);
    if (this.bufferCache.has(url) || this.inflightPrefetch.has(url)) return this.inflightPrefetch.get(url);

    const p = (async () => {
      try {
        await this.fetchBuffer(mp3Url, expectedEpoch);
      } catch {
        // Non-fatal speculative prefetch failure
      } finally {
        this.inflightPrefetch.delete(url);
      }
    })();

    this.inflightPrefetch.set(url, p);
    return p;
  }

  async prefetchClipIds(ids: string[]): Promise<void> {
    if (!getNetworkProfile().allowPrefetch) return;
    const epoch = this.preloadEpoch;
    await this.ensureActiveShard();
    if (epoch !== this.preloadEpoch) return;
    const urls = ids.map((id) => this.manifest[id]?.file).filter((u): u is string => Boolean(u));
    for (const url of urls) {
      if (epoch !== this.preloadEpoch) return;
      void this.warmUrlCache(url, epoch);
    }
  }

  /**
   * Prefetches raw MP3 bytes directly by URL without waiting for manifest.json or AudioContext.
   * When AudioContext is already created, also decodes into bufferCache for 0ms tap playback.
   */
  preloadDirectUrls(mp3Urls: string[]): void {
    if (typeof window === "undefined" || !getNetworkProfile().allowPrefetch) return;
    for (const mp3Url of mp3Urls) {
      const url = this.resolveUrl(mp3Url);
      if (this.bufferCache.has(url)) continue;
      if (this.ctx) {
        void this.fetchBuffer(mp3Url);
      } else {
        this.pendingWarmUrls.add(mp3Url);
        void this.fetchRawBytes(mp3Url);
      }
    }
  }

  private async fetchRawBytes(mp3Url: string): Promise<ArrayBuffer | null> {
    const url = this.resolveUrl(mp3Url);
    const ramHit = this.rawAudioCache.get(url);
    if (ramHit) return ramHit;

    const inflight = this.inflightRaw.get(url);
    if (inflight) return inflight;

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
          const signal =
            typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
              ? AbortSignal.timeout(LabAudioEngine.FETCH_TIMEOUT_MS)
              : undefined;
          const res = await fetch(url, { cache: "force-cache", signal });
          if (!res.ok) return null;
          // Reject SPA HTML 200 fallbacks or opaque responses (protects Cache API on Cloudflare Pages!)
          const ct = (res.headers.get("content-type") ?? "").toLowerCase();
          if (res.type === "opaque" || (ct && !ct.includes("audio/") && !ct.includes("octet-stream"))) {
            return null;
          }
          if (typeof window !== "undefined" && "caches" in window && res.status === 200) {
            void window.caches
              .open(AUDIO_CACHE_NAME)
              .then((store) => store.put(url, res.clone()))
              .catch(() => {});
          }
          arr = await res.arrayBuffer();
          this.metrics.totalBytesPrefetched += arr.byteLength;
        }
        if (!this.bufferCache.has(url)) {
          this.rawAudioCache.set(url, arr);
        }
        return arr;
      } catch {
        return null;
      } finally {
        this.inflightRaw.delete(url);
      }
    })();

    this.inflightRaw.set(url, p);
    return p;
  }

  private async fetchBuffer(mp3Url: string, expectedEpoch?: number): Promise<AudioBuffer | null> {
    if (expectedEpoch !== undefined && expectedEpoch !== this.preloadEpoch) return null;
    const url = this.resolveUrl(mp3Url);
    const cached = this.bufferCache.get(url);
    if (cached) {
      // Refresh LRU order
      this.bufferCache.delete(url);
      this.bufferCache.set(url, cached);
      return cached;
    }

    const existing = this.inflightBuffers.get(url);
    // Only reuse an in-flight buffer promise for speculative preloads so real playback
    // can never receive a null from a cancelled preload epoch.
    if (existing && expectedEpoch !== undefined) return existing;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const p = (async () => {
      try {
        const arr = await this.fetchRawBytes(mp3Url);
        if (!arr) return null;
        if (expectedEpoch !== undefined && expectedEpoch !== this.preloadEpoch) return null;
        const decoded = await ctx.decodeAudioData(arr.slice(0));
        if (expectedEpoch !== undefined && expectedEpoch !== this.preloadEpoch) return null;
        this.rawAudioCache.delete(url);
        this.bufferCache.set(url, decoded);
        if (this.bufferCache.size > LabAudioEngine.MAX_BUFFERS) {
          const oldestKey = this.bufferCache.keys().next().value;
          if (oldestKey) this.bufferCache.delete(oldestKey);
        }
        return decoded;
      } catch {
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
  }

  private getTrimmedBounds(buf: AudioBuffer): { offset: number; dur: number } {
    const cached = this.trimCache.get(buf);
    if (cached) return cached;
    const ch = buf.numberOfChannels > 0 ? buf.getChannelData(0) : null;
    if (!ch || ch.length === 0 || buf.duration <= 0.12) {
      const full = { offset: 0, dur: buf.duration };
      this.trimCache.set(buf, full);
      return full;
    }
    const threshold = 0.0015;
    let first = 0;
    let last = ch.length - 1;
    while (first < ch.length && Math.abs(ch[first]) < threshold) first++;
    while (last > first && Math.abs(ch[last]) < threshold) last--;
    if (first >= last) {
      const full = { offset: 0, dur: buf.duration };
      this.trimCache.set(buf, full);
      return full;
    }
    const sr = buf.sampleRate;
    // Keep ~60 ms lead-in and ~90 ms tail so soft initial consonants (स/छ/फ) & ends NEVER clip
    const startSec = Math.max(0, first / sr - 0.06);
    const endSec = Math.min(buf.duration, last / sr + 0.09);
    const bounds = { offset: startSec, dur: Math.max(0.05, endSec - startSec) };
    this.trimCache.set(buf, bounds);
    return bounds;
  }

  private haltActiveSource(): void {
    this.clearVoiceTimers();
    this.channelLock.cancelAll();
    const fadeStop = (src: AudioBufferSourceNode, srcGain: GainNode | null) => {
      try {
        src.onended = null;
        if (srcGain && this.ctx && this.ctx.state === "running") {
          // Smooth 15 ms fade-out before stop() to kill click/cut artifacts!
          const t = this.ctx.currentTime;
          srcGain.gain.cancelScheduledValues(t);
          srcGain.gain.setValueAtTime(Math.max(0, srcGain.gain.value), t);
          srcGain.gain.linearRampToValueAtTime(0, t + 0.015);
          src.stop(t + 0.018);
          window.setTimeout(() => {
            try {
              src.disconnect();
              srcGain.disconnect();
            } catch {
              // Ignore already disconnected
            }
          }, 35);
        } else {
          src.stop();
          src.disconnect();
          srcGain?.disconnect();
        }
      } catch {
        // Ignore already stopped / not started
      }
    };
    if (this.activeSource) {
      const src = this.activeSource;
      const srcGain = this.activeSourceGain;
      this.activeSource = null;
      this.activeSourceGain = null;
      fadeStop(src, srcGain);
    }
    if (this.activeSeqItems.length > 0) {
      const items = this.activeSeqItems;
      this.activeSeqItems = [];
      for (const it of items) {
        fadeStop(it.src, it.gain);
      }
    }
    this.isPlayingVoice = false;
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
    this.cancelPendingPreloads();
    this.stopVoice();
    for (const key of Array.from(this.bufferCache.keys())) {
      if (!key.includes("count_") && !key.includes("pick_")) {
        this.bufferCache.delete(key);
      }
    }
    if (this.rhubarbCache.size > 24) {
      this.rhubarbCache.clear();
    }
  }

  async preloadClips(ids: string[]): Promise<void> {
    if (!getNetworkProfile().allowPrefetch) return;
    const epoch = this.preloadEpoch;
    await this.ensureActiveShard();
    if (epoch !== this.preloadEpoch) return;
    await Promise.all(
      ids.map((id) => {
        if (epoch !== this.preloadEpoch) return Promise.resolve(null);
        const entry = this.manifest[id];
        return entry ? this.fetchBuffer(entry.file, epoch) : Promise.resolve(null);
      })
    );
  }

  private waitCancelable(ms: number, token: number): Promise<void> {
    if (!this.channelLock.isActive(token) || this.voiceToken !== token) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        if (this.activeFallbackTimer === timer) this.activeFallbackTimer = null;
        resolve();
      };
      const timer = this.channelLock.schedule(
        () => {
          if (this.activeFallbackTimer === timer) this.activeFallbackTimer = null;
          if (this.activeResolve === finish) this.activeResolve = null;
          resolve();
        },
        ms,
        token
      );
      this.activeFallbackTimer = timer;
      this.activeResolve = finish;
    });
  }

  private async playBufferClip(
    id: string,
    mp3Url: string,
    rhubarbUrl: string | null,
    myToken: number,
    fallbackMs: number
  ): Promise<void> {
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    this.setStatus("loading", 0.2, null);

    // Only fetch lipsync JSON when the manifest/shard confirms it actually exists (zero 404 storms!)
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

    const resolvedUrl = this.resolveUrl(mp3Url);
    const cachedBuf = this.bufferCache.get(resolvedUrl);
    if (cachedBuf) {
      this.bufferCache.delete(resolvedUrl);
      this.bufferCache.set(resolvedUrl, cachedBuf);
    }
    const buf = cachedBuf ?? (await this.fetchBuffer(mp3Url));
    if (this.voiceToken !== myToken) return;
    if (!buf) {
      this.metrics.failedCount++;
      this.setStatus("error", 0, "सुनने के लिए टैप करें");
      await this.waitCancelable(Math.min(400, fallbackMs), myToken);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.voiceGain) {
      this.metrics.failedCount++;
      this.setStatus("error", 0, "सुनने के लिए टैप करें");
      return;
    }

    if (ctx.state !== "running") {
      await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 1200))]);
      if ((ctx.state as AudioContextState) !== "running") {
        await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 400))]);
      }
    }
    if (this.voiceToken !== myToken) return;
    if (ctx.state !== "running") {
      this.metrics.failedCount++;
      this.setStatus("error", 0, "सुनने के लिए टैप करें");
      return;
    }

    this.haltActiveSource();
    if (this.voiceToken !== myToken) return;

    this.voiceGain.gain.setValueAtTime(this.getTargetVoiceGain(), ctx.currentTime);
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    this.metrics.timeToFirstDataMs = Math.round(now - t0);
    this.metrics.timeToFirstAudioMs = Math.round(now - t0);
    this.metrics.startupLatencyMs = Math.round(now - t0);

    await new Promise<void>((resolve) => {
      const { offset, dur } = this.getTrimmedBounds(buf);
      const startAt = ctx.currentTime + 0.005;
      const fadeIn = Math.min(0.008, dur * 0.25);
      const fadeOut = Math.min(0.012, dur * 0.35);
      const src = ctx.createBufferSource();
      const srcGain = ctx.createGain();
      srcGain.gain.setValueAtTime(0, startAt);
      srcGain.gain.linearRampToValueAtTime(1.0, startAt + fadeIn);
      srcGain.gain.setValueAtTime(1.0, Math.max(startAt + fadeIn, startAt + dur - fadeOut));
      srcGain.gain.linearRampToValueAtTime(0, startAt + dur);
      src.buffer = buf;
      src.connect(srcGain);
      srcGain.connect(this.voiceGain!);

      this.activeSource = src;
      this.activeSourceGain = srcGain;
      this.activeClipId = id;
      this.activeStartTime = startAt - offset;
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
            srcGain.disconnect();
          } catch {
            // Safe disconnect
          }
          this.activeSource = null;
          this.activeSourceGain = null;
          this.activeRhubarbCues = null;
          this.isPlayingVoice = false;
          this.activeClipId = null;
          this.smoothedAmp = 0;
          if (this.status !== "error") {
            this.setStatus("idle", 0, null);
          }
        }
        if (this.activeResolve === settle) this.activeResolve = null;
        resolve();
      };

      this.activeResolve = settle;
      src.onended = settle;
      this.activeSafetyTimer = setTimeout(
        settle,
        Math.max(800, Math.round(buf.duration * 1000) + 700)
      );
      try {
        src.start(startAt, offset, dur);
      } catch {
        this.metrics.failedCount++;
        this.setStatus("error", 0, "सुनने के लिए टैप करें");
        settle();
      }
    });
  }

  async playClip(id: string): Promise<void> {
    const myToken = this.channelLock.begin();
    this.voiceToken = myToken;
    this.haltActiveSource();

    if (!this.manifest[id]) {
      await this.ensureActiveShard();
      if (!this.channelLock.isActive(myToken) || this.voiceToken !== myToken) return;
    }

    const entry = this.manifest[id];
    const fallbackMs = Math.max(400, Math.round((entry?.duration ?? 1.2) * 1000));

    if (!entry) {
      console.warn(`[AudioEngine] Missing manifest entry for clip: ${id}`);
      await this.waitCancelable(200, myToken);
      return;
    }

    // Only use rhubarb URL when explicitly declared in shard/manifest (eliminates 404 storms!)
    const rhubarbUrl = entry.rhubarb ?? null;
    await this.playBufferClip(id, entry.file, rhubarbUrl, myToken, fallbackMs);
  }

  /**
   * Sample-accurate stitched playback on AudioContext.currentTime.
   * Emits "playing" ONCE at sequence start and "idle" ONLY after the last clip ends,
   * eliminating mid-sentence mouth snaps, body twitches, and JS setTimeout jitter.
   */
  async playSequence(
    steps: Array<{
      id: string | null;
      gapAfterSec?: number;
      fallbackSec?: number;
      volume?: number;
      onAnticipate?: () => void;
      onStart?: () => void;
    }>,
    opts?: { initialLeadSec?: number; anticipateLeadSec?: number }
  ): Promise<boolean> {
    if (steps.length === 0) return true;
    const myToken = this.channelLock.begin();
    this.voiceToken = myToken;
    this.haltActiveSource();

    if (steps.some((s) => s.id && !this.manifest[s.id])) {
      await this.ensureActiveShard();
      if (!this.channelLock.isActive(myToken) || this.voiceToken !== myToken) return false;
    }

    // Load all audio buffers + cached rhubarb cues upfront BEFORE scheduling
    const loaded = await Promise.all(
      steps.map(async (step) => {
        if (!step.id) return { step, buf: null as AudioBuffer | null, rhubarb: null as RhubarbMouthCue[] | null };
        const entry = this.manifest[step.id];
        if (!entry) return { step, buf: null as AudioBuffer | null, rhubarb: null as RhubarbMouthCue[] | null };
        const [buf, rhubarb] = await Promise.all([
          this.fetchBuffer(entry.file),
          entry.rhubarb ? this.fetchRhubarb(entry.rhubarb) : Promise.resolve(null),
        ]);
        return { step, buf, rhubarb };
      })
    );
    if (!this.channelLock.isActive(myToken) || this.voiceToken !== myToken) return false;

    const ctx = this.ensureContext();
    if (!ctx || !this.voiceGain) return false;
    if (ctx.state !== "running") {
      await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 1200))]);
      if ((ctx.state as AudioContextState) !== "running") {
        await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 400))]);
      }
    }
    if (!this.channelLock.isActive(myToken) || this.voiceToken !== myToken) return false;
    if (ctx.state !== "running") {
      this.metrics.failedCount++;
      this.setStatus("error", 0, "सुनने के लिए टैप करें");
      return false;
    }

    this.voiceGain.gain.setValueAtTime(this.getTargetVoiceGain(), ctx.currentTime);
    const initialLead = opts?.initialLeadSec ?? 0.04;
    const anticipateLead = opts?.anticipateLeadSec ?? 0.25;
    let at = ctx.currentTime + initialLead;
    const nowCtx = ctx.currentTime;
    const seqItems: typeof this.activeSeqItems = [];
    let lastSource: AudioBufferSourceNode | null = null;

    for (const item of loaded) {
      const { step, buf, rhubarb } = item;
      const anticipateDelayMs = Math.max(0, Math.round((at - anticipateLead - nowCtx) * 1000));
      const startDelayMs = Math.max(0, Math.round((at - nowCtx) * 1000));
      if (step.onAnticipate) {
        const cb = step.onAnticipate;
        this.channelLock.schedule(() => {
          if (this.voiceToken === myToken) cb();
        }, anticipateDelayMs, myToken);
      }
      if (step.onStart) {
        const cb = step.onStart;
        this.channelLock.schedule(() => {
          if (this.voiceToken === myToken) cb();
        }, startDelayMs, myToken);
      }

      if (buf && step.id) {
        const { offset, dur } = this.getTrimmedBounds(buf);
        const vol = step.volume ?? 1.0;
        const fadeIn = Math.min(0.008, dur * 0.25);
        const fadeOut = Math.min(0.012, dur * 0.35);
        const src = ctx.createBufferSource();
        const srcGain = ctx.createGain();
        srcGain.gain.setValueAtTime(0, at);
        srcGain.gain.linearRampToValueAtTime(vol, at + fadeIn);
        srcGain.gain.setValueAtTime(vol, Math.max(at + fadeIn, at + dur - fadeOut));
        srcGain.gain.linearRampToValueAtTime(0, at + dur);
        src.buffer = buf;
        src.connect(srcGain);
        srcGain.connect(this.voiceGain!);
        seqItems.push({ id: step.id, src, gain: srcGain, at, offset, dur, rhubarbCues: rhubarb });
        lastSource = src;
        at += dur + (step.gapAfterSec ?? 0.3);
      } else {
        at += (step.fallbackSec ?? 0.45) + (step.gapAfterSec ?? 0.16);
      }
    }

    const totalMs = Math.max(120, Math.round((at - nowCtx) * 1000));
    this.activeSeqItems = seqItems;
    this.activeClipId = seqItems[0]?.id ?? null;
    this.isPlayingVoice = true;
    this.setStatus("playing", 1, null);

    return await new Promise<boolean>((resolve) => {
      let settled = false;
      const settle = (completed: boolean) => {
        if (settled) return;
        settled = true;
        this.clearVoiceTimers();
        if (this.activeSeqItems === seqItems) {
          for (const it of seqItems) {
            try {
              it.src.onended = null;
              it.src.disconnect();
              it.gain.disconnect();
            } catch {
              // Safe disconnect
            }
          }
          this.activeSeqItems = [];
          this.activeRhubarbCues = null;
          this.isPlayingVoice = false;
          this.activeClipId = null;
          this.smoothedAmp = 0;
          if (this.status !== "error") {
            this.setStatus("idle", 0, null);
          }
        }
        if (this.activeResolve === onCancel) this.activeResolve = null;
        resolve(completed);
      };
      const onCancel = () => settle(false);
      this.activeResolve = onCancel;

      if (lastSource) {
        lastSource.onended = () => {
          if (this.voiceToken === myToken) settle(true);
        };
      }
      this.activeSafetyTimer = setTimeout(() => {
        if (this.voiceToken === myToken) settle(true);
      }, totalMs + 700);

      try {
        for (const it of seqItems) {
          it.src.start(it.at, it.offset, it.dur);
        }
      } catch {
        this.metrics.failedCount++;
        this.setStatus("error", 0, "सुनने के लिए टैप करें");
        settle(false);
      }
    });
  }

  /**
   * Direct zero-manifest playback for known static clips (e.g. StartScreen teacher pick_* voices).
   * Eliminates the 1.42 MB manifest.json wait when a user taps before shards load.
   */
  async playDirectUrl(id: string, mp3Url: string, fallbackMs = 4500): Promise<void> {
    const myToken = this.channelLock.begin();
    this.voiceToken = myToken;
    this.haltActiveSource();
    await this.playBufferClip(id, mp3Url, null, myToken, fallbackMs);
  }

  private async fetchRhubarb(url: string): Promise<RhubarbMouthCue[] | null> {
    if (this.rhubarbCache.has(url)) return this.rhubarbCache.get(url) ?? null;
    try {
      const res = await fetch(withVersion(withAudioBase(url), LabAudioEngine.ASSET_VERSION), {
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
    if (!this.isPlayingVoice || !this.ctx) return null;
    if (this.activeSeqItems.length > 0) {
      const now = this.ctx.currentTime;
      for (const it of this.activeSeqItems) {
        if (now >= it.at && now <= it.at + it.dur) {
          if (!it.rhubarbCues) return null;
          const elapsed = now - it.at + it.offset;
          for (const cue of it.rhubarbCues) {
            if (elapsed >= cue.start && elapsed <= cue.end) return cue.value;
          }
          return "X";
        }
      }
      return "X";
    }
    if (!this.activeRhubarbCues) return null;
    const elapsed = this.getPlaybackTime();
    for (const cue of this.activeRhubarbCues) {
      if (elapsed >= cue.start && elapsed <= cue.end) return cue.value;
    }
    return "X";
  }

  playSpamBeep(): void {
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
      this.voiceGain.gain.setTargetAtTime(this.getTargetVoiceGain(), this.ctx.currentTime, 0.02);
    }
  }

  setBgmMuted(_muted: boolean): void {
    // Background music permanently disabled
  }

  getIsSpeaking(): boolean {
    return this.isPlayingVoice && !this.voiceMuted;
  }

  getPlaybackTime(): number {
    if (!this.isPlayingVoice || !this.ctx) return 0;
    return Math.max(0, this.ctx.currentTime - this.activeStartTime);
  }

  getLipSyncFrame(): LipSyncFrame {
    const currentTime = this.getPlaybackTime();

    if (!this.isPlayingVoice || !this.analyser || !this.timeData || !this.freqData) {
      this.smoothedAmp = 0;
      return { cue: "X", viseme: "closed", weight: 0, isSpeaking: false, currentTime: 0, source: "idle" };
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
      return { cue: "X", viseme: "closed", weight: 0, isSpeaking: false, currentTime, source: "analyser" };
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
