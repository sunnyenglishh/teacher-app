import { create } from "zustand";
import confetti from "canvas-confetti";
import allQuestions from "../../data/questions.json";
import optionAudioMap from "../../data/option_audio_map.json";
import { audioEngine } from "@/lib/audioEngine";

const OPT_AUDIO_MAP = optionAudioMap as Record<string, string>;

export type SubjectCategory = "all" | "math" | "english" | "hindi" | "science";

export interface MathQuestion {
  id: number;
  category: Exclude<SubjectCategory, "all">;
  prompt: string;
  a?: number;
  b?: number;
  options: string[];
  answer: string;
}

export type CharacterId = "scientist" | "aryabhata";

export type ScientistClip =
  | "idle"
  | "talking"
  | "happy_jump"
  | "angry"
  | "counting"
  | "facepalm"
  | "celebrate"
  | "sneeze";

export type FaceMood = "neutral" | "happy" | "angry" | "surprised" | "thinking";
export type RareEvent = "none" | "flask_boom" | "chair_tip";
export type SceneEnvFx =
  | "default"
  | "night"
  | "snow"
  | "rain"
  | "fire"
  | "rainbow"
  | "sun"
  | "dizzy";

export type CharReactionFx = "none" | "dizzy" | "fall" | "steam" | "hop";

export type SceneProp3D =
  | "cow"
  | "hand"
  | "lion"
  | "elephant"
  | "fish"
  | "dog"
  | "cat"
  | "apple"
  | "mango"
  | "tomato"
  | "pomegranate"
  | "ball"
  | "grapes"
  | "house"
  | "lotus"
  | "pot"
  | "umbrella"
  | "ship"
  | "kite"
  | "sun"
  | "eye"
  | "notes"
  | null;

export interface TopicProp {
  emoji: string;
  label: string;
}

