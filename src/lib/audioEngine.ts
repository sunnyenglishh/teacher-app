export interface AudioManifestEntry {
  file: string;
  text: string;
  duration: number;
  mood?: string;
  rhubarb?: string;
}

export interface RhubarbMouthCue {
  start: number;
  end: number;
  value: "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "X";
}

export type AudioManifest = Record<string, AudioManifestEntry>;

class LabAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private voiceGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private dataArray: Uint8Array<ArrayBuffer> | null = null;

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
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.18;
      this.dataArray = new Uint8Array(
        new ArrayBuffer(this.analyser.frequencyBinCount)
      );

      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = this.voiceMuted ? 0 : 1.0;

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmMuted ? 0 : 0.16;

      this.voiceGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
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
    if (this.activeResolve) {
      const r = this.activeResolve;
      this.activeResolve = null;
      r();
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

    const buf = await this.fetchBuffer(entry.file);
    if (!buf) {
      await new Promise((r) => setTimeout(r, fallbackMs));
      return;
    }

    // Optional Rhubarb Lip Sync JSON (only fetched if entry.rhubarb is specified in manifest)
    this.activeRhubarbCues = entry.rhubarb
      ? await this.fetchRhubarb(entry.rhubarb)
      : null;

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
        muted ? 0 : 1.0,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  setBgmMuted(muted: boolean): void {
    this.bgmMuted = muted;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(
        muted ? 0 : 0.16,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  getIsSpeaking(): boolean {
    return this.isPlayingVoice && !this.voiceMuted;
  }

  /**
   * Returns snappy normalized 0..1 audio amplitude from AnalyserNode for real-time lip-sync.
   */
  getMouthAmplitude(): number {
    if (!this.isPlayingVoice || !this.analyser || !this.dataArray) return 0;
    this.analyser.getByteTimeDomainData(this.dataArray);
    let sumSq = 0;
    for (let i = 0; i < this.dataArray.length; i++) {
      const norm = (this.dataArray[i] - 128) / 128;
      sumSq += norm * norm;
    }
    const rms = Math.sqrt(sumSq / this.dataArray.length);
    const gated = Math.max(0, rms - 0.012);
    return Math.min(1, gated * 9.5);
  }
}

export const audioEngine = new LabAudioEngine();
