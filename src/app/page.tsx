"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  Check,
  Flame,
  FlaskConical,
  Globe,
  Languages,
  LayoutGrid,
  Leaf,
  Mic,
  MicOff,
  Music,
  Palette,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { BlackboardOverlay } from "@/components/BlackboardOverlay";
import { CountTray } from "@/components/CountTray";
import { LevelMap } from "@/components/LevelMap";
import { OptionArtwork, getAliveWrongReaction, getSemanticOptionTileClass, stripOptionEmoji } from "@/components/OptionArtwork";
import { BugReportModal } from "@/components/BugReportModal";
import { ParentReportCard } from "@/components/ParentReportCard";
import { StartScreen } from "@/components/StartScreen";
import { WritingSlateModal } from "@/components/WritingSlateModal";
import NanheGuruLoader from "@/components/NanheGuruLoader";
import { ACHIEVEMENTS, buildAchievementContext } from "@/lib/achievements";
import {
  getLocalDayNumber,
  loadChildProfile,
  recordAnswer as recordAdaptiveAnswer,
  saveChildProfile,
} from "@/lib/adaptiveScheduler";
import { TOTAL_LEVELS, getNextLevel, getTotalStarsEarned, loadWorldProgress, type LevelDef } from "@/lib/levelProgress";
import { getCharacterProfile } from "@/character/config/profiles";
import { detectDeviceProfile } from "@/character/core/deviceProfile";
import { sharedAssetManager } from "@/character/core/assetManager";
import { toggleReducedMotion, useReducedMotion } from "@/character/core/reducedMotionStore";
import { audioEngine, type AudioStatusSnapshot } from "@/lib/audioEngine";
import { getSavedChildName, saveChildName } from "@/lib/backendClient";
import { useMicAnswer } from "@/lib/useMicAnswer";
import {
  canUseCountTray,
  createTeachState,
  getTeachBoardProgress,
  isTeachDone,
  tapApple,
  type TeachState,
} from "@/lib/teachMachine";
import { useGameStore, type DifficultyLevel, type SubjectCategory } from "@/store/gameStore";

const LabScene3D = dynamic(
  () => import("@/components/LabScene3D").then((m) => m.LabScene3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#0c1220]" aria-hidden="true" />
    ),
  }
);

const OPTION_STYLES = [
  "bg-gradient-to-b from-rose-500 to-rose-600 [--toy-shadow:#9f1239] text-white",
  "bg-gradient-to-b from-sky-500 to-blue-600 [--toy-shadow:#1e40af] text-white",
  "bg-gradient-to-b from-amber-400 to-amber-500 [--toy-shadow:#b45309] text-slate-950",
  "bg-gradient-to-b from-emerald-500 to-teal-600 [--toy-shadow:#115e59] text-white",
];

// True-color tiles for Color questions so 3-5 yr non-readers match colors visually (zero Stroop clash!)
const COLOR_OPTION_SWATCHES: Record<string, { hex: string; tileClass: string }> = {
  red: { hex: "#ef4444", tileClass: "bg-gradient-to-b from-red-500 to-red-700 [--toy-shadow:#7f1d1d] text-white" },
  blue: { hex: "#3b82f6", tileClass: "bg-gradient-to-b from-blue-500 to-blue-700 [--toy-shadow:#1e3a8a] text-white" },
  green: { hex: "#22c55e", tileClass: "bg-gradient-to-b from-green-500 to-green-700 [--toy-shadow:#14532d] text-white" },
  yellow: { hex: "#facc15", tileClass: "bg-gradient-to-b from-yellow-300 to-amber-400 [--toy-shadow:#854d0e] text-slate-950" },
  orange: { hex: "#f97316", tileClass: "bg-gradient-to-b from-orange-400 to-orange-600 [--toy-shadow:#9a3412] text-white" },
  pink: { hex: "#ec4899", tileClass: "bg-gradient-to-b from-pink-400 to-pink-600 [--toy-shadow:#831843] text-white" },
  purple: { hex: "#9333ea", tileClass: "bg-gradient-to-b from-purple-500 to-purple-700 [--toy-shadow:#581c87] text-white" },
  violet: { hex: "#7c3aed", tileClass: "bg-gradient-to-b from-violet-500 to-violet-700 [--toy-shadow:#4c1d95] text-white" },
  white: { hex: "#f8fafc", tileClass: "bg-gradient-to-b from-slate-50 to-slate-200 [--toy-shadow:#64748b] text-slate-950" },
  black: { hex: "#1e293b", tileClass: "bg-gradient-to-b from-slate-800 to-slate-950 [--toy-shadow:#020617] text-white border border-white/25" },
  brown: { hex: "#92400e", tileClass: "bg-gradient-to-b from-amber-700 to-amber-900 [--toy-shadow:#451a03] text-white" },
};

const HINDI_COLOR_MAP: Record<string, keyof typeof COLOR_OPTION_SWATCHES> = {
  लाल: "red",
  नीला: "blue",
  हरा: "green",
  पीला: "yellow",
  नारंगी: "orange",
  गुलाबी: "pink",
  बैंगनी: "purple",
  सफ़ेद: "white",
  सफेद: "white",
  काला: "black",
  भूरा: "brown",
};

function getColorOptionStyle(optText: string): { hex: string; tileClass: string } | null {
  const lower = optText.toLowerCase();
  for (const [key, val] of Object.entries(COLOR_OPTION_SWATCHES)) {
    const re = new RegExp(`(^|[^a-z])${key}([^a-z]|$)`, "i");
    if (re.test(lower)) return val;
  }
  for (const [hi, key] of Object.entries(HINDI_COLOR_MAP)) {
    if (optText.includes(hi)) return COLOR_OPTION_SWATCHES[key];
  }
  return null;
}

const OPTION_INDEX_LABELS = ["क", "ख", "ग", "घ"];

type AppLanguage = "hi" | "en";
const LANG_STORAGE_KEY = "teacher_app_lang_v1";
const LOADER_SEEN_STORAGE_KEY = "nanhe_guru_story_loader_seen_v1";

const DIFFICULTIES: {
  id: DifficultyLevel;
  labelHi: string;
  labelEn: string;
  ageHi: string;
  ageEn: string;
}[] = [
  { id: "easy", labelHi: "आसान", labelEn: "Easy", ageHi: "3–5 साल", ageEn: "3–5 yrs" },
  { id: "medium", labelHi: "मध्यम", labelEn: "Medium", ageHi: "6–8 साल", ageEn: "6–8 yrs" },
  { id: "hard", labelHi: "कठिन", labelEn: "Hard", ageHi: "8–10 साल", ageEn: "8–10 yrs" },
];

const CATEGORIES: {
  id: SubjectCategory;
  labelHi: string;
  labelEn: string;
  Icon: typeof LayoutGrid;
}[] = [
  { id: "all", labelHi: "सभी विषय", labelEn: "All Subjects", Icon: LayoutGrid },
  { id: "math", labelHi: "गणित", labelEn: "Math", Icon: Calculator },
  { id: "english", labelHi: "अंग्रेज़ी", labelEn: "English", Icon: BookOpen },
  { id: "hindi", labelHi: "हिंदी", labelEn: "Hindi", Icon: Languages },
  { id: "science", labelHi: "विज्ञान", labelEn: "Science", Icon: FlaskConical },
  { id: "colors", labelHi: "रंग", labelEn: "Colors", Icon: Palette },
];