function detectSceneContext(text: string): {
  envFx: SceneEnvFx;
  charFx: CharReactionFx;
  prop3D: SceneProp3D;
  topicProp: TopicProp | null;
} {
  if (text.includes("धड़ाम") || text.includes("गिर गया") || text.includes("डोल गया")) {
    return { envFx: "dizzy", charFx: "fall", prop3D: null, topicProp: { emoji: "💥", label: "धड़ाम से गिर गए!" } };
  }
  if (text.includes("सिर चकरा") || text.includes("चक्कर") || text.includes("होश उड़")) {
    return { envFx: "dizzy", charFx: "dizzy", prop3D: null, topicProp: { emoji: "💫", label: "सिर चकरा गया!" } };
  }
  if (text.includes("धुआँ") || text.includes("भाप")) {
    return { envFx: "fire", charFx: "steam", prop3D: null, topicProp: { emoji: "💨", label: "कानों से भाप!" } };
  }
  if (text.includes("नोट्स हवा")) {
    return { envFx: "default", charFx: "hop", prop3D: "notes", topicProp: { emoji: "📄", label: "नोट्स उड़ गए!" } };
  }
  if (text.includes("बाल और खड़े") || text.includes("घंटी") || text.includes("उल्टे") || text.includes("जादू") || text.includes("बूम")) {
    return { envFx: "default", charFx: "hop", prop3D: null, topicProp: null };
  }
  if (text.includes("रात") || text.includes("चाँद")) {
    return { envFx: "night", charFx: "none", prop3D: null, topicProp: { emoji: "🌙", label: "चाँद और तारे" } };
  }
  if (text.includes("बर्फ़") || text.includes("ठंडी")) {
    return { envFx: "snow", charFx: "none", prop3D: null, topicProp: { emoji: "❄️", label: "ठंडी बर्फ़" } };
  }
  if (text.includes("छाता")) {
    return { envFx: "rain", charFx: "none", prop3D: "umbrella", topicProp: { emoji: "☂️", label: "बारिश और छाता" } };
  }
  if (text.includes("बारिश") || text.includes("बादल")) {
    return { envFx: "rain", charFx: "none", prop3D: null, topicProp: { emoji: "🌧️", label: "रिमझिम बारिश" } };
  }
  if (text.includes("आग") || text.includes("गरम")) {
    return { envFx: "fire", charFx: "none", prop3D: null, topicProp: { emoji: "🔥", label: "गरम आग" } };
  }
  if (text.includes("इंद्रधनुष") || text.includes("रेनबो") || text.includes("Rainbow")) {
    return { envFx: "rainbow", charFx: "none", prop3D: null, topicProp: { emoji: "🌈", label: "7 रंगों का इंद्रधनुष" } };
  }
  if (text.includes("पतंग")) {
    return { envFx: "sun", charFx: "none", prop3D: "kite", topicProp: { emoji: "🪁", label: "उड़ती पतंग" } };
  }
  if (text.includes("सूर्य") || text.includes("सूरज") || text.includes("रोशनी") || text.includes("आसमान") || text.includes("Sun")) {
    return { envFx: "sun", charFx: "none", prop3D: "sun", topicProp: { emoji: "☀️", label: "चमकता सूरज" } };
  }
  if (text.includes("गाय") || text.includes("भैंस") || text.includes("दूध")) {
    return { envFx: "default", charFx: "none", prop3D: "cow", topicProp: { emoji: "🐄", label: "प्यारी गाय (मू-मू!)" } };
  }
  if (text.includes("शेर") || text.includes("Lion")) {
    return { envFx: "default", charFx: "none", prop3D: "lion", topicProp: { emoji: "🦁", label: "जंगल का राजा शेर" } };
  }
  if (text.includes("हाथी") || text.includes("सूँड") || text.includes("Elephant")) {
    return { envFx: "default", charFx: "none", prop3D: "elephant", topicProp: { emoji: "🐘", label: "बड़ा हाथी" } };
  }
  if (text.includes("मछली") || text.includes("तैरती") || text.includes("Fish")) {
    return { envFx: "default", charFx: "none", prop3D: "fish", topicProp: { emoji: "🐟", label: "जल की रानी मछली" } };
  }
  if (text.includes("डॉग") || text.includes("भौंकता") || text.includes("Dog")) {
    return { envFx: "default", charFx: "none", prop3D: "dog", topicProp: { emoji: "🐶", label: "प्यारा डॉग" } };
  }
  if (text.includes("बिल्ली") || text.includes("म्याऊँ") || text.includes("Cat")) {
    return { envFx: "default", charFx: "none", prop3D: "cat", topicProp: { emoji: "🐱", label: "प्यारी बिल्ली" } };
  }
  if (text.includes("आम") || text.includes("फलों का राजा") || text.includes("गर्मियों का मीठा फल") || text.includes("Mango")) {
    return { envFx: "default", charFx: "none", prop3D: "mango", topicProp: { emoji: "🥭", label: "मीठा आम" } };
  }
  if (text.includes("एप्पल") || text.includes("Apple") || text.includes("सेब") || text.includes("लाल और मीठा")) {
    return { envFx: "default", charFx: "none", prop3D: "apple", topicProp: { emoji: "🍎", label: "लाल एप्पल" } };
  }
  if (text.includes("टमाटर") || text.includes("लाल गोल सब्ज़ी")) {
    return { envFx: "default", charFx: "none", prop3D: "tomato", topicProp: { emoji: "🍅", label: "लाल टमाटर" } };
  }
  if (text.includes("अनार") || text.includes("लाल दानों")) {
    return { envFx: "default", charFx: "none", prop3D: "pomegranate", topicProp: { emoji: "🍎", label: "लाल अनार" } };
  }
  if (text.includes("अंगूर") || text.includes("खट्टा-मीठा")) {
    return { envFx: "default", charFx: "none", prop3D: "grapes", topicProp: { emoji: "🍇", label: "मीठे अंगूर" } };
  }
  if (text.includes("खेलते हैं") || text.includes("बॉल") || text.includes("Ball")) {
    return { envFx: "default", charFx: "none", prop3D: "ball", topicProp: { emoji: "⚽", label: "बॉल" } };
  }
  if (text.includes("घर") || text.includes("परिवार") || text.includes("रहते हैं") || text.includes("House")) {
    return { envFx: "default", charFx: "none", prop3D: "house", topicProp: { emoji: "🏠", label: "प्यारा घर" } };
  }
  if (text.includes("कमल") || text.includes("सुंदर फूल")) {
    return { envFx: "default", charFx: "none", prop3D: "lotus", topicProp: { emoji: "🌸", label: "सुंदर कमल" } };
  }
  if (text.includes("पौधा") || text.includes("पौधे") || text.includes("पत्तों")) {
    return { envFx: "default", charFx: "none", prop3D: "pot", topicProp: { emoji: "🪴", label: "हरा पौधा" } };
  }
  if (text.includes("जहाज़") || text.includes("समुद्र")) {
    return { envFx: "default", charFx: "none", prop3D: "ship", topicProp: { emoji: "⛵", label: "समुद्री जहाज़" } };
  }
  if (text.includes("देखते हैं") || text.includes("आँख")) {
    return { envFx: "default", charFx: "none", prop3D: "eye", topicProp: { emoji: "👀", label: "हमारी आँखें" } };
  }
  if (text.includes("उंगलियाँ") || text.includes("उंगलियों") || text.includes("हाथ")) {
    return { envFx: "default", charFx: "none", prop3D: "hand", topicProp: { emoji: "🖐️", label: "हाथ और उंगलियाँ" } };
  }
  return { envFx: "default", charFx: "none", prop3D: null, topicProp: null };
}

