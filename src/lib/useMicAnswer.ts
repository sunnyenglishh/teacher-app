"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { audioEngine } from "@/lib/audioEngine";
import { getBackendBaseUrl } from "@/lib/backendClient";
import { buildVoiceOptions, matchAnswer, type Match } from "@/lib/voiceTurn";

const CONSENT_KEY = "teacher-app-mic-parent-consent-v1";
const MIC_ENABLED_KEY = "teacher-app-mic-enabled-v1";

export type MicState =
  | "idle"
  | "listening"
  | "checking"
  | "confirm"
  | "unsupported"
  | "denied"
  | "noMatch";

export type MicConnStatus = "unknown" | "connected" | "disconnected" | "denied" | "offline";

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function getBrowserSpeechRecognition(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Optional Kids' Voice Answer Hook (DPDP Act safe):
 *  - Mic is OFF by default and requires explicit parent opt-in before first listen.
 *  - Tap buttons ALWAYS win: calling cancelMic() aborts any active recording/request immediately.
 *  - Zero child audio is ever stored on disk or DB.
 *  - Uses backend /api/stt (Sarvam Saaras v4) when configured; falls back cleanly to browser Web Speech API.
 */
export function useMicAnswer() {
  const [hasParentConsent, setHasParentConsent] = useState(false);
  const [micEnabled, setMicEnabledState] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [micState, setMicState] = useState<MicState>("idle");
  const [micConn, setMicConn] = useState<MicConnStatus>("unknown");
  const [micNotice, setMicNotice] = useState<string>("");
  const [micLevel, setMicLevel] = useState<number>(0);
  const [lastHeard, setLastHeard] = useState<string>("");
  const [pendingConfirm, setPendingConfirm] = useState<{ optionId: string; heard: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const meterCleanupRef = useRef<(() => void) | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((msg: string, ms: number) => {
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    setMicNotice(msg);
    if (msg && ms > 0) {
      noticeTimerRef.current = window.setTimeout(() => setMicNotice(""), ms);
    }
  }, []);

  useEffect(() => () => {
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
  }, []);

  const stopMeter = useCallback(() => {
    meterCleanupRef.current?.();
    meterCleanupRef.current = null;
    setMicLevel(0);
  }, []);

  const startMeterFromStream = useCallback((stream: MediaStream) => {
    stopMeter();
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      let raf = 0;
      let alive = true;
      const tick = () => {
        if (!alive) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        // Boost gentle child voice into a crisp 0..1 range
        const level = Math.min(1, rms * 5.2);
        setMicLevel(level);
        raf = window.requestAnimationFrame(tick);
      };
      raf = window.requestAnimationFrame(tick);
      meterCleanupRef.current = () => {
        alive = false;
        window.cancelAnimationFrame(raf);
        try { src.disconnect(); } catch {}
        try { void ctx.close(); } catch {}
      };
    } catch {
      // ignore analyser errors
    }
  }, [stopMeter]);

  useEffect(() => {
    try {
      const consent = window.localStorage.getItem(CONSENT_KEY) === "1";
      const enabled = window.localStorage.getItem(MIC_ENABLED_KEY) === "1";
      setHasParentConsent(consent);
      // Mic stays OFF by default unless BOTH consent AND explicit toggle are enabled
      setMicEnabledState(consent && enabled);
    } catch {
      // ignore storage errors
    }
    // Check live mic permission + online status without triggering a popup on load
    const checkStatus = async () => {
      if (typeof navigator === "undefined") return;
      if (!navigator.onLine) {
        setMicConn("offline");
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setMicConn("disconnected");
        return;
      }
      try {
        const perm = await navigator.permissions?.query?.({ name: "microphone" as PermissionName });
        if (perm) {
          const mapState = (s: PermissionState): MicConnStatus =>
            s === "granted" ? "connected" : s === "denied" ? "denied" : "unknown";
          setMicConn(mapState(perm.state));
          perm.onchange = () => setMicConn(mapState(perm.state));
          return;
        }
      } catch {
        // Safari/iOS doesn't support permissions.query("microphone") — keep unknown (idle), never false-denied!
      }
      setMicConn("unknown");
    };
    void checkStatus();
    const onOnline = () => void checkStatus();
    const onOffline = () => setMicConn("offline");
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  /**
   * Clicking the cartoon VU meter actively requests/verifies mic permission on Android/iOS/Desktop
   * and shows a clear actionable notice if blocked or offline.
   */
  const connectMic = useCallback(async (lang: "hi" | "en") => {
    showNotice("", 0);
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setMicConn("offline");
      showNotice(
        lang === "hi"
          ? "इंटरनेट बंद है — ऑनलाइन होकर दोबारा टैप करें या बटन दबाएँ।"
          : "You are offline — connect to the internet or use tap buttons.",
        3200
      );
      return false;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicConn("disconnected");
      showNotice(
        lang === "hi"
          ? "इस ब्राउज़र में माइक उपलब्ध नहीं है — कृपया Chrome/Safari इस्तेमाल करें।"
          : "Microphone unavailable in this browser — use Chrome or Safari.",
        3200
      );
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicConn("connected");
      setMicState("idle");
      showNotice(lang === "hi" ? "माइक जुड़ गया! अब 'बोलो' दबाकर जवाब दें।" : "Mic connected! Tap Speak to answer.", 2400);
      return true;
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      const isDenied = name === "NotAllowedError" || name === "PermissionDeniedError";
      setMicConn(isDenied ? "denied" : "disconnected");
      setMicState(isDenied ? "denied" : "idle");
      showNotice(
        isDenied
          ? lang === "hi"
            ? "माइक की अनुमति बंद है — ब्राउज़र/फोन सेटिंग में Microphone Allow करें।"
            : "Mic permission is blocked — allow Microphone in browser/device settings."
          : lang === "hi"
            ? "कोई माइक डिवाइस नहीं मिला — माइक चेक करके दोबारा टैप करें।"
            : "No microphone detected — check your mic and tap again.",
        3800
      );
      return false;
    }
  }, [showNotice]);

  const setMicEnabled = useCallback((next: boolean) => {
    if (!next) {
      try {
        window.localStorage.setItem(MIC_ENABLED_KEY, "0");
      } catch {}
      setMicEnabledState(false);
      return;
    }
    if (!hasParentConsent) {
      setConsentOpen(true);
      return;
    }
    try {
      window.localStorage.setItem(MIC_ENABLED_KEY, "1");
    } catch {}
    setMicEnabledState(true);
  }, [hasParentConsent]);

  const grantParentConsent = useCallback(() => {
    try {
      window.localStorage.setItem(CONSENT_KEY, "1");
      window.localStorage.setItem(MIC_ENABLED_KEY, "1");
    } catch {
      // ignore
    }
    setHasParentConsent(true);
    setMicEnabledState(true);
    setConsentOpen(false);
  }, []);

  const cancelMic = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    try {
      recRef.current?.abort();
    } catch {
      // ignore
    }
    recRef.current = null;
    stopMeter();
    setPendingConfirm(null);
    setMicState("idle");
  }, [stopMeter]);

  const listenOnce = useCallback(
    async (params: {
      options: string[];
      optionsEn?: string[];
      correctAnswer: string;
      lang: "hi" | "en";
      onPick: (optionId: string) => void;
    }) => {
      if (!hasParentConsent) {
        setConsentOpen(true);
        return;
      }

      cancelMic();
      // Always stop teacher narration before opening the mic so child speech isn't polluted
      audioEngine.stopVoice();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setLastHeard("");
      setPendingConfirm(null);
      setMicState("listening");

      const voiceOptions = buildVoiceOptions(params.options, params.optionsEn);

      const handleTranscript = (text: string) => {
        if (ctrl.signal.aborted) return;
        const clean = text.trim();
        setLastHeard(clean);
        const match: Match = matchAnswer(clean, voiceOptions);
        if (!match) {
          setMicState("noMatch");
          window.setTimeout(() => {
            if (!ctrl.signal.aborted) setMicState("idle");
          }, 1600);
          return;
        }
        // Direct lock: immediately submit the matched option without confirmation popup!
        setMicState("idle");
        params.onPick(match.id);
      };

      // Switch iOS audio session hint when available
      try {
        const nav = navigator as unknown as { audioSession?: { type: string } };
        if (nav.audioSession) nav.audioSession.type = "play-and-record";
      } catch {
        // unsupported browser
      }

      try {
        // 1) Only probe backend Sarvam proxy when NEXT_PUBLIC_BACKEND_URL is configured (or localhost dev)!
        const backendBase = getBackendBaseUrl();
        let useBackendStt = false;
        if (backendBase) {
          try {
            const st = await fetch(`${backendBase}/api/stt/status`, {
              signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(1200)]),
            });
            if (st.ok) {
              const j = (await st.json()) as { configured?: boolean };
              useBackendStt = Boolean(j.configured);
            }
          } catch {
            useBackendStt = false;
          }
        }

        if (ctrl.signal.aborted) return;

        if (backendBase && useBackendStt && typeof MediaRecorder !== "undefined" && navigator.mediaDevices?.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          });
          setMicConn("connected");
          startMeterFromStream(stream);
          const recorder = new MediaRecorder(stream);
          const chunks: Blob[] = [];
          const blob = await new Promise<Blob | null>((resolve) => {
            const stopAll = () => {
              stopMeter();
              stream.getTracks().forEach((t) => t.stop());
            };
            ctrl.signal.addEventListener("abort", () => {
              try { recorder.stop(); } catch {}
              stopAll();
              resolve(null);
            }, { once: true });
            recorder.ondataavailable = (e) => {
              if (e.data.size > 0) chunks.push(e.data);
            };
            recorder.onstop = () => {
              stopAll();
              resolve(chunks.length ? new Blob(chunks, { type: recorder.mimeType || "audio/webm" }) : null);
            };
            recorder.start();
            window.setTimeout(() => {
              if (recorder.state === "recording") recorder.stop();
            }, 3800);
          });
          if (ctrl.signal.aborted || !blob) return;
          setMicState("checking");
          const resp = await fetch(`${backendBase}/api/stt`, {
            method: "POST",
            headers: {
              "Content-Type": blob.type || "audio/webm",
              "X-Lang": params.lang === "en" ? "en-IN" : "hi-IN",
            },
            body: blob,
            signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(4500)]),
          });
          const data = (await resp.json()) as { ok?: boolean; transcript?: string };
          handleTranscript(data.ok && data.transcript ? data.transcript : "");
          return;
        }

        // 2) Instant zero-config browser fallback (Web Speech API)
        const SR = getBrowserSpeechRecognition();
        if (!SR) {
          setMicState("unsupported");
          window.setTimeout(() => {
            if (!ctrl.signal.aborted) setMicState("idle");
          }, 2200);
          return;
        }

        // Never start SpeechRecognition and getUserMedia concurrently — obtain stream FIRST (sequential)!
        let meterStream: MediaStream | null = null;
        if (navigator.mediaDevices?.getUserMedia) {
          try {
            meterStream = await navigator.mediaDevices.getUserMedia({
              audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            });
            if (ctrl.signal.aborted) {
              meterStream.getTracks().forEach((t) => t.stop());
              return;
            }
            setMicConn("connected");
            startMeterFromStream(meterStream);
          } catch (err) {
            const name = err instanceof Error ? err.name : "";
            const isDenied = name === "NotAllowedError" || name === "PermissionDeniedError";
            if (isDenied) {
              setMicConn("denied");
              throw new Error("denied");
            }
          }
        }
        const releaseMeterStream = () => {
          stopMeter();
          meterStream?.getTracks().forEach((t) => t.stop());
          meterStream = null;
        };

        const rec = new SR();
        recRef.current = rec;
        rec.lang = params.lang === "en" ? "en-IN" : "hi-IN";
        rec.interimResults = true;
        rec.maxAlternatives = 3;

        const transcript = await new Promise<string>((resolve, reject) => {
          let settled = false;
          let latestText = "";
          const timer = window.setTimeout(() => {
            if (!settled) {
              settled = true;
              try { rec.stop(); } catch {}
              releaseMeterStream();
              resolve(latestText);
            }
          }, 5500);
          ctrl.signal.addEventListener("abort", () => {
            window.clearTimeout(timer);
            try { rec.abort(); } catch {}
            releaseMeterStream();
            if (!settled) { settled = true; reject(new Error("aborted")); }
          }, { once: true });
          rec.onresult = (ev) => {
            if (settled) return;
            const res = ev.results?.[0] as (ArrayLike<{ transcript: string }> & { isFinal?: boolean }) | undefined;
            const best = res?.[0]?.transcript ?? "";
            if (best) {
              latestText = best;
              setLastHeard(best.trim());
            }
            if (res?.isFinal) {
              settled = true;
              window.clearTimeout(timer);
              releaseMeterStream();
              resolve(best);
            }
          };
          rec.onerror = (ev) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            releaseMeterStream();
            if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
              reject(new Error("denied"));
            } else {
              resolve(latestText);
            }
          };
          rec.onend = () => {
            if (!settled) {
              settled = true;
              window.clearTimeout(timer);
              releaseMeterStream();
              resolve(latestText);
            }
          };
          rec.start();
        });

        recRef.current = null;
        if (ctrl.signal.aborted) return;
        setMicState("checking");
        handleTranscript(transcript);
      } catch (err) {
        if (ctrl.signal.aborted) return;
        const msg = err instanceof Error ? err.message : "";
        setMicState(msg === "denied" ? "denied" : "noMatch");
        window.setTimeout(() => {
          if (!ctrl.signal.aborted) setMicState("idle");
        }, 2200);
      } finally {
        try {
          const nav = navigator as unknown as { audioSession?: { type: string } };
          if (nav.audioSession) nav.audioSession.type = "playback";
        } catch {
          // ignore
        }
      }
    },
    [hasParentConsent, cancelMic]
  );

  return {
    hasParentConsent,
    micEnabled,
    setMicEnabled,
    consentOpen,
    setConsentOpen,
    grantParentConsent,
    micState,
    micConn,
    micNotice,
    connectMic,
    micLevel,
    lastHeard,
    pendingConfirm,
    setPendingConfirm,
    listenOnce,
    cancelMic,
  };
}