const TEACHER_META = {
  scientist: {
    name: "वैज्ञानिक अंकल",
    nameEn: "Scientist Uncle",
    tagline: "साइंस लैब में मज़ेदार पढ़ाई",
    taglineEn: "Fun Learning in Science Lab",
    modelUrl: "/models/scientist.glb",
    activeClass:
      "border-amber-300/80 bg-amber-400/15 text-amber-100 shadow-[0_12px_30px_rgba(245,158,11,0.18)]",
    badgeClass: "bg-amber-300 text-slate-950",
  },
  aryabhata: {
    name: "आर्यभट्ट जी",
    nameEn: "Aryabhata Ji",
    tagline: "गुरुकुल में मज़ेदार पढ़ाई",
    taglineEn: "Fun Learning in Gurukul",
    modelUrl: "/models/aryabhata.glb",
    activeClass:
      "border-emerald-300/80 bg-emerald-400/15 text-emerald-100 shadow-[0_12px_30px_rgba(16,185,129,0.18)]",
    badgeClass: "bg-emerald-300 text-slate-950",
  },
  danda_sir: {
    name: "जादू सर",
    nameEn: "Jadu Sir",
    tagline: "जादुई छड़ी वाले मज़ेदार सर",
    taglineEn: "Funny Magic Wand Teacher",
    modelUrl: "/models/danda_sir.glb",
    activeClass:
      "border-violet-300/80 bg-violet-400/15 text-violet-100 shadow-[0_12px_30px_rgba(139,92,246,0.22)]",
    badgeClass: "bg-violet-300 text-slate-950",
  },
  meethi_madam: {
    name: "मीठी मैडम",
    nameEn: "Sweet Madam",
    tagline: "प्यारी और धीरज वाली टीचर",
    taglineEn: "Sweet & Caring Teacher",
    modelUrl: "/models/meethi_madam.glb",
    activeClass:
      "border-pink-300/80 bg-pink-400/15 text-pink-100 shadow-[0_12px_30px_rgba(236,72,153,0.20)]",
    badgeClass: "bg-pink-300 text-slate-950",
  },
  gappu_robot: {
    name: "गप्पू रोबोट",
    nameEn: "Gappu Robot",
    tagline: "बातूनी रोबोट दोस्त",
    taglineEn: "Your Chatty Robot Friend",
    modelUrl: "/models/gappu_robot.glb?v=4",
    activeClass:
      "border-sky-300/80 bg-sky-400/15 text-sky-100 shadow-[0_12px_30px_rgba(56,189,248,0.24)]",
    badgeClass: "bg-sky-300 text-slate-950",
  },
  guddi: {
    name: "गुड्डी हाथी",
    nameEn: "Guddi Elephant",
    tagline: "सूँड़ उठाओ, फिर से लगाओ!",
    taglineEn: "Trunks up, try again!",
    modelUrl: "/models/guddi_elephant.glb?v=4",
    activeClass:
      "border-emerald-300/80 bg-emerald-400/15 text-emerald-100 shadow-[0_12px_30px_rgba(76,175,80,0.24)]",
    badgeClass: "bg-amber-400 text-slate-950",
  },
  sheru: {
    name: "शेरू सर",
    nameEn: "Sheru Sir",
    tagline: "धड़ाम-धूम, दिमाग़ बूम!",
    taglineEn: "Ka-boom, brain zoom!",
    modelUrl: "/models/sheru_lion.glb?v=1",
    activeClass:
      "border-amber-300/80 bg-amber-400/15 text-amber-100 shadow-[0_12px_30px_rgba(245,158,11,0.28)]",
    badgeClass: "bg-amber-400 text-slate-950",
  },
} as const;

