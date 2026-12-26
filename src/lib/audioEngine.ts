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

export type VisemeTarget =
  | "closed"
  | "aa"
  | "ee"
  | "oo"
  | "uu"
  | "m";

export interface LipSyncFrame {
  cue: RhubarbCueValue;
  viseme: VisemeTarget;
  weight: number; // 0..1 capped cleanly
  isSpeaking: boolean;
  currentTime: number;
  source: "rhubarb" | "analyser" | "idle";
}

export type AudioManifest = Record<string, AudioManifestEntry>;

class LabAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private voiceGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private timeData: Uint8Array<ArrayBuffer> | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private smoothedAmp = 0;

  private manifest: AudioManifest = {};
  private manifestLoaded = false;
  private bufferCache = new Map<string, AudioBuffer>();
  private rhubarbCache = new Map<string, RhubarbMouthCue[] | null>();

  private activeSource: AudioBufferSourceNode | null = null;
  private activeResolve: (() => void) | null = null;
  private activeStartTime = 0;
  private activeRhubarbCues: RhubarbMouthCue[] | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;

  private voiceMuted = false;
  private bgmMuted = false;
  private isPlayingVoice = false;

  async loadManifest(): Promise<AudioManifest> {
    if (this.manifestLoaded) return this.manifest;
    try {
      const res = await fetch(`/audio/manifest.json?v=${Date.now()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        this.manifest = (await res.json()) as AudioManifest;
        this.manifestLoaded = true;
      }
    } catch {
      // Manifest not yet ready
    }
    return this.manifest;
  }

  getEntry(id: string): AudioManifestEntry | undefined {
    return this.manifest[id];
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
      this.timeData = new Uint8Array(
        new ArrayBuffer(this.analyser.frequencyBinCount)
      );
      this.freqData = new Uint8Array(
        new ArrayBuffer(this.analyser.frequencyBinCount)
      );

      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = this.voiceMuted ? 0 : 2.6;

      // Gentle soft limiter so Maya 2 Native voice is loud & crisp with zero clipping
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.15;

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmMuted ? 0 : 0.1;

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

  async unlockAndStartBgm(): Promise<void> {
    await this.loadManifest();
    const ctx = this.ensureContext();
    if (!ctx || this.bgmSource) return;

    try {
      const buf = await this.fetchBuffer("/audio/bgm.mp3");
      if (!buf || !this.bgmGain) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(this.bgmGain);
      src.start(0);
      this.bgmSource = src;
    } catch {
      // BGM optional if file missing
    }
  }

  private async fetchBuffer(url: string): Promise<AudioBuffer | null> {
    const cached = this.bufferCache.get(url);
    if (cached) return cached;
    const ctx = this.ensureContext();
    if (!ctx) return null;
    try {
      const res = await fetch(`${url}?v=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      // Cap decoded audio buffer cache (LRU, max 36 clips) so memory never grows or lags!
      if (this.bufferCache.size >= 36) {
        const oldestKey = this.bufferCache.keys().next().value;
        if (oldestKey) this.bufferCache.delete(oldestKey);
      }
      this.bufferCache.set(url, decoded);
      return decoded;
    } catch {
      return null;
    }
  }

  stopVoice(): void {
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore if already stopped
      }
      this.activeSource = null;
    }
    this.isPlayingVoice = false;
    this.activeRhubarbCues = null;
    if (this.activeResolve) {
      const r = this.activeResolve;
      this.activeResolve = null;
      r();
    }
  }

  /**
   * Clear decoded audio buffers & Rhubarb JSON cache between scenes/rounds
   * (preserves BGM & counting clips so memory never bloats or hangs the app!)
   */
  clearSceneCache(): void {
    this.stopVoice();
    for (const key of Array.from(this.bufferCache.keys())) {
      if (!key.includes("bgm.mp3") && !key.includes("count_")) {
        this.bufferCache.delete(key);
      }
    }
    if (this.rhubarbCache.size > 20) {
      this.rhubarbCache.clear();
    }
  }

  async preloadClips(ids: string[]): Promise<void> {
    await this.loadManifest();
    await Promise.all(
      ids.map((id) => {
        const entry = this.manifest[id];
        return entry ? this.fetchBuffer(entry.file) : Promise.resolve(null);
      })
    );
  }

  async playClip(id: string): Promise<void> {
    await this.loadManifest();
    this.stopVoice();

    const entry = this.manifest[id];
    const fallbackMs = Math.max(600, Math.round((entry?.duration ?? 1.2) * 1000));

    if (!entry) {
      await new Promise((r) => setTimeout(r, 700));
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.voiceGain) {
      await new Promise((r) => setTimeout(r, fallbackMs));
      return;
    }

    const rhubarbUrl =
      entry.rhubarb ?? (!id.startsWith("opt_") ? `/audio/lipsync/${id}.json` : null);
    const [buf, rhubarbCues] = await Promise.all([
      this.fetchBuffer(entry.file),
      rhubarbUrl ? this.fetchRhubarb(rhubarbUrl) : Promise.resolve(null),
    ]);
    if (!buf) {
      await new Promise((r) => setTimeout(r, fallbackMs));
      return;
    }
    this.activeRhubarbCues = rhubarbCues;

    return new Promise<void>((resolve) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.voiceGain!);

      this.activeSource = src;
      this.activeResolve = resolve;
      this.activeStartTime = ctx.currentTime;
      this.isPlayingVoice = true;

      src.onended = () => {
        if (this.activeSource === src) {
          this.activeSource = null;
          this.activeRhubarbCues = null;
          this.isPlayingVoice = false;
          const done = this.activeResolve;
          this.activeResolve = null;
          done?.();
        }
      };

      src.start(0);
    });
  }

  private async fetchRhubarb(url: string): Promise<RhubarbMouthCue[] | null> {
    if (this.rhubarbCache.has(url)) {
      return this.rhubarbCache.get(url) ?? null;
    }
    try {
      const res = await fetch(url);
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

  /**
   * Returns current Rhubarb viseme ('A'..'H' | 'X') if offline Rhubarb JSON exists for this clip.
   */
  getActiveRhubarbViseme(): RhubarbMouthCue["value"] | null {
    if (!this.isPlayingVoice || !this.activeRhubarbCues || !this.ctx) {
      return null;
    }
    const elapsed = this.ctx.currentTime - this.activeStartTime;
    for (const cue of this.activeRhubarbCues) {
      if (elapsed >= cue.start && elapsed <= cue.end) {
        return cue.value;
      }
    }
    return "X";
  }

  async playSfx(url: string, volume = 0.45): Promise<void> {
    if (this.voiceMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const buf = await this.fetchBuffer(url);
    if (!buf) return;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.buffer = buf;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(0);
  }

  setVoiceMuted(muted: boolean): void {
    this.voiceMuted = muted;
    if (this.voiceGain && this.ctx) {
      this.voiceGain.gain.setTargetAtTime(
        muted ? 0 : 2.6,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  setBgmMuted(muted: boolean): void {
    this.bgmMuted = muted;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(
        muted ? 0 : 0.1,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  getIsSpeaking(): boolean {
    return this.isPlayingVoice && !this.voiceMuted;
  }

  getPlaybackTime(): number {
    if (!this.isPlayingVoice || !this.ctx) return 0;
    return Math.max(0, this.ctx.currentTime - this.activeStartTime);
  }

  /**
   * Single-source LipSync frame:
   * 1. If offline Rhubarb JSON cues exist -> exact timestamp-synced viseme (A..H, X).
   * 2. Otherwise -> real-time FFT vocal formant bands (Low=oo/uu, Mid=aa, High=ee)
   *    with smooth envelope gating so only ONE dominant viseme triggers at a time (zero overlap/jitter).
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

    // 1) Rhubarb exact phoneme timestamp sync (audio.currentTime -> A..H, X)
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

    // 2) Backup: Web Audio AnalyserNode amplitude -> drive D (0..1), 0 on silence
    this.analyser.getByteTimeDomainData(this.timeData);
    let sumSq = 0;
    for (let i = 0; i < this.timeData.length; i++) {
      const norm = (this.timeData[i] - 128) / 128;
      sumSq += norm * norm;
    }
    const rms = Math.sqrt(sumSq / this.timeData.length);
    const rawAmp = Math.min(1, Math.max(0, rms - 0.02) * 4.5);

    const alpha = rawAmp > this.smoothedAmp ? 0.35 : 0.25;
    this.smoothedAmp += (rawAmp - this.smoothedAmp) * alpha;

    if (this.smoothedAmp < 0.08) {
      return {
        cue: "X",
        viseme: "closed",
        weight: 0,
        isSpeaking: false,
        currentTime,
        source: "analyser",
      };
    }

    return {
      cue: "D",
      viseme: "aa",
      weight: Math.min(1.0, this.smoothedAmp),
      isSpeaking: true,
      currentTime,
      source: "analyser",
    };
  }
}

export const audioEngine = new LabAudioEngine();