export interface TallyState {
  visible: boolean;
  a: number;
  b: number;
  drawnA: number;
  showPlus: boolean;
  drawnB: number;
  showResult: boolean;
  answer: number;
}

interface GameState {
  started: boolean;
  characterId: CharacterId;
  category: SubjectCategory;
  roundQuestions: MathQuestion[];
  currentIdx: number;
  score: number;
  streak: number;
  consecutiveWrongs: number;
  hadWrongOnCurrent: boolean;
  selectedOption: string | null;
  lastWrongOption: string | null;
  highlightedOptionIdx: number | null;
  isBusy: boolean;
  isFinished: boolean;
  superStreakBanner: boolean;

  clip: ScientistClip;
  faceMood: FaceMood;
  subtitle: string;
  screenShake: boolean;
  rareEvent: RareEvent;
  sceneEnvFx: SceneEnvFx;
  charFx: CharReactionFx;
  sceneProp3D: SceneProp3D;
  topicProp: TopicProp | null;
  tally: TallyState;

  voiceMuted: boolean;
  bgmMuted: boolean;
  characterLoaded: boolean;

  setCharacterId: (id: CharacterId) => void;
  setCategory: (cat: SubjectCategory) => void;
  setCharacterLoaded: (loaded: boolean) => void;
  startGame: () => Promise<void>;
  exitToMenu: () => void;
  restartRound: () => Promise<void>;
  selectOption: (value: string) => Promise<void>;
  skipToNext: () => Promise<void>;
  triggerNoseTap: () => Promise<void>;
  replayQuestion: () => Promise<void>;
  toggleVoiceMute: () => void;
  toggleBgmMute: () => void;
}

const EMPTY_TALLY: TallyState = {
  visible: false,
  a: 0,
  b: 0,
  drawnA: 0,
  showPlus: false,
  drawnB: 0,
  showResult: false,
  answer: 0,
};

const ANGRY_IDS = Array.from({ length: 20 }, (_, i) => `angry_${i + 1}`);
const HAPPY_IDS = ["happy_1", "happy_2", "happy_3", "happy_4", "happy_5"];

let angryDeck: string[] = [];
let lastHappyIdx = -1;
let timelineToken = 0;

function nextUniqueAngryId(): string {
  if (angryDeck.length === 0) {
    angryDeck = [...ANGRY_IDS, "rare_flask", "rare_chair"];
    for (let i = angryDeck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [angryDeck[i], angryDeck[j]] = [angryDeck[j], angryDeck[i]];
    }
  }
  return angryDeck.pop()!;
}

