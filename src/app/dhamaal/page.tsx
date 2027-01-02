"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { ArrowLeft, Mic, RotateCcw, Sparkles, Volume2, VolumeX } from "lucide-react";
import { TeacherAvatar } from "@/components/StartScreen";
import { audioEngine } from "@/lib/audioEngine";
import { speechInput, type SpeechLang } from "@/lib/speechInput";
import { useGameStore, type CharacterId } from "@/store/gameStore";

type AppLang = "hi" | "en";
type CountMode = "forward" | "reverse";
type TurnPhase =
  | "ready"
  | "speaking"
  | "listening"
  | "celebrating"
  | "encourage"
  | "mode_switch"
  | "completed";

const FORWARD_SEQUENCE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const REVERSE_SEQUENCE = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1] as const;

const NUMBER_WORDS: Record<number, { hi: string; en: string; dev: string }> = {
  1: { hi: "एक", en: "One", dev: "१" },
  2: { hi: "दो", en: "Two", dev: "२" },
  3: { hi: "तीन", en: "Three", dev: "३" },
  4: { hi: "चार", en: "Four", dev: "४" },
  5: { hi: "पाँच", en: "Five", dev: "५" },
  6: { hi: "छह", en: "Six", dev: "६" },
  7: { hi: "सात", en: "Seven", dev: "७" },
  8: { hi: "आठ", en: "Eight", dev: "८" },
  9: { hi: "नौ", en: "Nine", dev: "९" },
  10: { hi: "दस", en: "Ten", dev: "१०" },
};

const TEACHER_NAMES: Record<CharacterId, { hi: string; en: string }> = {
  scientist: { hi: "वैज्ञानिक अंकल", en: "Scientist Uncle" },
  aryabhata: { hi: "आर्यभट्ट जी", en: "Aryabhata Ji" },
  danda_sir: { hi: "जादू सर", en: "Jadu Sir" },
  meethi_madam: { hi: "मीठी मैडम", en: "Sweet Madam" },
  gappu_robot: { hi: "गप्पू रोबोट", en: "Gappu Robot" },
  guddi: { hi: "गुड्डी हाथी", en: "Guddi" },
  sheru: { hi: "शेरू सर", en: "Sheru Sir" },
};

const PRAISE_TEXT_HI = [
  "शाबाश! एकदम सही बोला!",
  "वाह! बहुत प्यारी आवाज़!",
  "कमाल कर दिया, चैंपियन!",
  "सुपरस्टार! बहुत बढ़िया!",
];

const PRAISE_TEXT_EN = [
  "Awesome! You said it so clearly!",
  "Yay! Wonderful counting, champ!",
  "Superstar! That was brilliant!",
  "Great job! Keep shining bright!",
];

const ENCOURAGE_TEXT_HI = [
  "प्यार से एक बार फिर मेरे साथ बोलो!",
  "तुम बहुत अच्छा कर रहे हो! चलो साथ बोलें!",
  "ज़ोर से और प्यार से बोलो, मैं सुन रहा हूँ!",
];

const ENCOURAGE_TEXT_EN = [
  "Let's say it together one more time!",
  "You're doing great! Say it loud and clear!",
  "Almost there! Listen and repeat with me!",
];

function isFemaleTeacher(id: CharacterId): boolean {
  return id === "meethi_madam" || id === "guddi";
}

function getCountAudio(charId: CharacterId, n: number, lang: AppLang): { id: string; url: string } {
  const female = isFemaleTeacher(charId);
  if (lang === "en") {
    const id = female ? `en_mcount_${n}` : `en_count_${n}`;
    return { id, url: `/audio/${id}.mp3` };
  }
  const id = female ? `mcount_${n}` : `count_${n}`;
  return { id, url: `/audio/${id}.mp3` };
}

function getPraiseAudio(charId: CharacterId, lang: AppLang, stepIdx: number): { id: string; url: string } {
  const female = isFemaleTeacher(charId);
  const pick = (stepIdx % 2) + 1;
  if (lang === "en") {
    const id = female ? `en_meethi_madam_ok_${pick}` : `en_scientist_ok_${pick}`;
    return { id, url: `/audio/${id}.mp3` };
  }
  const id = female ? `meethi_correct_${pick}` : `happy_${pick}`;
  return { id, url: `/audio/${id}.mp3` };
}