export default function VaigyanikUnclePage() {
  const [showSplash, setShowSplash] = useState(true);
  const [splashProgress, setSplashProgress] = useState(0);
  const [splashReady, setSplashReady] = useState(false);
  const [splashFailed, setSplashFailed] = useState(false);
  const [isFirstLoaderLaunch, setIsFirstLoaderLaunch] = useState(true);

  useEffect(() => {
    try {
      setIsFirstLoaderLaunch(window.localStorage.getItem(LOADER_SEEN_STORAGE_KEY) !== "1");
    } catch {
      setIsFirstLoaderLaunch(true);
    }
  }, []);

  const {
    started,
    characterId,
    category,
    difficulty,
    roundQuestions,
    currentIdx,
    score,
    streak,
    selectedOption,
    lastWrongOption,
    hadWrongOnCurrent,
    highlightedOptionIdx,
    revealedOptionCount,
    isBusy,
    phase,
    isFinished,
    activeLevel,
    lastEarnedStars,
    superStreakBanner,
    prankUnlocked,
    subtitle,
    topicProp,
    screenShake,
    voiceMuted,
    bgmMuted,
    setLang: setStoreLang,
    setCharacterId,
    setCategory,
    setDifficulty,
    hydrateFromStorage,
    resumeSavedRound,
    startGame,
    startLevel,
    exitToMenu,
    restartRound,
    selectOption,
    skipToNext,
    replayQuestion,
    triggerPrankReward,
    syncInteractiveTally,
    celebrateInteractiveCount,
    toggleVoiceMute,
    toggleBgmMute,
  } = useGameStore();
  useEffect(() => {
    let cancelled = false;
    let settled = false;
    const bornAt = Date.now();
    let minimumTimer: number | null = null;

    const timeout = window.setTimeout(() => {
      if (cancelled || settled) return;
      settled = true;
      setSplashFailed(true);
    }, 10000);

    const fontTask =
      typeof document !== "undefined" && document.fonts?.ready
        ? document.fonts.ready.then(() => {
            if (!cancelled) setSplashProgress((current) => Math.max(current, 0.18));
          })
        : Promise.resolve();

    const modelUrl = getCharacterProfile(characterId).originalModelUrl;
    const modelTask = sharedAssetManager
      .load(modelUrl, (modelProgress) => {
        if (!cancelled) {
          setSplashProgress(0.18 + 0.82 * Math.min(1, Math.max(0, modelProgress)));
        }
      })
      .then(() => undefined)
      .catch(() => {
        throw new Error("Character asset could not be loaded");
      });

    void Promise.all([fontTask, modelTask])
      .then(() => {
        if (cancelled || settled) return;
        settled = true;
        window.clearTimeout(timeout);
        setSplashProgress(1);
        const remainingMinimum = isFirstLoaderLaunch
          ? Math.max(0, 5000 - (Date.now() - bornAt))
          : 0;
        minimumTimer = window.setTimeout(() => {
          if (!cancelled) setSplashReady(true);
        }, remainingMinimum);
      })
      .catch(() => {
        if (cancelled) return;
        settled = true;
        window.clearTimeout(timeout);
        setSplashFailed(true);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      if (minimumTimer) window.clearTimeout(minimumTimer);
    };
  }, [characterId, isFirstLoaderLaunch]);

  const reducedMotion = useReducedMotion();
  const [lang, setLang] = useState<AppLanguage>("hi");
  const [slateOpen, setSlateOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [bugReportOpen, setBugReportOpen] = useState(false);
  const [teachState, setTeachState] = useState<TeachState | null>(null);
  const teachCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrongAttemptsRef = useRef<{ qId: number | null; count: number; autoOpened: boolean }>({
    qId: null,
    count: 0,
    autoOpened: false,
  });
  const [audioStatus, setAudioStatus] = useState<AudioStatusSnapshot>(() =>
    audioEngine.getPlaybackState()
  );

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === "en" || saved === "hi") {
        setLang(saved);
        setStoreLang(saved);
      }
      const savedDiff = window.localStorage.getItem("teacher_app_diff_v1");
      if (savedDiff === "easy" || savedDiff === "medium" || savedDiff === "hard") {
        setDifficulty(savedDiff);
      }
    } catch {
      // Ignore storage read errors
    }
  }, [setDifficulty]);

  const changeLanguage = (next: AppLanguage) => {
    setLang(next);
    setStoreLang(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  };

  const [childName, setChildName] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [canResume, setCanResume] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  useEffect(() => {
    setChildName(getSavedChildName());
  }, []);

  useEffect(() => {
    return audioEngine.subscribeStatus(setAudioStatus);
  }, []);

  useEffect(() => {
    hydrateFromStorage();
    try {
      const savedChar = window.localStorage.getItem("teacher_app_char_v1") as typeof characterId | null;
      if (savedChar && ["scientist", "aryabhata", "danda_sir", "meethi_madam", "gappu_robot", "guddi", "sheru"].includes(savedChar)) {
        setCharacterId(savedChar);
      }
      const savedCat = window.localStorage.getItem("teacher_app_cat_v1") as SubjectCategory | null;
      if (savedCat && ["all", "math", "english", "hindi", "science", "colors"].includes(savedCat)) {
        setCategory(savedCat);
      }
      // After reload mid-game, show one big "Continue / आगे खेलें" button so a user tap unlocks audio cleanly!
      const savedScreen = window.localStorage.getItem("teacher_app_screen_v1");
      if (savedScreen === "play") {
        setCanResume(true);
      } else if (savedScreen === "map") {
        setMapOpen(true);
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
    const onPopState = () => {
      const curState = useGameStore.getState();
      if (curState.started) {
        if (curState.activeLevel) {
          // Android Back inside a level: Quiz -> Map
          try {
            window.localStorage.setItem("teacher_app_screen_v1", "map");
          } catch {}
          exitToMenu();
          setMapOpen(true);
        } else {
          try {
            window.localStorage.setItem("teacher_app_screen_v1", "start");
          } catch {}
          exitToMenu();
          setMapOpen(false);
        }
      } else {
        // Android Back from Map -> Start Screen
        audioEngine.stopVoice();
        try {
          window.localStorage.setItem("teacher_app_screen_v1", "start");
        } catch {}
        setMapOpen(false);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrateFromStorage]);

  const handlePlay = () => {
    setCanResume(false);
    setMapOpen(false);
    try {
      window.localStorage.setItem("teacher_app_screen_v1", "play");
      window.history.pushState({ screen: "play" }, "");
    } catch {}
    void startGame();
  };

  const handleOpenLevels = () => {
    audioEngine.stopVoice();
    setMapOpen(true);
    try {
      window.localStorage.setItem("teacher_app_screen_v1", "map");
      window.history.pushState({ screen: "map" }, "");
    } catch {}
  };

  const handleBackFromMap = () => {
    audioEngine.stopVoice();
    setMapOpen(false);
    try {
      window.localStorage.setItem("teacher_app_screen_v1", "start");
    } catch {}
  };

  const handleSelectLevel = (level: LevelDef) => {
    setCanResume(false);
    setMapOpen(false);
    try {
      window.localStorage.setItem("teacher_app_screen_v1", "play");
      window.history.pushState({ screen: "play" }, "");
    } catch {}
    void startLevel(level);
  };

  const handleResume = () => {
    setCanResume(false);
    setMapOpen(false);
    try {
      window.localStorage.setItem("teacher_app_screen_v1", "play");
      window.history.pushState({ screen: "play" }, "");
    } catch {}
    void resumeSavedRound();
  };

  const handleExitToMenu = () => {
    setCanResume(false);
    setMapOpen(false);
    try {
      window.localStorage.setItem("teacher_app_screen_v1", "start");
    } catch {}
    exitToMenu();
  };

  const handleExitToMap = () => {
    setCanResume(false);
    try {
      window.localStorage.setItem("teacher_app_screen_v1", "map");
    } catch {}
    exitToMenu();
    setMapOpen(true);
  };

  // Start-screen fast prefetch: pre-parse active teacher GLB using single source of truth MODEL_URLS,
  // warm 3D chunk, and load ONLY the tiny active audio shard (~106-184 KB)!
  useEffect(() => {
    if (started || !hydrated) return;
    const activeUrl = getCharacterProfile(characterId).originalModelUrl;
    const introId =
      characterId === "sheru"
        ? lang === "en" ? "en_sheru_welcome" : "sheru_welcome_1"
        : characterId === "gappu_robot"
          ? lang === "en" ? "en_gappu_robot_intro" : "pick_gappu_robot_hi"
          : characterId === "danda_sir"
            ? lang === "en" ? "en_danda_sir_welcome" : "danda_welcome_1"
            : characterId === "aryabhata"
              ? lang === "en" ? "en_aryabhata_welcome" : "intro_aryabhata"
              : characterId === "meethi_madam" || characterId === "guddi"
                ? lang === "en" ? "en_meethi_madam_welcome" : "meethi_welcome_1"
                : lang === "en" ? "en_scientist_welcome" : "intro";
    const coreReactionIds =
      characterId === "sheru"
        ? lang === "en"
          ? [introId, "en_sheru_happy_1", "en_sheru_wrong_1"]
          : [introId, "sheru_happy_1", "sheru_wrong_1"]
        : characterId === "meethi_madam" || characterId === "guddi"
          ? lang === "en"
            ? [introId, "en_meethi_madam_ok_1", "en_meethi_madam_wrong_1"]
            : [introId, "meethi_correct_1", "meethi_wrong_1"]
          : lang === "en"
            ? [introId, "en_scientist_ok_1", "en_scientist_wrong_1"]
            : [introId, "happy_1", "happy_2", "angry_1"];
    const prof = detectDeviceProfile();
    const tid = window.setTimeout(() => {
      void sharedAssetManager.preloadAndParse(activeUrl);
      if (!prof.saveData) {
        void import("@/components/LabScene3D");
        void audioEngine.loadShard(characterId, lang).then(() => {
          void audioEngine.prefetchClipIds(coreReactionIds);
        });
        if (characterId === "scientist") {
          void sharedAssetManager.preloadAndParse("/models/lab.glb");
        }
      }
    }, 80);
    return () => window.clearTimeout(tid);
  }, [started, hydrated, characterId, lang]);

  const currentQ = roundQuestions[currentIdx];
  const canInteractiveCount = currentQ ? canUseCountTray(currentQ.a, currentQ.b) : false;

  const openCountTray = (aVal: number, bVal: number) => {
    if (!canUseCountTray(aVal, bVal)) return;
    if (teachCloseTimerRef.current) {
      clearTimeout(teachCloseTimerRef.current);
      teachCloseTimerRef.current = null;
    }
    setTeachState(createTeachState(aVal, bVal));
    syncInteractiveTally(
      {
        visible: true,
        a: aVal,
        b: bVal,
        drawnA: 0,
        drawnB: 0,
        showPlus: false,
        activeStickIndex: null,
        answer: aVal + bVal,
      },
      lang === "hi" ? "चलो, एक-एक सेब छूकर गिनो!" : "Tap each apple to count together!"
    );
  };

  const closeCountTray = () => {
    if (teachCloseTimerRef.current) {
      clearTimeout(teachCloseTimerRef.current);
      teachCloseTimerRef.current = null;
    }
    setTeachState(null);
    syncInteractiveTally({ visible: false, activeStickIndex: null });
  };

  const handleCountTrayTap = (idx: number) => {
    if (!teachState) return;
    const next = tapApple(teachState, idx);
    if (next === teachState) return;
    setTeachState(next);
    const prog = getTeachBoardProgress(next);
    const isFemale = characterId === "meethi_madam" || characterId === "guddi";
    const cid = isFemale
      ? lang === "en"
        ? `en_mcount_${prog.totalCounted}`
        : `mcount_${prog.totalCounted}`
      : lang === "en"
        ? `en_count_${prog.totalCounted}`
        : `count_${prog.totalCounted}`;
    audioEngine.unlockAudio();
    audioEngine.stopVoice();
    void audioEngine.playClip(cid);

    syncInteractiveTally(
      {
        visible: true,
        a: next.a,
        b: next.b,
        drawnA: prog.drawnA,
        drawnB: prog.drawnB,
        showPlus: prog.showPlus,
        activeStickIndex: prog.activeStickIndex,
        answer: next.a + next.b,
      },
      lang === "hi" ? `गिनती: ${prog.totalCounted}` : `Count: ${prog.totalCounted}`
    );

    if (isTeachDone(next)) {
      celebrateInteractiveCount(
        lang === "hi" ? "शाबाश! अब सही जवाब चुनो!" : "Awesome! Now pick the right answer!"
      );
      if (teachCloseTimerRef.current) clearTimeout(teachCloseTimerRef.current);
      teachCloseTimerRef.current = setTimeout(() => {
        setTeachState(null);
        teachCloseTimerRef.current = null;
      }, 900);
    }
  };

  // Reset in-scene CountTray whenever question changes or round ends
  useEffect(() => {
    const qId = currentQ?.id ?? null;
    if (wrongAttemptsRef.current.qId !== qId) {
      wrongAttemptsRef.current = { qId, count: 0, autoOpened: false };
      setTeachState(null);
    }
  }, [currentQ?.id]);

  useEffect(() => {
    return () => {
      if (teachCloseTimerRef.current) clearTimeout(teachCloseTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!started || !currentQ || !lastWrongOption || phase !== "explaining") return;
    if (wrongAttemptsRef.current.qId !== currentQ.id) {
      wrongAttemptsRef.current = { qId: currentQ.id, count: 1, autoOpened: false };
    } else {
      wrongAttemptsRef.current.count += 1;
    }
  }, [started, currentQ, lastWrongOption, phase]);

  // Auto-slide in the live 3D CountTray right after a child misses a small addition question (a+b <= 10)
  useEffect(() => {
    if (
      !started ||
      !currentQ ||
      teachState !== null ||
      phase !== "asking" ||
      isBusy ||
      !hadWrongOnCurrent ||
      !canUseCountTray(currentQ.a, currentQ.b)
    ) {
      return;
    }
    if (wrongAttemptsRef.current.count >= 1 && !wrongAttemptsRef.current.autoOpened) {
      wrongAttemptsRef.current.autoOpened = true;
      openCountTray(currentQ.a!, currentQ.b!);
    }
  }, [started, currentQ, teachState, phase, isBusy, hadWrongOnCurrent]);
  const mic = useMicAnswer();

  // Always cancel active mic listening when question changes or teacher starts speaking
  useEffect(() => {
    mic.cancelMic();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQ?.id, phase]);

  // Auto-activate microphone ONLY after explicit user permission (micConn === "connected") so popup never fires prematurely!
  useEffect(() => {
    if (
      !started ||
      isFinished ||
      !currentQ ||
      !mic.micEnabled ||
      mic.micConn !== "connected" ||
      isBusy ||
      phase !== "asking" ||
      revealedOptionCount < currentQ.options.length ||
      selectedOption === currentQ.answer
    ) {
      return;
    }
    const tid = window.setTimeout(() => {
      void mic.listenOnce({
        options: currentQ.options,
        optionsEn: currentQ.optionsEn,
        correctAnswer: currentQ.answer,
        lang,
        onPick: (opt) => selectOption(opt),
      });
    }, 250);
    return () => window.clearTimeout(tid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, isFinished, currentQ?.id, mic.micEnabled, mic.micConn, isBusy, phase, revealedOptionCount, lang]);

  const handleSelectCategory = (cat: SubjectCategory) => {
    setCategory(cat);
    try {
      window.localStorage.setItem("teacher_app_cat_v1", cat);
    } catch {}
  };

  const handleSelectTeacher = (id: typeof characterId) => {
    setCharacterId(id);
    try {
      window.localStorage.setItem("teacher_app_char_v1", id);
    } catch {}
  };

  const handleSelectDifficulty = (diff: DifficultyLevel) => {
    setDifficulty(diff);
    try {
      window.localStorage.setItem("teacher_app_diff_v1", diff);
    } catch {}
  };

  // Auto-repeat question ONLY when child is truly silent for 15s (NEVER interrupt while mic is listening/child is trying to speak!)
  useEffect(() => {
    if (
      !started ||
      isFinished ||
      phase !== "asking" ||
      isBusy ||
      !currentQ ||
      mic.micState === "listening" ||
      mic.micState === "checking"
    ) {
      return;
    }
    let repeatedOnce = false;
    const inactivityTimer = window.setTimeout(() => {
      if (!repeatedOnce && mic.micState !== "listening" && mic.micState !== "checking") {
        repeatedOnce = true;
        void replayQuestion();
      }
    }, 15000);

    const onReturn = () => {
      if (document.visibilityState === "visible" && mic.micState !== "listening") {
        void replayQuestion();
      }
    };
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      window.clearTimeout(inactivityTimer);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [started, isFinished, phase, isBusy, currentQ, replayQuestion, mic.micState, mic.lastHeard]);
  const totalQuestions = Math.max(1, roundQuestions.length);
  const progressPct = Math.min(
    100,
    Math.round(((isFinished ? totalQuestions : currentIdx + 1) / totalQuestions) * 100)
  );
  const accuracyPct = Math.round((score / totalQuestions) * 100);
  const starCount = accuracyPct >= 80 ? 3 : accuracyPct >= 50 ? 2 : 1;
  const activeTeacher = TEACHER_META[characterId];

  // Wait for client hydration with a clean matching backdrop so only ONE NanheGuruLoader ever mounts.
  if (!hydrated) {
    return <div className="fixed inset-0 bg-[#0c1220]" aria-hidden="true" />;
  }

  const renderSharedModals = () => {
    const wp = loadWorldProgress();
    const achCtx = buildAchievementContext(wp);
    const prof = loadChildProfile("p1", difficulty === "easy" ? "3-4" : difficulty === "hard" ? "7-8" : "5-6");
    const recentBadges = ACHIEVEMENTS.filter((a) => a.isUnlocked(achCtx))
      .slice(-3)
      .map(({ titleHi, titleEn }) => ({ titleHi, titleEn }));
    const activeScreen = slateOpen ? "slate" : !started && mapOpen ? "map" : !started ? "start" : "quiz";
    const activeQuestionId = started ? (roundQuestions[currentIdx]?.id ?? null) : null;
    return (
      <>
        <ParentReportCard
          open={reportOpen}
          lang={lang}
          profile={{ ...prof, nickname: childName.trim() || prof.nickname }}
          stars={getTotalStarsEarned(wp)}
          levelsCompleted={achCtx.completedCount}
          daysPractised={Math.max(1, Object.keys(prof.days).length)}
          recentBadges={recentBadges}
          onClose={() => setReportOpen(false)}
          onOpenBugReport={() => {
            setReportOpen(false);
            setBugReportOpen(true);
          }}
        />
        <BugReportModal
          open={bugReportOpen}
          lang={lang}
          teacher={characterId}
          questionId={activeQuestionId}
          screen={activeScreen}
          onClose={() => setBugReportOpen(false)}
        />
      </>
    );
  };

  // ==================== DEDICATED FULL-PAGE WRITING / SULEKH SCREEN (zero bleed-through, 3D paused!) ====================
  if (slateOpen) {
    const prof = loadChildProfile("p1", difficulty === "easy" ? "3-4" : difficulty === "hard" ? "7-8" : "5-6");
    return (
      <WritingSlateModal
        open={true}
        lang={lang}
        ageBand={prof.band}
        characterId={characterId}
        teacherName={lang === "hi" ? activeTeacher.name : activeTeacher.nameEn}
        onMastered={(glyphId) => {
          const cur = loadChildProfile("p1", prof.band);
          saveChildProfile(
            recordAdaptiveAnswer(
              cur,
              { itemId: `slate:${glyphId}`, skillId: "writing", firstTryUnhinted: true, wasDueReview: false },
              getLocalDayNumber()
            )
          );
        }}
        onNeedsRetry={(glyphId) => {
          const cur = loadChildProfile("p1", prof.band);
          saveChildProfile(
            recordAdaptiveAnswer(
              cur,
              { itemId: `slate:${glyphId}`, skillId: "writing", firstTryUnhinted: false, wasDueReview: false },
              getLocalDayNumber()
            )
          );
        }}
        onClose={() => setSlateOpen(false)}
      />
    );
  }

  // ==================== LEVEL MAP SCREEN (3D rendering 100% paused!) ====================
  if (!started && mapOpen) {
    return (
      <>
        <LevelMap
          lang={lang}
          difficulty={difficulty}
          initialWorld={activeLevel?.worldNumber}
          initialChapter={activeLevel?.chapterNumber}
          onBack={handleBackFromMap}
          onSelectLevel={handleSelectLevel}
          onOpenReport={() => setReportOpen(true)}
        />
        {renderSharedModals()}
      </>
    );
  }

  // ==================== FULL-SCREEN MOBILE-FIRST START / SELECTION SCREEN ====================
  if (!started) {
    return (
      <>
        <StartScreen
          lang={lang}
          onChangeLang={changeLanguage}
          characterId={characterId}
          onSelectTeacher={handleSelectTeacher}
          category={category}
          onSelectCategory={handleSelectCategory}
          difficulty={difficulty}
          onSelectDifficulty={handleSelectDifficulty}
          childName={childName}
          onChangeChildName={setChildName}
          micEnabled={mic.micEnabled}
          onToggleMic={mic.setMicEnabled}
          hasMicConsent={mic.hasParentConsent}
          consentOpen={mic.consentOpen}
          onCloseConsent={() => mic.setConsentOpen(false)}
          onGrantConsent={mic.grantParentConsent}
          onPlay={handlePlay}
          onOpenLevels={handleOpenLevels}
          onOpenSlate={() => setSlateOpen(true)}
          onOpenReport={() => setReportOpen(true)}
          onOpenBugReport={() => setBugReportOpen(true)}
          canResume={canResume}
          onResume={handleResume}
        />
        {showSplash && (
          <NanheGuruLoader
            progress={splashProgress}
            ready={splashReady}
            lang={lang}
            failed={splashFailed}
            firstLaunch={isFirstLoaderLaunch}
            onDone={() => {
              try {
                window.localStorage.setItem(LOADER_SEEN_STORAGE_KEY, "1");
              } catch {}
              setShowSplash(false);
            }}
            onRetry={() => window.location.reload()}
          />
        )}
        {renderSharedModals()}
      </>
    );
  }

  // ==================== UNIVERSAL ADAPTIVE GAME SCREEN ====================
  return (
    <motion.div
      animate={
        screenShake
          ? { x: [0, -10, 10, -7, 7, -3, 3, 0], y: [0, 4, -4, 3, -3, 0] }
          : { x: 0, y: 0 }
      }
      transition={{ duration: 0.45 }}
      className="lab-app-shell select-none"
    >
      {/* Fluid Container-Aware Header */}
      <header className="lab-header">
        <div className="lab-header-inner">
          <div className="flex min-w-0 items-center gap-[clamp(4px,1vw,14px)] overflow-hidden">
            <button
              type="button"
              onClick={activeLevel ? handleExitToMap : handleExitToMenu}
              aria-label={
                activeLevel
                  ? lang === "hi" ? "मैप" : "Map"
                  : lang === "hi" ? "मेनू" : "Menu"
              }
              className="header-back-btn inline-flex shrink-0 items-center gap-1 border border-white/12 bg-white/[0.06] hover:bg-white/[0.12] text-slate-100"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden min-[390px]:inline">
                {activeLevel
                  ? lang === "hi" ? "मैप" : "Map"
                  : lang === "hi" ? "मेनू" : "Menu"}
              </span>
            </button>

            {activeLevel && (
              <span className="inline-flex shrink-0 items-center rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-black text-emerald-200 whitespace-nowrap">
                <span className="min-[440px]:hidden">L{activeLevel.globalNumber ?? activeLevel.levelNumber}</span>
                <span className="hidden min-[440px]:inline">
                  {lang === "hi"
                    ? `लेवल ${activeLevel.globalNumber ?? activeLevel.levelNumber}`
                    : `Level ${activeLevel.globalNumber ?? activeLevel.levelNumber}`}
                </span>
              </span>
            )}

            <span className="header-teacher-name">
              {lang === "hi" ? activeTeacher.name : activeTeacher.nameEn}
            </span>

            <div className="header-stats shrink-0">
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-gradient-to-r from-amber-400/20 to-yellow-500/15 px-2 py-0.5 text-amber-300 shadow-sm">
                <Award className="h-3.5 w-3.5 stroke-[2.4] text-amber-300 shrink-0" aria-hidden="true" />
                <span className="font-extrabold tabular-nums">{score}</span>
              </span>
              {streak >= 2 && (
                <motion.span
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="header-streak inline-flex items-center gap-1"
                >
                  <Flame className="h-3.5 w-3.5 text-orange-400 fill-orange-400" aria-hidden="true" />
                  <span>{lang === "hi" ? `${streak} लगातार` : `${streak} streak`}</span>
                </motion.span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-[clamp(4px,0.9vw,10px)]">
            {/* Clickable Cartoon Voice VU Meter (shows disconnected/connected + taps to request permission & resolve!) */}
            {mic.micEnabled && (
              <button
                type="button"
                onClick={() => void mic.connectMic(lang)}
                aria-label={
                  mic.micConn === "connected"
                    ? lang === "hi" ? "माइक जुड़ा है" : "Mic connected"
                    : lang === "hi" ? "माइक डिस्कनेक्ट है — जोड़ने के लिए टैप करें" : "Mic disconnected — tap to connect"
                }
                title={
                  mic.micState === "listening"
                    ? mic.lastHeard
                      ? `${lang === "hi" ? "सुना" : "Heard"}: ${mic.lastHeard}`
                      : lang === "hi" ? "माइक सुन रहा है..." : "Mic is listening..."
                    : mic.micConn === "connected"
                      ? lang === "hi" ? "माइक जुड़ा है" : "Mic connected"
                      : lang === "hi" ? "माइक जोड़ने के लिए टैप करें" : "Tap to connect mic"
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 transition-all cursor-pointer ${
                  mic.micState === "listening"
                    ? "border-emerald-300/80 bg-emerald-500/25 shadow-[0_0_14px_rgba(16,185,129,0.5)]"
                    : mic.micConn === "denied" || mic.micConn === "offline"
                      ? "border-rose-400/70 bg-rose-500/20"
                      : mic.micConn === "connected"
                        ? "border-emerald-400/45 bg-emerald-950/60"
                        : "border-amber-400/50 bg-amber-500/15"
                }`}
              >
                {/* Tiny smiling/sleeping cartoon mic buddy */}
                <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                  <rect
                    x="7"
                    y="2.5"
                    width="10"
                    height="13"
                    rx="5"
                    fill={
                      mic.micState === "listening"
                        ? "#34d399"
                        : mic.micConn === "denied" || mic.micConn === "offline"
                          ? "#fb7185"
                          : mic.micConn === "connected"
                            ? "#38bdf8"
                            : "#fbbf24"
                    }
                    stroke="#0f172a"
                    strokeWidth="1.4"
                  />
                  <circle cx="10.2" cy="7.5" r="1" fill="#0f172a" />
                  <circle cx="13.8" cy="7.5" r="1" fill="#0f172a" />
                  <path
                    d={
                      mic.micConn === "denied" || mic.micConn === "offline"
                        ? "M10.2 12 Q12 10.4 13.8 12"
                        : "M10.2 10.6 Q12 12.2 13.8 10.6"
                    }
                    fill="none"
                    stroke="#0f172a"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                  />
                  <path d="M5 11.5 A7 7 0 0 0 19 11.5" fill="none" stroke="#e2e8f0" strokeWidth="1.6" strokeLinecap="round" />
                  <line x1="12" y1="18.5" x2="12" y2="21.5" stroke="#e2e8f0" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                {/* 5 colorful live VU bars or compact Disconnected badge (icon-only on phones <640px so NEVER overlaps!) */}
                {mic.micConn !== "connected" && mic.micState !== "listening" ? (
                  <span className="hidden sm:inline text-[10px] font-black text-amber-200 whitespace-nowrap">
                    {mic.micConn === "offline"
                      ? lang === "hi" ? "ऑफ़लाइन" : "Offline"
                      : mic.micConn === "denied"
                        ? lang === "hi" ? "बंद · टैप करें" : "Blocked"
                        : lang === "hi" ? "जोड़ें" : "Connect"}
                  </span>
                ) : (
                  <div className="flex h-4 items-end gap-[2.5px]">
                    {[
                      { w: 0.55, color: "bg-emerald-400" },
                      { w: 0.85, color: "bg-sky-400" },
                      { w: 1.0, color: "bg-amber-300" },
                      { w: 0.8, color: "bg-pink-400" },
                      { w: 0.5, color: "bg-violet-400" },
                    ].map((bar, bi) => {
                      const active = mic.micState === "listening";
                      const pct = active
                        ? Math.max(22, Math.min(100, Math.round((0.18 + mic.micLevel * 0.95) * bar.w * 100)))
                        : 22;
                      return (
                        <span
                          key={bi}
                          style={{ height: `${pct}%` }}
                          className={`w-[3px] rounded-full transition-[height] duration-75 ${
                            active ? bar.color : "bg-emerald-400/55"
                          }`}
                        />
                      );
                    })}
                  </div>
                )}
                {mic.micState === "listening" && mic.lastHeard && (
                  <span className="hidden sm:inline max-w-[76px] truncate text-[10px] font-extrabold text-emerald-200">
                    {mic.lastHeard}
                  </span>
                )}
              </button>
            )}
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center rounded-full border border-white/15 bg-slate-950/70 p-0.5 text-[11px] font-extrabold"
            >
              <button
                type="button"
                onClick={() => changeLanguage("hi")}
                className={`rounded-full px-2 py-1 transition ${
                  lang === "hi"
                    ? "bg-amber-400 text-slate-950 shadow-sm"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                हिं
              </button>
              <button
                type="button"
                onClick={() => changeLanguage("en")}
                className={`rounded-full px-2 py-1 transition ${
                  lang === "en"
                    ? "bg-amber-400 text-slate-950 shadow-sm"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                EN
              </button>
            </div>
            <button
              type="button"
              onClick={toggleReducedMotion}
              aria-pressed={reducedMotion}
              aria-label={reducedMotion ? "पूरा एनिमेशन चालू करें" : "कम एनिमेशन मोड चालू करें"}
              title={reducedMotion ? "कम एनिमेशन चालू है" : "कम एनिमेशन मोड"}
              className={`header-icon-btn inline-flex items-center justify-center border ${
                reducedMotion
                  ? "bg-amber-400/25 border-amber-300/60 text-amber-100"
                  : "bg-white/[0.06] hover:bg-white/[0.12] border-white/12 text-slate-100"
              }`}
            >
              {reducedMotion ? <Leaf className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={toggleVoiceMute}
              aria-label={voiceMuted ? "आवाज़ चालू करें" : "आवाज़ बंद करें"}
              className={`header-icon-btn inline-flex items-center justify-center border ${
                voiceMuted
                  ? "bg-rose-500/20 border-rose-300/40 text-rose-100"
                  : "bg-white/[0.06] hover:bg-white/[0.12] border-white/12 text-slate-100"
              }`}
            >
              {voiceMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Thin Animated Round Progress Track */}
      <div
        role="progressbar"
        aria-valuenow={progressPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="राउंड प्रगति"
        className="z-20 h-[3px] w-full shrink-0 bg-white/10"
      >
        <div
          className="h-full bg-gradient-to-r from-amber-400 via-emerald-400 to-sky-400 transition-[width] duration-300 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Full-Screen Single-Classroom Mode rolled out globally for ALL teachers */}
      <main className="relative flex-1 min-h-0 w-full overflow-hidden">
          {/* Full-screen 3D Classroom Stage */}
          <div className="absolute inset-0">
            <LabScene3D />
          </div>

          {/* Top-Center Classroom Blackboard (Question + Listen + Next ONLY after solved) */}
          {!isFinished && currentQ && (
            <div className="pointer-events-none absolute inset-x-0 top-2 sm:top-3 z-20 flex flex-col items-center gap-1.5 px-3">
              <div className="pointer-events-auto w-full max-w-2xl rounded-2xl border-[3px] border-amber-600/90 bg-emerald-950/92 px-3.5 py-2 sm:px-5 sm:py-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.45)] backdrop-blur-sm">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-col min-w-0 w-full">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {currentQ.colorSwatch && phase === "solved" && (
                        <span
                          aria-label="Color preview"
                          className="h-8 w-8 shrink-0 rounded-full border-2 border-white/90 shadow-md"
                          style={{ backgroundColor: currentQ.colorSwatch }}
                        />
                      )}
                      <h2 className="text-[clamp(0.98rem,3.4vw,1.38rem)] font-black leading-snug text-amber-50 drop-shadow-sm">
                        {lang === "en"
                          ? (currentQ.promptEn ?? currentQ.prompt)
                          : currentQ.prompt.replace(/से क्या होता है\?/g, "से कौन-सी चीज़ है?")}
                      </h2>
                    </div>
                    {subtitle && subtitle !== currentQ.prompt && subtitle !== currentQ.promptEn && (
                      <p className="mt-0.5 line-clamp-2 text-[clamp(0.74rem,2.1vw,0.88rem)] font-bold leading-snug text-amber-200/90">
                        {subtitle}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.unlockAudio();
                        void replayQuestion();
                      }}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-extrabold ${
                        audioStatus.status === "error"
                          ? "border-amber-300 bg-amber-400 text-slate-950 animate-pulse"
                          : "border-emerald-300/40 bg-emerald-800/80 text-emerald-50 hover:bg-emerald-700/90"
                      }`}
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {audioStatus.status === "error"
                          ? lang === "hi" ? "टैप कर सुनें" : "Tap to hear"
                          : lang === "hi" ? "सुनो" : "Listen"}
                      </span>
                    </button>
                    {mic.micEnabled && (
                      <button
                        type="button"
                        disabled={isBusy || phase === "solved" || revealedOptionCount < currentQ.options.length}
                        onClick={() => {
                          if (mic.micState === "listening") {
                            mic.cancelMic();
                            return;
                          }
                          void mic.listenOnce({
                            options: currentQ.options,
                            optionsEn: currentQ.optionsEn,
                            correctAnswer: currentQ.answer,
                            lang,
                            onPick: (opt) => selectOption(opt),
                          });
                        }}
                        title={lang === "hi" ? "बोलकर जवाब दें" : "Answer by voice"}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-extrabold transition ${
                          mic.micState === "listening"
                            ? "border-emerald-300 bg-emerald-600 text-white shadow-[0_0_12px_rgba(16,185,129,0.65)]"
                            : "border-sky-300/40 bg-sky-800/80 text-sky-50 hover:bg-sky-700/90 disabled:opacity-45"
                        }`}
                      >
                        <Mic
                          className={`h-3.5 w-3.5 ${mic.micState === "listening" ? "animate-pulse" : ""}`}
                          aria-hidden="true"
                        />
                        <span>
                          {mic.micState === "listening"
                            ? lang === "hi" ? "सुन रहा..." : "Listening..."
                            : mic.micState === "checking"
                              ? lang === "hi" ? "जाँच..." : "Checking..."
                              : lang === "hi" ? "बोलो" : "Speak"}
                        </span>
                      </button>
                    )}
                    {canInteractiveCount && phase !== "solved" && (
                      <button
                        type="button"
                        onClick={() => {
                          if (teachState) {
                            closeCountTray();
                          } else if (currentQ.a !== undefined && currentQ.b !== undefined) {
                            openCountTray(currentQ.a, currentQ.b);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-amber-300/60 bg-amber-400/20 px-2.5 py-1 text-xs font-extrabold text-amber-100 hover:bg-amber-400/30 cursor-pointer"
                      >
                        <span aria-hidden="true">🍎</span>
                        <span>{teachState ? (lang === "hi" ? "विकल्प" : "Choices") : (lang === "hi" ? "गिनें" : "Count")}</span>
                      </button>
                    )}
                    {phase === "solved" && (
                      <button
                        type="button"
                        onClick={skipToNext}
                        className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-400 px-3 py-1 text-xs font-black text-slate-950 shadow-md hover:bg-amber-300"
                      >
                        <span>{lang === "hi" ? "अगला" : "Next"}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
              {/* Compact 1-tap Interactive CountTray pill after a wrong Math answer (hidden once tray is open or a+b > 10) */}
              {hadWrongOnCurrent &&
                !teachState &&
                phase !== "solved" &&
                canInteractiveCount && (
                  <button
                    type="button"
                    onClick={() => openCountTray(currentQ.a!, currentQ.b!)}
                    className="pointer-events-auto inline-flex items-center gap-2 rounded-full border-2 border-amber-300 bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 px-4 py-1.5 text-xs sm:text-sm font-black text-slate-950 shadow-[0_6px_22px_rgba(251,191,36,0.45)] hover:brightness-105 cursor-pointer"
                  >
                    <span aria-hidden="true">🍎</span>
                    <span>
                      {lang === "hi"
                        ? "सेब छूकर खुद गिनें →"
                        : "Tap Apples to Count →"}
                    </span>
                  </button>
                )}
            </div>
          )}

          {/* 2-Second Alive Wrong-Card Animation beside Meethi Madam's ear (e.g. Clock "टिक-टिक!") */}
          <AnimatePresence>
            {phase === "explaining" && lastWrongOption && !currentQ?.a && (
              <motion.div
                key={`alive-${lastWrongOption}`}
                initial={{ scale: 0.2, y: 90, opacity: 0, rotate: -18 }}
                animate={{
                  scale: [0.3, 1.18, 1.04, 1.12, 1.0],
                  y: [90, -10, 0, -8, 0],
                  rotate: [-16, 14, -12, 10, 0],
                  opacity: 1,
                }}
                exit={{ scale: 0.4, opacity: 0 }}
                transition={{ duration: 1.8, ease: "easeOut" }}
                className="pointer-events-none absolute right-[8%] sm:right-[22%] top-[34%] z-20 flex flex-col items-center gap-1 rounded-3xl border-2 border-amber-300/80 bg-white/95 px-4 py-3 shadow-[0_14px_38px_rgba(0,0,0,0.35)]"
              >
                <span className="rounded-full bg-rose-500 px-2.5 py-0.5 text-xs font-black text-white shadow">
                  {getAliveWrongReaction(lastWrongOption, lang).soundTag}
                </span>
                <OptionArtwork label={lastWrongOption} size={58} />
                <span className="text-sm font-black text-slate-900">
                  {stripOptionEmoji(lastWrongOption)}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom 4 Large Picture Cards — pure CSS visibility/pop (zero stuck opacity, zero faded blinking!) */}
          {!isFinished && currentQ && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-2.5 sm:px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-2">
              {/* 3-Streak Banner & Mischief Reward Buttons docked cleanly above cards (never covering face or blackboard) */}
              {(superStreakBanner || prankUnlocked) && (
                <div className="mb-2 flex flex-col items-center gap-1.5">
                  <AnimatePresence>
                    {superStreakBanner && (
                      <motion.div
                        initial={{ y: 8, scale: 0.9, opacity: 0 }}
                        animate={{ y: 0, scale: 1, opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="rounded-full border border-white/40 bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-1 text-xs font-black text-slate-950 shadow-lg"
                      >
                        अरे वाह, मेरे लड्डू! लगातार 3 सही जवाब!
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <AnimatePresence>
                    {prankUnlocked && (
                      <motion.div
                        initial={{ scale: 0.8, y: 8, opacity: 0 }}
                        animate={{ scale: 1, y: 0, opacity: 1 }}
                        exit={{ scale: 0.8, opacity: 0 }}
                        className="pointer-events-auto flex flex-wrap items-center justify-center gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => triggerPrankReward("balloon")}
                          className="toy-btn rounded-full border-2 border-pink-200 bg-gradient-to-r from-pink-500 to-rose-500 [--toy-shadow:#9d174d] px-3.5 py-1.5 text-xs sm:text-sm font-black text-white shadow-xl cursor-pointer"
                        >
                          {lang === "hi" ? "शरारत: गुब्बारा फोड़ो!" : "Prank: Pop Balloon!"}
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerPrankReward("joker_hat")}
                          className="toy-btn rounded-full border-2 border-amber-200 bg-gradient-to-r from-purple-500 to-indigo-600 [--toy-shadow:#4c1d95] px-3.5 py-1.5 text-xs sm:text-sm font-black text-white shadow-xl cursor-pointer"
                        >
                          {lang === "hi" ? "शरारत: जोकर टोपी!" : "Prank: Joker Hat!"}
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {teachState && phase !== "solved" ? (
                <div className="mx-auto flex w-full justify-center">
                  <CountTray
                    a={teachState.a}
                    b={teachState.b}
                    tapped={teachState.tapped}
                    lang={lang}
                    onTapApple={handleCountTrayTap}
                    onCancel={closeCountTray}
                  />
                </div>
              ) : revealedOptionCount === 0 ? (
                <div className="mx-auto flex max-w-xs items-center justify-center gap-2 rounded-full border border-white/25 bg-slate-950/75 px-4 py-2.5 text-sm font-extrabold text-amber-200 shadow-lg backdrop-blur-sm">
                  <Volume2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
                  <span>{lang === "hi" ? "ध्यान से सुनो..." : "Listen carefully..."}</span>
                </div>
              ) : (
                <div className="pointer-events-auto mx-auto grid w-full max-w-[min(100%,56rem)] grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3">
                  {currentQ.options.map((opt, idx) => {
                    const isRevealed = idx < revealedOptionCount;
                    const isCorrectPicked = selectedOption === opt && opt === currentQ.answer;
                    const isWrongPicked = lastWrongOption === opt;
                    const isSpokenHighlight = highlightedOptionIdx === idx;
                    const allSpoken = revealedOptionCount >= currentQ.options.length;
                    const isColorQuestion =
                      currentQ.category === "colors" ||
                      currentQ.options.filter((o, i) =>
                        Boolean(getColorOptionStyle(`${o} ${currentQ.optionsEn?.[i] ?? ""}`))
                      ).length >= 2;
                    const trueColor = isColorQuestion
                      ? getColorOptionStyle(`${opt} ${currentQ.optionsEn?.[idx] ?? ""}`)
                      : null;
                    const displayRaw = lang === "en" ? (currentQ.optionsEn?.[idx] ?? opt) : opt;
                    const cleanText = stripOptionEmoji(displayRaw);

                    return (
                      <div
                        key={`${currentQ.id}-${idx}`}
                        className={`relative transition-all duration-200 ${
                          !isRevealed
                            ? "opacity-0 scale-90 translate-y-2 pointer-events-none"
                            : isSpokenHighlight
                              ? "opacity-100 scale-105 -translate-y-1.5 z-10"
                              : "opacity-100 scale-100 translate-y-0"
                        }`}
                      >
                        <button
                          type="button"
                          disabled={
                            !isRevealed ||
                            !allSpoken ||
                            selectedOption === currentQ.answer ||
                            phase === "solved" ||
                            phase === "explaining" ||
                            (phase === "guide" && opt !== currentQ.answer)
                          }
                          onClick={() => {
                            mic.cancelMic();
                            selectOption(opt);
                          }}
                          className={`toy-btn flex w-full min-w-0 min-h-[80px] sm:min-h-[90px] flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-2.5 text-center transition-all duration-150 overflow-hidden ${
                            isSpokenHighlight
                              ? "ring-4 ring-yellow-300 shadow-[0_0_28px_rgba(253,224,71,0.95)] brightness-110 cursor-wait "
                              : phase === "guide" && opt === currentQ.answer
                                ? "ring-4 ring-emerald-300 shadow-[0_0_24px_rgba(52,211,153,0.85)] "
                                : phase === "guide" && opt !== currentQ.answer
                                  ? "opacity-40 cursor-not-allowed "
                                  : phase === "explaining"
                                    ? "cursor-wait "
                                    : allSpoken && !isBusy
                                      ? "cursor-pointer "
                                      : "cursor-wait "
                          }${
                            isCorrectPicked
                              ? "bg-gradient-to-b from-emerald-400 to-green-600 [--toy-shadow:#14532d] text-white ring-2 ring-emerald-200"
                              : isWrongPicked
                                ? "bg-gradient-to-b from-rose-500 to-rose-700 [--toy-shadow:#7f1d1d] text-white ring-2 ring-rose-300"
                                : trueColor
                                  ? trueColor.tileClass
                                  : getSemanticOptionTileClass(opt, OPTION_STYLES[idx % OPTION_STYLES.length])
                          }`}
                        >
                          {/^\d+$/.test(cleanText) ||
                          Array.from(cleanText).length === 1 ||
                          /^baby of\b/i.test(currentQ.promptEn ?? currentQ.prompt) ? (
                            <span className="text-[clamp(1.25rem,4.4vw,2rem)] font-black leading-none tracking-tight drop-shadow-sm">
                              {cleanText}
                            </span>
                          ) : (
                            <>
                              <OptionArtwork label={displayRaw} size={42} />
                              <span className="text-[clamp(0.92rem,3vw,1.12rem)] font-black leading-tight">
                                {cleanText}
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Optional Voice Mode status notice (no blocking confirmation popup!) */}
          {(mic.micNotice || mic.micState === "noMatch" || mic.micState === "denied" || mic.micState === "unsupported") && (
            <div className="pointer-events-none absolute left-1/2 top-20 z-30 max-w-[92vw] -translate-x-1/2 rounded-full border border-white/25 bg-slate-950/92 px-4 py-1.5 text-center text-xs font-bold text-amber-200 shadow-lg">
              {mic.micNotice
                ? mic.micNotice
                : mic.micState === "denied"
                  ? lang === "hi" ? "माइक की अनुमति बंद है — बटन दबाकर चुनें।" : "Mic permission denied — please tap an answer."
                  : mic.micState === "unsupported"
                    ? lang === "hi" ? "इस ब्राउज़र में माइक उपलब्ध नहीं — बटन दबाएँ।" : "Voice not supported here — please tap."
                    : lang === "hi"
                      ? "बोलो बेटा, कोशिश करो! दोबारा बोलो या बटन दबाओ।"
                      : "Keep trying! Say it again or tap a button!"}
            </div>
          )}

          {/* DPDP Act Parent Opt-In Modal (Mic is OFF by default; ZERO audio stored) */}
          {mic.consentOpen && (
            <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
              <div className="w-full max-w-sm rounded-3xl border border-sky-400/40 bg-slate-900 p-5 text-center shadow-2xl">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-sky-500/20 text-sky-300">
                  <Mic className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="text-base font-black text-white">
                  {lang === "hi" ? "माता-पिता की अनुमति (वॉइस मोड)" : "Parent Consent (Voice Mode)"}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {lang === "hi"
                    ? "वॉइस मोड पूरी तरह वैकल्पिक है और कोई भी आवाज़ रिकॉर्ड या सेव नहीं की जाती। आप कभी भी केवल बटन टैप करके खेल सकते हैं।"
                    : "Voice Mode is completely optional and zero child audio is ever saved or stored. Children can always play using tap buttons only."}
                </p>
                <div className="mt-4 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => mic.setConsentOpen(false)}
                    className="rounded-full border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
                  >
                    {lang === "hi" ? "अभी नहीं" : "Not now"}
                  </button>
                  <button
                    type="button"
                    onClick={mic.grantParentConsent}
                    className="rounded-full bg-sky-500 px-4 py-2 text-xs font-black text-white shadow hover:bg-sky-400"
                  >
                    {lang === "hi" ? "अनुमति दें" : "Allow Mic"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Round / Level Complete Overlay */}
          {isFinished && (() => {
            const nextLvl = activeLevel ? getNextLevel(activeLevel) : null;
            const displayLvlNum = activeLevel?.globalNumber ?? activeLevel?.levelNumber ?? 1;
            const isPathDone = Boolean(activeLevel && !nextLvl && displayLvlNum >= TOTAL_LEVELS);
            return (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
                <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-3xl border border-amber-300/30 bg-slate-900/95 p-6 text-center shadow-2xl">
                  <Trophy className="h-14 w-14 text-amber-300" aria-hidden="true" />
                  <h2 className="text-2xl font-black text-amber-200">
                    {isPathDone
                      ? lang === "hi"
                        ? "शाबाश! सभी 300 लेवल पूरे!"
                        : "Hooray! All 300 Levels Done!"
                      : activeLevel
                        ? lang === "hi"
                          ? `लेवल ${displayLvlNum} पूरा!`
                          : `Level ${displayLvlNum} Complete!`
                        : lang === "hi"
                          ? "आज बहुत अच्छी कोशिश की!"
                          : "Great effort today!"}
                  </h2>
                  {activeLevel && (
                    <div className="flex items-center justify-center gap-2" aria-label={`${lastEarnedStars} stars`}>
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`h-9 w-9 transition-transform ${
                            s <= lastEarnedStars
                              ? "fill-amber-400 text-amber-400 scale-110"
                              : "fill-slate-800 text-slate-600"
                          }`}
                        />
                      ))}
                    </div>
                  )}
                  <p className="text-base font-bold text-slate-200">
                    {score} / {roundQuestions.length} ({accuracyPct}%)
                  </p>
                  {activeLevel ? (
                    nextLvl ? (
                      <div className="flex w-full flex-col gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleSelectLevel(nextLvl)}
                          className="toy-btn min-h-[50px] w-full rounded-2xl bg-[#10b981] [--toy-shadow:#0f766e] py-3 text-base font-black text-slate-950 cursor-pointer"
                        >
                          {lang === "hi" ? "अगला लेवल →" : "Next Level →"}
                        </button>
                        <div className="grid w-full grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={restartRound}
                            className="toy-btn min-h-[48px] rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 [--toy-shadow:#b45309] py-2.5 text-sm font-black text-slate-950 cursor-pointer"
                          >
                            {lang === "hi" ? "फिर खेलें" : "Replay"}
                          </button>
                          <button
                            type="button"
                            onClick={handleExitToMap}
                            className="toy-btn min-h-[48px] rounded-2xl border border-white/15 bg-white/10 [--toy-shadow:#0f172a] py-2.5 text-sm font-black text-white cursor-pointer"
                          >
                            {lang === "hi" ? "मैप" : "Map"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid w-full grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={handleExitToMap}
                          className="toy-btn min-h-[50px] rounded-2xl bg-[#10b981] [--toy-shadow:#0f766e] py-3 font-black text-slate-950 cursor-pointer"
                        >
                          {lang === "hi" ? "मैप" : "Map"}
                        </button>
                        <button
                          type="button"
                          onClick={restartRound}
                          className="toy-btn min-h-[50px] rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 [--toy-shadow:#b45309] py-3 font-black text-slate-950 cursor-pointer"
                        >
                          {lang === "hi" ? "फिर खेलें" : "Replay"}
                        </button>
                      </div>
                    )
                  ) : (
                    <div className="grid w-full grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={restartRound}
                        className="toy-btn min-h-[50px] rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 [--toy-shadow:#b45309] py-3 font-black text-slate-950 cursor-pointer"
                      >
                        {lang === "hi" ? "फिर खेलें" : "Play Again"}
                      </button>
                      <button
                        type="button"
                        onClick={handleExitToMenu}
                        className="toy-btn min-h-[50px] rounded-2xl border border-white/15 bg-white/10 [--toy-shadow:#0f172a] py-3 font-black text-white cursor-pointer"
                      >
                        {lang === "hi" ? "← मेनू" : "← Menu"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </main>
        {renderSharedModals()}
    </motion.div>
  );
}