function pickRoundQuestions(category: SubjectCategory): MathQuestion[] {
  const all = allQuestions as MathQuestion[];
  const pool =
    category === "all" ? [...all] : all.filter((q) => q.category === category);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

function pickRandomDistinct(arr: string[], lastIdx: number): [string, number] {
  let idx = Math.floor(Math.random() * arr.length);
  if (idx === lastIdx) idx = (idx + 1) % arr.length;
  return [arr[idx], idx];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const useGameStore = create<GameState>((set, get) => ({
  started: false,
  characterId: "scientist",
  category: "all",
  roundQuestions: allQuestions as MathQuestion[],
  currentIdx: 0,
  score: 0,
  streak: 0,
  consecutiveWrongs: 0,
  hadWrongOnCurrent: false,
  selectedOption: null,
  lastWrongOption: null,
  highlightedOptionIdx: null,
  isBusy: false,
  isFinished: false,
  superStreakBanner: false,

  clip: "idle",
  faceMood: "happy",
  subtitle: "नमस्ते बच्चों! शुरू करो बटन दबाओ!",
  screenShake: false,
  rareEvent: "none",
  sceneEnvFx: "default",
  charFx: "none",
  sceneProp3D: null,
  topicProp: null,
  tally: EMPTY_TALLY,

  voiceMuted: false,
  bgmMuted: false,
  characterLoaded: false,

  setCharacterId: (id) => set({ characterId: id }),

  setCategory: (cat) =>
    set({
      category: cat,
      roundQuestions: pickRoundQuestions(cat),
    }),

  setCharacterLoaded: (loaded) => set({ characterLoaded: loaded }),

  startGame: async () => {
    const myToken = ++timelineToken;
    const round = pickRoundQuestions(get().category);
    set({
      started: true,
      characterLoaded: false,
      roundQuestions: round,
      currentIdx: 0,
      score: 0,
      streak: 0,
      consecutiveWrongs: 0,
      hadWrongOnCurrent: false,
      selectedOption: null,
      lastWrongOption: null,
      isBusy: true,
      isFinished: false,
      superStreakBanner: false,
      tally: EMPTY_TALLY,
      rareEvent: "none",
      clip: "idle",
      faceMood: "happy",
      subtitle: "टीचर जी आ रहे हैं...",
    });

    await audioEngine.unlockAndStartBgm();
    if (timelineToken !== myToken) return;

    // Preload counting clips (1..10) into Web Audio memory buffer -> zero gap while counting!
    void audioEngine.preloadClips(
      Array.from({ length: 10 }, (_, i) => `count_${i + 1}`)
    );

    // Wait until the 3D character model is actually mounted & visible (up to 3s max)
    const waitStart = Date.now();
    while (!get().characterLoaded && Date.now() - waitStart < 3000) {
      await sleep(80);
      if (timelineToken !== myToken) return;
    }
    await sleep(250);
    if (timelineToken !== myToken) return;

    set({ clip: "talking" });

    const introId =
      get().characterId === "aryabhata" ? "intro_aryabhata" : "intro";
    const introEntry = audioEngine.getEntry(introId);
    set({
      subtitle:
        introEntry?.text ??
        (get().characterId === "aryabhata"
          ? "नमस्ते बच्चों! मैं हूँ आर्यभट्ट! चलो मेरे गुरुकुल में गणित खेलते हैं!"
          : "नमस्ते बच्चों! मैं हूँ वैज्ञानिक अंकल! चलो जोड़ का खेल खेलते हैं!"),
    });
    await audioEngine.playClip(introId);
    if (timelineToken !== myToken) return;

    const q = get().roundQuestions[0];
    const qId = `q_${q.id}`;
    const qEntry = audioEngine.getEntry(qId);
    const qText = qEntry?.text ?? q.prompt;
    const fx = detectSceneContext(`${q.prompt} ${qText}`);
    set({
      clip: "talking",
      faceMood: "thinking",
      highlightedOptionIdx: null,
      sceneEnvFx: fx.envFx,
      charFx: "none",
      sceneProp3D: fx.prop3D,
      topicProp: fx.topicProp,
      subtitle: qText,
    });
    await audioEngine.playClip(qId);
    if (timelineToken !== myToken) return;

    // Allow kids to tap immediately while options are read aloud & highlighted one-by-one!
    set({ isBusy: false });
    for (let i = 0; i < q.options.length; i++) {
      if (timelineToken !== myToken) return;
      const optText = q.options[i];
      const optClip = OPT_AUDIO_MAP[optText];
      set({ clip: "talking", highlightedOptionIdx: i });
      if (optClip) {
        await audioEngine.playClip(optClip);
      } else {
        await sleep(600);
      }
      if (timelineToken !== myToken) return;
      await sleep(160);
    }
    set({ clip: "idle", faceMood: "happy", highlightedOptionIdx: null });
  },

  exitToMenu: () => {
    ++timelineToken;
    audioEngine.stopVoice();
    set({
      started: false,
      isBusy: false,
      isFinished: false,
      selectedOption: null,
      lastWrongOption: null,
      highlightedOptionIdx: null,
      superStreakBanner: false,
      tally: EMPTY_TALLY,
      rareEvent: "none",
      sceneEnvFx: "default",
      charFx: "none",
      sceneProp3D: null,
      topicProp: null,
      screenShake: false,
      clip: "idle",
      faceMood: "happy",
      subtitle: "नमस्ते बच्चों! अपना टीचर चुनें!",
    });
  },

  restartRound: async () => {
    const myToken = ++timelineToken;
    audioEngine.stopVoice();
    const round = pickRoundQuestions(get().category);
    const first = round[0];
    const qId = `q_${first.id}`;
    const qEntry = audioEngine.getEntry(qId);
    const qText = qEntry?.text ?? first.prompt;
    const fx = detectSceneContext(`${first.prompt} ${qText}`);

    set({
      roundQuestions: round,
      currentIdx: 0,
      score: 0,
      streak: 0,
      consecutiveWrongs: 0,
      hadWrongOnCurrent: false,
      selectedOption: null,
      lastWrongOption: null,
      isBusy: true,
      isFinished: false,
      superStreakBanner: false,
      tally: EMPTY_TALLY,
      rareEvent: "none",
      sceneEnvFx: fx.envFx,
      charFx: "none",
      sceneProp3D: fx.prop3D,
      topicProp: fx.topicProp,
      screenShake: false,
      clip: "talking",
      faceMood: "happy",
      subtitle: qText,
    });

    await audioEngine.playClip(qId);
    if (timelineToken !== myToken) return;

    set({ isBusy: false });
    for (let i = 0; i < first.options.length; i++) {
      if (timelineToken !== myToken) return;
      const optClip = OPT_AUDIO_MAP[first.options[i]];
      set({ clip: "talking", highlightedOptionIdx: i });
      if (optClip) await audioEngine.playClip(optClip);
      if (timelineToken !== myToken) return;
      await sleep(160);
    }
    set({ clip: "idle", faceMood: "happy", highlightedOptionIdx: null });
  },

  replayQuestion: async () => {
    const state = get();
    if (!state.started || state.isBusy || state.isFinished) return;
    const myToken = ++timelineToken;
    audioEngine.stopVoice();
    set({ highlightedOptionIdx: null });
    const q = state.roundQuestions[state.currentIdx];
    const qId = `q_${q.id}`;
    const qEntry = audioEngine.getEntry(qId);

    set({
      isBusy: true,
      clip: "talking",
      faceMood: "thinking",
      highlightedOptionIdx: null,
      subtitle: qEntry?.text ?? q.prompt,
    });
    await audioEngine.playClip(qId);
    if (timelineToken !== myToken) return;

    set({ isBusy: false });
    for (let i = 0; i < q.options.length; i++) {
      if (timelineToken !== myToken) return;
      const optClip = OPT_AUDIO_MAP[q.options[i]];
      set({ clip: "talking", highlightedOptionIdx: i });
      if (optClip) await audioEngine.playClip(optClip);
      if (timelineToken !== myToken) return;
      await sleep(160);
    }
    set({ clip: "idle", faceMood: "happy", highlightedOptionIdx: null });
  },

  skipToNext: async () => {
    const state = get();
    if (!state.started || state.isFinished) return;
    const myToken = ++timelineToken;
    audioEngine.stopVoice();

    const nextIdx = state.currentIdx + 1;
    if (nextIdx >= state.roundQuestions.length) {
      const outroId = state.score >= 4 ? "outro_high" : "outro_mid";
      const outroEntry = audioEngine.getEntry(outroId);
      set({
        isFinished: true,
        isBusy: false,
        superStreakBanner: false,
        tally: EMPTY_TALLY,
        rareEvent: "none",
        screenShake: false,
        clip: "celebrate",
        faceMood: "happy",
        subtitle: outroEntry?.text ?? "वाह! राउंड पूरा हुआ!",
      });
      audioEngine.playClip(outroId);
      return;
    }

    const nextQ = state.roundQuestions[nextIdx];
    const nextQId = `q_${nextQ.id}`;
    const nextQEntry = audioEngine.getEntry(nextQId);
    const nextQText = nextQEntry?.text ?? nextQ.prompt;
    const nextFx = detectSceneContext(`${nextQ.prompt} ${nextQText}`);
    set({
      currentIdx: nextIdx,
      hadWrongOnCurrent: false,
      selectedOption: null,
      lastWrongOption: null,
      highlightedOptionIdx: null,
      superStreakBanner: false,
      tally: EMPTY_TALLY,
      rareEvent: "none",
      sceneEnvFx: nextFx.envFx,
      charFx: "none",
      sceneProp3D: nextFx.prop3D,
      topicProp: nextFx.topicProp,
      screenShake: false,
      isBusy: true,
      clip: "talking",
      faceMood: "thinking",
      subtitle: nextQText,
    });
    await audioEngine.playClip(nextQId);
    if (timelineToken !== myToken) return;

    set({ isBusy: false });
    for (let i = 0; i < nextQ.options.length; i++) {
      if (timelineToken !== myToken) return;
      const optClip = OPT_AUDIO_MAP[nextQ.options[i]];
      set({ clip: "talking", highlightedOptionIdx: i });
      if (optClip) await audioEngine.playClip(optClip);
      if (timelineToken !== myToken) return;
      await sleep(160);
    }
    set({ clip: "idle", faceMood: "happy", highlightedOptionIdx: null });
  },

  triggerNoseTap: async () => {
    const state = get();
    if (!state.started || state.isBusy) return;
    const myToken = ++timelineToken;
    const sneezeEntry = audioEngine.getEntry("sneeze");

    set({
      isBusy: true,
      clip: "sneeze",
      faceMood: "surprised",
      screenShake: true,
      subtitle:
        sneezeEntry?.text ?? "आछीं! अरे बेटा, मेरी नाक पर गुदगुदी मत करो!",
    });
    setTimeout(() => {
      if (timelineToken === myToken) set({ screenShake: false });
    }, 550);

    await audioEngine.playClip("sneeze");
    if (timelineToken !== myToken) return;
    set({ clip: "idle", faceMood: "neutral", isBusy: false });
  },

  selectOption: async (value: string) => {
    const state = get();
    if (!state.started || state.isBusy || state.isFinished) return;

    const myToken = ++timelineToken;
    audioEngine.stopVoice();
    set({ highlightedOptionIdx: null });
    const q = state.roundQuestions[state.currentIdx];

    // ==================== CORRECT ANSWER FLOW ====================
    if (value === q.answer) {
      const firstTry = !state.hadWrongOnCurrent;
      const nextScore = firstTry ? state.score + 1 : state.score;
      const nextStreak = firstTry ? state.streak + 1 : 0;
      const isSuperStreak = nextStreak >= 3 && nextStreak % 3 === 0;

      const [happyId, nextIdx] = pickRandomDistinct(HAPPY_IDS, lastHappyIdx);
      lastHappyIdx = nextIdx;
      const clipId = isSuperStreak ? "streak_3" : happyId;
      const entry = audioEngine.getEntry(clipId);

      set({
        isBusy: true,
        selectedOption: value,
        lastWrongOption: null,
        score: nextScore,
        streak: nextStreak,
        consecutiveWrongs: 0,
        superStreakBanner: isSuperStreak,
        clip: "happy_jump",
        faceMood: "happy",
        tally: EMPTY_TALLY,
        subtitle: entry?.text ?? "शाबाश बेटा! बिल्कुल सही जवाब!",
      });

      confetti({
        particleCount: isSuperStreak ? 130 : 75,
        spread: isSuperStreak ? 95 : 70,
        origin: { y: 0.65 },
      });

      await audioEngine.playClip(clipId);
      if (timelineToken !== myToken) return;

      set({ clip: "celebrate" });
      await sleep(750);
      if (timelineToken !== myToken) return;

      // Advance to next question or finish round
      const nextQuestionIdx = state.currentIdx + 1;
      if (nextQuestionIdx >= state.roundQuestions.length) {
        const outroId = nextScore >= 4 ? "outro_high" : "outro_mid";
        const outroEntry = audioEngine.getEntry(outroId);
        set({
          isFinished: true,
          isBusy: false,
          superStreakBanner: false,
          clip: "celebrate",
          faceMood: "happy",
          subtitle: outroEntry?.text ?? "वाह! राउंड पूरा हुआ!",
        });
        confetti({ particleCount: 140, spread: 100, origin: { y: 0.55 } });
        audioEngine.playClip(outroId);
        return;
      }

      const nextQ = state.roundQuestions[nextQuestionIdx];
      const nextQId = `q_${nextQ.id}`;
      const nextQEntry = audioEngine.getEntry(nextQId);
      const nextQText = nextQEntry?.text ?? nextQ.prompt;
      const nextFx = detectSceneContext(`${nextQ.prompt} ${nextQText}`);

      set({
        currentIdx: nextQuestionIdx,
        hadWrongOnCurrent: false,
        selectedOption: null,
        lastWrongOption: null,
        highlightedOptionIdx: null,
        superStreakBanner: false,
        sceneEnvFx: nextFx.envFx,
        charFx: "none",
        sceneProp3D: nextFx.prop3D,
        topicProp: nextFx.topicProp,
        clip: "talking",
        faceMood: "thinking",
        subtitle: nextQText,
      });
      await audioEngine.playClip(nextQId);
      if (timelineToken !== myToken) return;

      set({ isBusy: false });
      for (let i = 0; i < nextQ.options.length; i++) {
        if (timelineToken !== myToken) return;
        const optClip = OPT_AUDIO_MAP[nextQ.options[i]];
        set({ clip: "talking", highlightedOptionIdx: i });
        if (optClip) await audioEngine.playClip(optClip);
        if (timelineToken !== myToken) return;
        await sleep(160);
      }
      set({ clip: "idle", faceMood: "happy", highlightedOptionIdx: null });
      return;
    }

    // ==================== WRONG ANSWER VIRAL COMEDY LOOP ====================
    // Uses a 22-reaction shuffle-bag so the character NEVER repeats the same line back-to-back!
    const nextConsecutiveWrongs = state.consecutiveWrongs + 1;
    const angryId = nextUniqueAngryId();
    let rareEvent: RareEvent = "none";
    let reactionClip: ScientistClip = "angry";
    let reactionMood: FaceMood = "angry";

    if (angryId === "rare_flask" || nextConsecutiveWrongs % 4 === 0) {
      rareEvent = "flask_boom";
      reactionClip = "angry";
      reactionMood = "surprised";
    } else if (angryId === "rare_chair" || nextConsecutiveWrongs % 3 === 2) {
      rareEvent = "chair_tip";
      reactionClip = "facepalm";
      reactionMood = "surprised";
    } else {
      reactionClip = "angry";
      reactionMood = "angry";
    }

    const angryEntry = audioEngine.getEntry(angryId);
    const angryText =
      angryEntry?.text ?? "अरे बाप रे! मेरे बाल और खड़े हो गए! चलो गिनते हैं!";
    const angryFx = detectSceneContext(angryText);

    // Step 1: Escalated comedic reaction + screen-shake + dizzy/context FX!
    set((s) => ({
      isBusy: true,
      hadWrongOnCurrent: true,
      streak: 0,
      consecutiveWrongs: nextConsecutiveWrongs,
      lastWrongOption: value,
      clip: reactionClip,
      faceMood: reactionMood,
      screenShake: true,
      rareEvent,
      charFx: angryFx.charFx !== "none" ? angryFx.charFx : rareEvent === "chair_tip" ? "fall" : "none",
      sceneEnvFx: angryFx.envFx !== "default" ? angryFx.envFx : s.sceneEnvFx,
      sceneProp3D: angryFx.prop3D ?? s.sceneProp3D,
      subtitle: angryText,
    }));

    setTimeout(() => {
      if (timelineToken === myToken) set({ screenShake: false });
    }, 800);

    await audioEngine.playClip(angryId);
    if (timelineToken !== myToken) return;

    // Step 2: For Math addition questions, draw Blackboard tally lines 1-by-1 synced with counting audio!
    if (typeof q.a === "number" && typeof q.b === "number") {
      set({
        clip: "counting",
        faceMood: "thinking",
        rareEvent: "none",
        tally: {
          visible: true,
          a: q.a,
          b: q.b,
          drawnA: 0,
          showPlus: false,
          drawnB: 0,
          showResult: false,
          answer: Number(q.answer),
        },
      });

      for (let i = 1; i <= q.a; i++) {
        const cid = `count_${i}`;
        const cEntry = audioEngine.getEntry(cid);
        set((s) => ({
          subtitle: cEntry?.text ?? `${i}...`,
          tally: { ...s.tally, drawnA: i },
        }));
        await audioEngine.playClip(cid);
        if (timelineToken !== myToken) return;
        await sleep(220);
      }

      set((s) => ({
        tally: { ...s.tally, showPlus: true },
      }));
      await sleep(320);
      if (timelineToken !== myToken) return;

      for (let j = 1; j <= q.b; j++) {
        const totalSoFar = q.a + j;
        const cid = `count_${totalSoFar}`;
        const cEntry = audioEngine.getEntry(cid);
        set((s) => ({
          subtitle: cEntry?.text ?? `${totalSoFar}...`,
          tally: { ...s.tally, drawnB: j },
        }));
        await audioEngine.playClip(cid);
        if (timelineToken !== myToken) return;
        await sleep(220);
      }
    } else {
      set({ rareEvent: "none" });
    }

    // Step 4: Explanation line + facepalm
    const expId = `exp_${q.id}`;
    const expEntry = audioEngine.getEntry(expId);
    set((s) => ({
      clip: "talking",
      faceMood: "surprised",
      subtitle: expEntry?.text ?? `सही जवाब है: ${q.answer}!`,
      tally:
        typeof q.a === "number" ? { ...s.tally, showResult: true } : EMPTY_TALLY,
    }));
    await audioEngine.playClip(expId);
    if (timelineToken !== myToken) return;

    set({ clip: "facepalm", faceMood: "thinking" });
    await sleep(950);
    if (timelineToken !== myToken) return;

    // Step 5: Same question ready to retry (keep tally visible as hint!)
    set({
      clip: "idle",
      faceMood: "neutral",
      charFx: "none",
      isBusy: false,
      lastWrongOption: null,
    });
  },

  toggleVoiceMute: () => {
    const next = !get().voiceMuted;
    audioEngine.setVoiceMuted(next);
    set({ voiceMuted: next });
  },

  toggleBgmMute: () => {
    const next = !get().bgmMuted;
    audioEngine.setBgmMuted(next);
    set({ bgmMuted: next });
  },
}));