function sleepCancelable(ms: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) return Promise.resolve(false);
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve(true);
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      resolve(false);
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export default function DhamaalPage() {
  const storeLang = useGameStore((s) => s.lang);
  const storeCharacterId = useGameStore((s) => s.characterId);
  const setStoreLang = useGameStore((s) => s.setLang);
  const hydrateFromStorage = useGameStore((s) => s.hydrateFromStorage);

  const [showSplash, setShowSplash] = useState(true);
  const [splashFading, setSplashFading] = useState(false);

  const [lang, setLang] = useState<AppLang>(storeLang);
  const [characterId, setCharacterId] = useState<CharacterId>(storeCharacterId);
  const [muted, setMuted] = useState(false);

  const [mode, setMode] = useState<CountMode>("forward");
  const [stepIdx, setStepIdx] = useState(0);
  const [phase, setPhase] = useState<TurnPhase>("ready");
  const [micGranted, setMicGranted] = useState(false);
  const [micChecking, setMicChecking] = useState(false);
  const [micNote, setMicNote] = useState("");
  const [missesOnCurrent, setMissesOnCurrent] = useState(0);
  const [heardText, setHeardText] = useState("");
  const [teacherSpeech, setTeacherSpeech] = useState("");
  const [completedCount, setCompletedCount] = useState(0);
  const [burstKey, setBurstKey] = useState(0);

  const abortRef = useRef<AbortController | null>(null);
  const sessionTokenRef = useRef(0);
  const langRef = useRef<AppLang>(lang);
  const charRef = useRef<CharacterId>(characterId);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    charRef.current = characterId;
  }, [characterId]);

  // Hydrate active teacher & language from store/localStorage on mount
  useEffect(() => {
    hydrateFromStorage();
    const st = useGameStore.getState();
    setCharacterId(st.characterId);
    setLang(st.lang);
  }, [hydrateFromStorage]);

  // Preload 1..10 audio during the 1.6s magical splash screen
  useEffect(() => {
    const urls = FORWARD_SEQUENCE.map((n) => getCountAudio(characterId, n, lang).url);
    audioEngine.preloadDirectUrls(urls);
  }, [characterId, lang]);

  // Bespoke 1.6s "1 2 3 धमाल" splash screen
  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setSplashFading(true), 1320);
    const hideTimer = window.setTimeout(() => setShowSplash(false), 1620);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  const stopEverything = useCallback(() => {
    sessionTokenRef.current++;
    abortRef.current?.abort();
    abortRef.current = null;
    speechInput.stop();
    audioEngine.stopVoice();
  }, []);

  useEffect(() => {
    return () => {
      stopEverything();
    };
  }, [stopEverything]);

  const sequence = mode === "forward" ? FORWARD_SEQUENCE : REVERSE_SEQUENCE;
  const currentNumber = sequence[Math.min(stepIdx, sequence.length - 1)];
  const wordInfo = NUMBER_WORDS[currentNumber];
  const teacherInfo = TEACHER_NAMES[characterId] ?? TEACHER_NAMES.scientist;

  const fireCelebrationConfetti = useCallback((big: boolean) => {
    try {
      void confetti({
        particleCount: big ? 85 : 28,
        spread: big ? 80 : 52,
        origin: { y: big ? 0.55 : 0.42 },
        colors: ["#fbbf24", "#34d399", "#38bdf8", "#f472b6", "#fde047"],
      });
    } catch {
      // Non-fatal in headless environments
    }
  }, []);

  // Core half-duplex turn runner for a single number step
  const runTurn = useCallback(
    async (targetMode: CountMode, targetIdx: number, priorMisses: number) => {
      const token = ++sessionTokenRef.current;
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      const seq = targetMode === "forward" ? FORWARD_SEQUENCE : REVERSE_SEQUENCE;
      const num = seq[targetIdx];
      const activeLang = langRef.current;
      const activeChar = charRef.current;
      const word = NUMBER_WORDS[num];

      setMode(targetMode);
      setStepIdx(targetIdx);
      setMissesOnCurrent(priorMisses);
      setHeardText("");
      setPhase("speaking");
      setTeacherSpeech(
        activeLang === "hi"
          ? `मेरे साथ बोलो — ${num} (${word.hi})!`
          : `Say it with me — ${num} (${word.en})!`
      );

      // 1) Guarantee mic is closed BEFORE playing teacher audio (strict half-duplex, zero echo)
      speechInput.stop();

      const clip = getCountAudio(activeChar, num, activeLang);
      try {
        await audioEngine.playDirectUrl(clip.id, clip.url, 2600);
      } catch {
        // Continue smoothly even if audio fails
      }

      if (sessionTokenRef.current !== token || ctrl.signal.aborted) return;

      // 2) Wait 300ms pause after audio ends so room echo fully dies down
      const okAfterPause = await sleepCancelable(300, ctrl.signal);
      if (!okAfterPause || sessionTokenRef.current !== token) return;

      // 3) Auto-open mic for 5.5s (strictly mic-only — no tap fallback)
      setPhase("listening");
      setTeacherSpeech(
        activeLang === "hi"
          ? `शाबाश! अब तुम "${word.hi}" बोलो!`
          : `Your turn! Say "${word.en}"!`
      );

      const speechLang: SpeechLang = activeLang === "en" ? "en-IN" : "hi-IN";
      const result = await speechInput.listenForNumber({
        lang: speechLang,
        expected: num,
        timeoutMs: 5500,
        signal: ctrl.signal,
        onInterim: (heard) => {
          if (sessionTokenRef.current === token) {
            setHeardText(heard);
          }
        },
      });

      // Guarantee mic is completely stopped before any celebration or retry audio
      speechInput.stop();

      if (sessionTokenRef.current !== token || ctrl.signal.aborted) return;

      if (result.status === "denied" || result.status === "unsupported") {
        setMicGranted(false);
        setPhase("ready");
        setMicNote(
          activeLang === "hi"
            ? "🔒 माइक बंद या अनुपलब्ध है — 1 2 3 धमाल बिना माइक के नहीं चल सकता। कृपया माइक Allow करें।"
            : "🔒 Microphone is blocked or unavailable — 1 2 3 Dhamaal requires a working mic."
        );
        return;
      }

      if (result.status === "matched") {
        setMicNote("");
        await celebrateAndAdvance(targetMode, targetIdx, token, ctrl.signal);
        return;
      }

      if (result.errorCode === "audio-capture") {
        setMicNote(
          activeLang === "hi"
            ? "⚠️ माइक से आवाज़ नहीं आ रही — चेक करें कि माइक म्यूट या किसी और ऐप में व्यस्त तो नहीं है।"
            : "⚠️ No audio from mic — check if your mic is muted or busy in another app."
        );
      } else if (result.errorCode === "network") {
        setMicNote(
          activeLang === "hi"
            ? "⚠️ वॉइस पहचान के लिए इंटरनेट कनेक्शन ज़रूरी है।"
            : "⚠️ Internet connection is required for speech recognition."
        );
      } else if (result.heard) {
        setMicNote(
          activeLang === "hi"
            ? `सुना: "${result.heard}" — ज़ोर से "${word.hi}" बोलो!`
            : `Heard: "${result.heard}" — say "${word.en}" clearly!`
        );
      }

      // Gentle encouragement (NEVER say "गलत / wrong"!)
      const nextMisses = priorMisses + 1;
      setMissesOnCurrent(nextMisses);
      setPhase("encourage");
      const msgList = activeLang === "hi" ? ENCOURAGE_TEXT_HI : ENCOURAGE_TEXT_EN;
      setTeacherSpeech(msgList[nextMisses % msgList.length]);

      const okAfterEncourage = await sleepCancelable(1050, ctrl.signal);
      if (!okAfterEncourage || sessionTokenRef.current !== token) return;

      // Auto-retry same number smoothly
      void runTurn(targetMode, targetIdx, nextMisses);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const celebrateAndAdvance = useCallback(
    async (
      targetMode: CountMode,
      targetIdx: number,
      token: number,
      signal: AbortSignal
    ) => {
      const activeLang = langRef.current;
      const activeChar = charRef.current;
      const seq = targetMode === "forward" ? FORWARD_SEQUENCE : REVERSE_SEQUENCE;
      const isLastInMode = targetIdx >= seq.length - 1;

      speechInput.stop();
      setPhase("celebrating");
      setBurstKey((k) => k + 1);
      setCompletedCount((c) => c + 1);
      fireCelebrationConfetti(isLastInMode);

      const praiseList = activeLang === "hi" ? PRAISE_TEXT_HI : PRAISE_TEXT_EN;
      setTeacherSpeech(praiseList[targetIdx % praiseList.length]);

      // Play short praise audio on every 3rd number and on milestone #10 to keep pacing snappy & joyful
      if (isLastInMode || targetIdx === 0 || (targetIdx + 1) % 3 === 0) {
        const praise = getPraiseAudio(activeChar, activeLang, targetIdx);
        try {
          await audioEngine.playDirectUrl(praise.id, praise.url, 2200);
        } catch {
          // Ignore audio errors
        }
      } else {
        await sleepCancelable(820, signal);
      }

      if (sessionTokenRef.current !== token || signal.aborted) return;

      if (!isLastInMode) {
        const okNext = await sleepCancelable(260, signal);
        if (!okNext || sessionTokenRef.current !== token) return;
        void runTurn(targetMode, targetIdx + 1, 0);
        return;
      }

      // Finished 1 -> 10! Switch seamlessly to 10 -> 1 Reverse Counting
      if (targetMode === "forward") {
        setPhase("mode_switch");
        setTeacherSpeech(
          activeLang === "hi"
            ? "वाह! 1 से 10 पूरा! अब उल्टी गिनती 10 से 1!"
            : "Woohoo! 1 to 10 complete! Now reverse counting 10 to 1!"
        );
        const okSwitch = await sleepCancelable(1900, signal);
        if (!okSwitch || sessionTokenRef.current !== token) return;
        void runTurn("reverse", 0, 0);
        return;
      }

      // Finished 10 -> 1! Grand Celebration
      setPhase("completed");
      setTeacherSpeech(
        activeLang === "hi"
          ? "कमाल कर दिया! तुमने 1→10 और 10→1 दोनों जीत लिए!"
          : "Superstar! You mastered both 1→10 and 10→1!"
      );
      fireCelebrationConfetti(true);
    },
    [fireCelebrationConfetti, runTurn]
  );

  // Strict mic gate: unlocks audio + verifies real mic access BEFORE opening the module
  const handleStartSession = async () => {
    audioEngine.unlockAudio();
    setMicNote("");
    setCompletedCount(0);
    setMicChecking(true);

    const perm = await speechInput.requestPermissionOnce();
    setMicChecking(false);

    if (perm !== "granted") {
      setMicGranted(false);
      setPhase("ready");
      setMicNote(
        perm === "unsupported"
          ? lang === "hi"
            ? "🔒 इस ब्राउज़र/डिवाइस में माइक या स्पीच रिकग्निशन उपलब्ध नहीं है। 1 2 3 धमाल Chrome / Android माइक के साथ ही खुलेगा।"
            : "🔒 Microphone or Speech Recognition is not supported on this browser/device. 1 2 3 Dhamaal requires a working mic."
          : lang === "hi"
            ? "🔒 1 2 3 धमाल खोलने के लिए माइक की अनुमति ज़रूरी है। कृपया ब्राउज़र में माइक Allow करें और दोबारा दबाएँ।"
            : "🔒 Microphone permission is required to open 1 2 3 Dhamaal. Please allow mic access and tap again."
      );
      return;
    }

    setMicGranted(true);
    void runTurn("forward", 0, 0);
  };

  const handleReplayCurrent = () => {
    if (phase === "ready" || phase === "completed") return;
    audioEngine.unlockAudio();
    void runTurn(mode, stepIdx, missesOnCurrent);
  };

  const handleSwitchLanguage = (nextLang: AppLang) => {
    if (nextLang === lang) return;
    stopEverything();
    setLang(nextLang);
    setStoreLang(nextLang);
    langRef.current = nextLang;
    setPhase("ready");
    setMode("forward");
    setStepIdx(0);
    setMissesOnCurrent(0);
    setHeardText("");
    setCompletedCount(0);
    setTeacherSpeech("");
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    audioEngine.setVoiceMuted(next);
  };

  // ==================== BESPOKE 1.6s MAGICAL LOADING SCREEN ====================
  if (showSplash) {
    return (
      <div
        className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#0c1428] px-6 text-center text-white select-none transition-opacity duration-300 ${
          splashFading ? "opacity-0" : "opacity-100"
        }`}
        style={{
          background:
            "radial-gradient(circle at 22% 18%, rgba(251, 191, 36, 0.22), transparent 45%), radial-gradient(circle at 80% 82%, rgba(16, 185, 129, 0.24), transparent 50%), linear-gradient(160deg, #090f20 0%, #13213d 55%, #0c172c 100%)",
        }}
      >
        {/* Floating glowing 1, 2, 3 numbers */}
        <div className="relative mb-6 flex items-center justify-center gap-5 sm:gap-8">
          {[
            { n: "1", color: "#fbbf24", delay: "0s" },
            { n: "2", color: "#34d399", delay: "0.2s" },
            { n: "3", color: "#38bdf8", delay: "0.4s" },
          ].map((item) => (
            <div
              key={item.n}
              className="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-3xl border-2 bg-slate-900/60 text-5xl sm:text-6xl font-black shadow-2xl animate-bounce"
              style={{
                color: item.color,
                borderColor: `${item.color}88`,
                boxShadow: `0 0 32px ${item.color}44`,
                animationDelay: item.delay,
                animationDuration: "1.4s",
                fontFamily: "var(--font-baloo), system-ui, sans-serif",
              }}
            >
              {item.n}
            </div>
          ))}
        </div>

        {/* Glowing Mic Pulse */}
        <div className="relative mb-6 flex h-16 w-16 items-center justify-center">
          <span className="absolute inset-0 rounded-full bg-emerald-400/35 animate-ping" />
          <span className="relative flex h-14 w-14 items-center justify-center rounded-full border-2 border-emerald-300 bg-emerald-500/25 text-emerald-200 shadow-[0_0_24px_rgba(52,211,153,0.5)]">
            <Mic className="h-7 w-7" aria-hidden="true" />
          </span>
        </div>

        <h1
          className="text-2xl sm:text-4xl font-black tracking-tight text-amber-300 drop-shadow"
          style={{ fontFamily: "var(--font-baloo), system-ui, sans-serif" }}
        >
          1 2 3 धमाल — बोलकर गिनती सीखें!
        </h1>
        <p className="mt-2 text-sm sm:text-base font-bold text-emerald-200/90">
          1 2 3 Dhamaal · Learn Counting by Speaking (1→10→1)
        </p>

        {/* Subtle progress shimmer */}
        <div className="mt-6 h-1.5 w-44 overflow-hidden rounded-full bg-slate-800">
          <div className="h-full w-full origin-left animate-pulse rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-sky-400" />
        </div>
      </div>
    );
  }

  // ==================== STRICT MIC PERMISSION GATE (NEVER OPENS WITHOUT MIC) ====================
  if (!micGranted) {
    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#0c1428] px-6 text-center text-white select-none">
        <div className="w-full max-w-md rounded-3xl border border-emerald-400/35 bg-[#131c33] p-6 shadow-2xl">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border-2 border-emerald-300 bg-emerald-500/20 text-emerald-300 shadow-[0_0_24px_rgba(52,211,153,0.4)]">
            <Mic className="h-8 w-8" aria-hidden="true" />
          </div>
          <h1
            className="text-2xl font-black text-amber-300"
            style={{ fontFamily: "var(--font-baloo), system-ui, sans-serif" }}
          >
            {lang === "hi" ? "1 2 3 धमाल — माइक ज़रूरी है" : "1 2 3 Dhamaal — Mic Required"}
          </h1>
          <p className="mt-2 text-sm font-bold leading-relaxed text-slate-200">
            {lang === "hi"
              ? "यह बोलकर गिनती सीखने वाला गेम है। बिना माइक अनुमति के यह मॉड्यूल नहीं खुलेगा।"
              : "This is a voice-counting game. Microphone permission is required to open this module."}
          </p>
          {micNote && (
            <div className="mt-3 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2.5 text-xs font-bold text-amber-200">
              {micNote}
            </div>
          )}
          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={micChecking}
              onClick={handleStartSession}
              className="toy-btn inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl [--toy-shadow:#047857] bg-gradient-to-r from-emerald-400 to-teal-400 px-5 py-3 text-base font-black text-slate-950 shadow-xl cursor-pointer disabled:opacity-60"
            >
              <Mic className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
              <span>
                {micChecking
                  ? lang === "hi"
                    ? "माइक जाँच रहे हैं..."
                    : "Checking microphone..."
                  : lang === "hi"
                    ? "🎤 माइक Allow करें और खोलें"
                    : "🎤 Allow Mic & Open"}
              </span>
            </button>
            <Link
              href="/"
              onClick={stopEverything}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl border border-slate-700 bg-[#172038] px-4 py-2 text-sm font-extrabold text-slate-200 hover:border-amber-400/50"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{lang === "hi" ? "वापस होम जाएँ" : "Back to Home"}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ==================== MAIN DEDICATED /dhamaal EXPERIENCE ====================
  const stateBadge = (() => {
    if (phase === "speaking") {
      return {
        text: lang === "hi" ? "🔊 टीचर बोल रहे हैं..." : "🔊 Teacher is speaking...",
        cls: "border-amber-300/60 bg-amber-500/20 text-amber-100",
      };
    }
    if (phase === "listening") {
      return {
        text: lang === "hi" ? "🎤 अब तुम बोलो!" : "🎤 Now you say it!",
        cls: "border-emerald-300/80 bg-emerald-500/25 text-emerald-100 shadow-[0_0_20px_rgba(52,211,153,0.35)]",
      };
    }
    if (phase === "celebrating") {
      return {
        text: lang === "hi" ? "🌟 शाबाश! बहुत बढ़िया!" : "🌟 Awesome! Great job!",
        cls: "border-yellow-300/80 bg-yellow-400/25 text-yellow-100",
      };
    }
    if (phase === "encourage") {
      return {
        text: lang === "hi" ? "💛 एक बार फिर साथ बोलो!" : "💛 Let's try together!",
        cls: "border-amber-300/60 bg-amber-400/20 text-amber-100",
      };
    }
    if (phase === "mode_switch") {
      return {
        text: lang === "hi" ? "🔄 अब उल्टी गिनती 10 → 1!" : "🔄 Now Reverse 10 → 1!",
        cls: "border-sky-300/70 bg-sky-500/25 text-sky-100",
      };
    }
    if (phase === "completed") {
      return {
        text: lang === "hi" ? "🏆 1→10→1 पूरा हुआ!" : "🏆 1→10→1 Completed!",
        cls: "border-amber-300/80 bg-amber-400/25 text-amber-100",
      };
    }
    return {
      text: lang === "hi" ? "✨ तैयार हो? चलो शुरू करें!" : "✨ Ready? Let's count!",
      cls: "border-white/20 bg-slate-950/55 text-slate-100",
    };
  })();

  return (
    <div
      className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#0f1629] text-slate-100 select-none"
      style={{
        paddingTop: "max(8px, env(safe-area-inset-top, 0px))",
        paddingBottom: "max(10px, env(safe-area-inset-bottom, 0px))",
        paddingLeft: "max(12px, env(safe-area-inset-left, 0px))",
        paddingRight: "max(12px, env(safe-area-inset-right, 0px))",
      }}
    >
      <div className="mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col gap-2 sm:gap-3">
        {/* Compact Top Header */}
        <header className="flex shrink-0 items-center justify-between gap-2 pt-0.5">
          <Link
            href="/"
            onClick={stopEverything}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-slate-700 bg-[#172038] px-3 py-1.5 text-xs sm:text-sm font-black text-slate-100 hover:border-amber-400/60 transition"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{lang === "hi" ? "वापस" : "Back"}</span>
          </Link>

          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" />
            <span
              className="text-sm sm:text-base font-black tracking-tight text-amber-300"
              style={{ fontFamily: "var(--font-baloo), system-ui, sans-serif" }}
            >
              {lang === "hi" ? "1 2 3 धमाल" : "1 2 3 Dhamaal"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <div
              role="group"
              aria-label="Session language"
              className="inline-flex items-center rounded-full border border-slate-700/80 bg-[#172038] p-0.5"
            >
              <button
                type="button"
                aria-pressed={lang === "hi"}
                onClick={() => handleSwitchLanguage("hi")}
                className={`rounded-full px-2.5 py-1 text-[11px] font-black transition cursor-pointer ${
                  lang === "hi" ? "bg-amber-400 text-slate-950" : "text-slate-300 hover:text-white"
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                aria-pressed={lang === "en"}
                onClick={() => handleSwitchLanguage("en")}
                className={`rounded-full px-2.5 py-1 text-[11px] font-black transition cursor-pointer ${
                  lang === "en" ? "bg-amber-400 text-slate-950" : "text-slate-300 hover:text-white"
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? "Unmute" : "Mute"}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-700 bg-[#172038] text-slate-200 hover:border-amber-400/50 cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4 text-emerald-300" />}
            </button>
          </div>
        </header>

        {/* ==================== TOP ~55%: WOODEN-FRAMED GREEN CHALKBOARD ==================== */}
        <section
          aria-label={lang === "hi" ? "गिनती बोर्ड" : "Counting chalkboard"}
          className="relative flex min-h-0 flex-[55] flex-col justify-between overflow-hidden rounded-3xl p-3 sm:p-4 transition-colors duration-300"
          style={{
            border: `8px solid ${
              phase === "celebrating" || phase === "completed"
                ? "#fbbf24"
                : phase === "listening"
                  ? "#34d399"
                  : "#A9713F"
            }`,
            background:
              "radial-gradient(circle at 50% 35%, #235943 0%, #1F4D3A 62%, #163a2b 100%)",
            boxShadow:
              phase === "celebrating"
                ? "inset 0 0 42px rgba(251,191,36,0.28), 0 10px 28px rgba(0,0,0,0.45)"
                : "inset 0 0 28px rgba(0,0,0,0.42), 0 10px 28px rgba(0,0,0,0.45)",
          }}
        >
          {/* Board Top Row: Mode Pill + State Badge */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-slate-950/60 px-3 py-1 text-[11px] sm:text-xs font-black text-amber-200">
              <span>{mode === "forward" ? "1 → 10" : "10 → 1"}</span>
              <span className="text-white/80">
                {mode === "forward"
                  ? lang === "hi"
                    ? "सीधी गिनती"
                    : "Forward"
                  : lang === "hi"
                    ? "उल्टी गिनती"
                    : "Reverse"}
              </span>
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] sm:text-xs font-black transition-all ${stateBadge.cls}`}
            >
              {phase === "listening" && (
                <span className="h-2 w-2 rounded-full bg-emerald-300 animate-ping" />
              )}
              <span>{stateBadge.text}</span>
            </span>
          </div>

          {/* Board Center: Huge Animated Number + Hindi/EN Word + Visual Stars */}
          <div className="flex flex-1 flex-col items-center justify-center text-center py-1">
            {phase === "completed" ? (
              <div className="flex flex-col items-center gap-2">
                <div className="text-5xl sm:text-6xl leading-none" aria-hidden="true">
                  🏆🌟🎉
                </div>
                <div
                  className="text-2xl sm:text-4xl font-black text-amber-200"
                  style={{ fontFamily: "var(--font-baloo), system-ui, sans-serif" }}
                >
                  {lang === "hi" ? "शाबाश! 1→10→1 चैंपियन!" : "Amazing! 1→10→1 Champion!"}
                </div>
                <p className="text-xs sm:text-sm font-bold text-emerald-100/90">
                  {lang === "hi"
                    ? `तुमने पूरे ${completedCount} अंक बोलकर सीखे!`
                    : `You counted all ${completedCount} numbers aloud!`}
                </p>
              </div>
            ) : (
              <>
                <div
                  key={`${mode}-${currentNumber}-${burstKey}`}
                  className={`leading-none font-black tracking-tight transition-transform duration-300 ${
                    phase === "celebrating"
                      ? "scale-110 text-amber-300 drop-shadow-[0_0_28px_rgba(251,191,36,0.7)]"
                      : phase === "listening"
                        ? "scale-105 text-white drop-shadow-[0_0_20px_rgba(52,211,153,0.45)]"
                        : "scale-100 text-amber-50 drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
                  }`}
                  style={{
                    fontSize: "clamp(4.4rem, 15dvh, 7.6rem)",
                    fontFamily: "var(--font-baloo), system-ui, sans-serif",
                  }}
                >
                  {currentNumber}
                </div>

                {/* Hindi / English word pill */}
                <div className="mt-1 flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-slate-950/45 px-4 py-1">
                  <span className="text-lg sm:text-2xl font-black text-amber-200">
                    {wordInfo.hi}
                  </span>
                  <span className="text-white/40 font-bold">/</span>
                  <span className="text-lg sm:text-2xl font-black text-emerald-200">
                    {wordInfo.en}
                  </span>
                </div>

                {/* Visual quantity stars (1..10) so toddlers connect numeral + quantity */}
                <div
                  className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 max-w-[260px] sm:max-w-xs"
                  aria-hidden="true"
                >
                  {Array.from({ length: currentNumber }, (_, idx) => (
                    <span
                      key={idx}
                      className="inline-block h-3 w-3 sm:h-3.5 sm:w-3.5 rounded-full bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.7)]"
                    />
                  ))}
                </div>

                {/* Subtle live transcript hint when child speaks */}
                {heardText && phase === "listening" && (
                  <div className="mt-1.5 rounded-full bg-slate-950/60 px-3 py-0.5 text-[11px] font-bold text-emerald-200">
                    {lang === "hi" ? `सुना: "${heardText}"` : `Heard: "${heardText}"`}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Board Bottom: 10 Progress Dots */}
          <div className="flex items-center justify-center gap-1.5 sm:gap-2 pt-1">
            {sequence.map((num, idx) => {
              const isDone = phase === "completed" || idx < stepIdx || (idx === stepIdx && phase === "celebrating");
              const isCurrent = phase !== "completed" && idx === stepIdx && phase !== "celebrating";
              return (
                <div
                  key={`${mode}-${num}`}
                  className={`flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full text-[10px] sm:text-xs font-black transition-all ${
                    isDone
                      ? "bg-emerald-400 text-slate-950 shadow-[0_0_10px_rgba(52,211,153,0.6)]"
                      : isCurrent
                        ? "bg-amber-400 text-slate-950 scale-110 ring-2 ring-amber-200/80"
                        : "bg-slate-950/50 text-slate-300/70 border border-white/10"
                  }`}
                >
                  {num}
                </div>
              );
            })}
          </div>
        </section>

        {/* ==================== BOTTOM ~45%: TEACHER CARD & CONTROLS ==================== */}
        <section
          aria-label={lang === "hi" ? "टीचर और नियंत्रण" : "Teacher and controls"}
          className="flex min-h-0 flex-[45] flex-col justify-between gap-2.5 rounded-3xl border border-white/10 bg-[#131c33]/95 p-3 sm:p-4 shadow-xl"
        >
          {/* Clean Teacher Card with animated speaking / listening pulse */}
          <div className="flex items-center gap-3 rounded-2xl border border-slate-700/70 bg-[#172038] p-3">
            <div className="relative shrink-0">
              {phase === "speaking" && (
                <span className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-amber-400/80 animate-ping" />
              )}
              {phase === "listening" && (
                <span className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-emerald-400/85 animate-pulse" />
              )}
              <div
                className={`relative flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border-2 bg-slate-900/80 transition-transform ${
                  phase === "celebrating"
                    ? "scale-105 border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.45)]"
                    : phase === "listening"
                      ? "border-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.35)]"
                      : "border-slate-600/80"
                }`}
              >
                <TeacherAvatar id={characterId} />
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-sm font-black text-amber-300">
                  {lang === "hi" ? teacherInfo.hi : teacherInfo.en}
                </span>
                {phase === "listening" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-300">
                    <Mic className="h-3 w-3" aria-hidden="true" />
                    {lang === "hi" ? "सुन रहे हैं" : "Listening"}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs sm:text-sm font-bold leading-snug text-slate-100">
                {teacherSpeech ||
                  (lang === "hi"
                    ? "नमस्ते! नीचे बड़ा बटन दबाओ और मेरे साथ 1 से 10 बोलकर सीखो!"
                    : "Hello! Tap the big button below and count 1 to 10 aloud with me!")}
              </p>
              {micNote && (
                <p className="mt-1 text-[11px] font-bold text-amber-200/90">
                  {micNote}
                </p>
              )}
            </div>
          </div>

          {/* Primary Action Area */}
          <div className="flex flex-1 flex-col items-center justify-center gap-2">
            {phase === "ready" ? (
              <button
                type="button"
                onClick={handleStartSession}
                className="toy-btn inline-flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-2xl [--toy-shadow:#047857] bg-gradient-to-r from-emerald-400 to-teal-400 px-5 py-3.5 text-base sm:text-lg font-black text-slate-950 shadow-xl cursor-pointer"
              >
                <Mic className="h-6 w-6 stroke-[2.5]" aria-hidden="true" />
                <span>
                  {lang === "hi" ? "🎤 शुरू करें (माइक ऑन)" : "🎤 Start (Mic On)"}
                </span>
              </button>
            ) : phase === "completed" ? (
              <div className="grid w-full grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleStartSession}
                  className="toy-btn inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl [--toy-shadow:#047857] bg-emerald-400 px-4 py-3 text-sm sm:text-base font-black text-slate-950 cursor-pointer"
                >
                  <RotateCcw className="h-5 w-5" aria-hidden="true" />
                  <span>{lang === "hi" ? "फिर से खेलें" : "Play Again"}</span>
                </button>
                <Link
                  href="/"
                  onClick={stopEverything}
                  className="toy-btn inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border-2 border-amber-400/60 bg-[#172038] [--toy-shadow:#0b1120] px-4 py-3 text-sm sm:text-base font-black text-amber-200"
                >
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                  <span>{lang === "hi" ? "होम" : "Home"}</span>
                </Link>
              </div>
            ) : (
              <div className="flex w-full flex-col items-center gap-2">
                {/* Strictly mic-only: no manual skip/bypass button */}
                <div
                  className={`flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl border-2 px-4 py-2.5 text-sm sm:text-base font-black transition-all ${
                    phase === "listening"
                      ? "border-emerald-400 bg-emerald-500/20 text-emerald-100 shadow-[0_0_24px_rgba(52,211,153,0.3)]"
                      : phase === "celebrating"
                        ? "border-amber-400 bg-amber-400/20 text-amber-100"
                        : "border-slate-700 bg-[#172038] text-slate-200"
                  }`}
                >
                  <Mic
                    className={`h-5 w-5 ${
                      phase === "listening" ? "text-emerald-300 animate-pulse" : "text-slate-400"
                      }`}
                      aria-hidden="true"
                    />
                    <span>
                      {phase === "listening"
                        ? lang === "hi"
                          ? `अब "${wordInfo.hi}" बोलो...`
                          : `Say "${wordInfo.en}" now...`
                        : phase === "speaking"
                          ? lang === "hi"
                            ? "ध्यान से सुनो..."
                            : "Listen carefully..."
                          : phase === "celebrating"
                            ? lang === "hi"
                              ? "शाबाश! अगला अंक..."
                              : "Awesome! Next number..."
                            : lang === "hi"
                              ? "एक बार फिर कोशिश करते हैं..."
                              : "Let's try once more..."}
                    </span>
                  </div>

                {/* Secondary row: Replay current number */}
                <button
                  type="button"
                  onClick={handleReplayCurrent}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-slate-700 bg-[#172038] px-4 py-1.5 text-xs font-extrabold text-slate-200 hover:border-amber-400/50 hover:text-amber-200 cursor-pointer"
                >
                  <Volume2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
                  <span>{lang === "hi" ? "फिर से सुनें" : "Listen Again"}</span>
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
