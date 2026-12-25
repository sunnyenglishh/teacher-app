import { create } from "zustand";
import confetti from "canvas-confetti";
import allQuestions from "../../data/questions.json";
import { audioEngine } from "@/lib/audioEngine";

export interface MathQuestion {
  id: number;
  a: number;
  b: number;
  options: number[];
  answer: number;
}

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
  roundQuestions: MathQuestion[];
  currentIdx: number;
  score: number;
  streak: number;
  hadWrongOnCurrent: boolean;
  selectedOption: number | null;
  lastWrongOption: number | null;
  isBusy: boolean;
  isFinished: boolean;
  superStreakBanner: boolean;

  clip: ScientistClip;
  faceMood: FaceMood;
  subtitle: string;
  screenShake: boolean;
  rareEvent: RareEvent;
  tally: TallyState;

  voiceMuted: boolean;
  bgmMuted: boolean;

  startGame: () => Promise<void>;
  restartRound: () => Promise<void>;
  selectOption: (value: number) => Promise<void>;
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

const ANGRY_IDS = ["angry_1", "angry_2", "angry_3", "angry_4", "angry_5"];
const HAPPY_IDS = ["happy_1", "happy_2", "happy_3", "happy_4", "happy_5"];

let lastAngryIdx = -1;
let lastHappyIdx = -1;
let timelineToken = 0;

function pickRoundQuestions(): MathQuestion[] {
  const pool = [...(allQuestions as MathQuestion[])];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 5);
}

function pickRandomDistinct(arr: string[], lastIdx: number): [string, number] {
  let idx = Math.floor(Math.random() * arr.length);
  if (idx === lastIdx) idx = (idx + 1) % arr.length;
  return [arr[idx], idx];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const useGameStore = create<GameState>((set, get) => ({
  started: false,
  roundQuestions: (allQuestions as MathQuestion[]).slice(0, 5),
  currentIdx: 0,
  score: 0,
  streak: 0,
  hadWrongOnCurrent: false,
  selectedOption: null,
  lastWrongOption: null,
  isBusy: false,
  isFinished: false,
  superStreakBanner: false,

  clip: "idle",
  faceMood: "happy",
  subtitle: "नमस्ते बच्चों! शुरू करो बटन दबाओ!",
  screenShake: false,
  rareEvent: "none",
  tally: EMPTY_TALLY,

  voiceMuted: false,
  bgmMuted: false,

  startGame: async () => {
    const myToken = ++timelineToken;
    const round = pickRoundQuestions();
    set({
      started: true,
      roundQuestions: round,
      currentIdx: 0,
      score: 0,
      streak: 0,
      hadWrongOnCurrent: false,
      selectedOption: null,
      lastWrongOption: null,
      isBusy: true,
      isFinished: false,
      superStreakBanner: false,
      tally: EMPTY_TALLY,
      rareEvent: "none",
      clip: "talking",
      faceMood: "happy",
    });

    await audioEngine.unlockAndStartBgm();
    if (timelineToken !== myToken) return;

    const introEntry = audioEngine.getEntry("intro");
    set({
      subtitle:
        introEntry?.text ??
        "नमस्ते बच्चों! मैं हूँ वैज्ञानिक अंकल! चलो जोड़ का खेल खेलते हैं!",
    });
    await audioEngine.playClip("intro");
    if (timelineToken !== myToken) return;

    const q = get().roundQuestions[0];
    const qId = `q_${q.id}`;
    const qEntry = audioEngine.getEntry(qId);
    set({
      clip: "talking",
      faceMood: "thinking",
      subtitle: qEntry?.text ?? `बेटा, बताओ ${q.a} और ${q.b} कितने होते हैं?`,
    });
    await audioEngine.playClip(qId);
    if (timelineToken !== myToken) return;

    set({ clip: "idle", faceMood: "neutral", isBusy: false });
  },

  restartRound: async () => {
    const myToken = ++timelineToken;
    audioEngine.stopVoice();
    const round = pickRoundQuestions();
    const first = round[0];
    const qId = `q_${first.id}`;
    const qEntry = audioEngine.getEntry(qId);

    set({
      roundQuestions: round,
      currentIdx: 0,
      score: 0,
      streak: 0,
      hadWrongOnCurrent: false,
      selectedOption: null,
      lastWrongOption: null,
      isBusy: true,
      isFinished: false,
      superStreakBanner: false,
      tally: EMPTY_TALLY,
      rareEvent: "none",
      screenShake: false,
      clip: "talking",
      faceMood: "happy",
      subtitle:
        qEntry?.text ?? `बेटा, बताओ ${first.a} और ${first.b} कितने होते हैं?`,
    });

    await audioEngine.playClip(qId);
    if (timelineToken !== myToken) return;
    set({ clip: "idle", faceMood: "neutral", isBusy: false });
  },

  replayQuestion: async () => {
    const state = get();
    if (!state.started || state.isBusy || state.isFinished) return;
    const myToken = ++timelineToken;
    const q = state.roundQuestions[state.currentIdx];
    const qId = `q_${q.id}`;
    const qEntry = audioEngine.getEntry(qId);

    set({
      isBusy: true,
      clip: "talking",
      faceMood: "thinking",
      subtitle: qEntry?.text ?? `बेटा, बताओ ${q.a} और ${q.b} कितने होते हैं?`,
    });
    await audioEngine.playClip(qId);
    if (timelineToken !== myToken) return;
    set({ clip: "idle", faceMood: "neutral", isBusy: false });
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

  selectOption: async (value: number) => {
    const state = get();
    if (!state.started || state.isBusy || state.isFinished) return;

    const myToken = ++timelineToken;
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

      set({
        currentIdx: nextQuestionIdx,
        hadWrongOnCurrent: false,
        selectedOption: null,
        lastWrongOption: null,
        superStreakBanner: false,
        clip: "talking",
        faceMood: "thinking",
        subtitle:
          nextQEntry?.text ??
          `बेटा, बताओ ${nextQ.a} और ${nextQ.b} कितने होते हैं?`,
      });
      await audioEngine.playClip(nextQId);
      if (timelineToken !== myToken) return;
      set({ clip: "idle", faceMood: "neutral", isBusy: false });
      return;
    }

    // ==================== WRONG ANSWER FLOW ====================
    // 1 in 10 rare hilarious event (flask explodes or chair tips)
    const rareRoll = Math.random();
    let rareEvent: RareEvent = "none";
    let angryId: string;
    if (rareRoll < 0.05) {
      rareEvent = "flask_boom";
      angryId = "rare_flask";
    } else if (rareRoll < 0.1) {
      rareEvent = "chair_tip";
      angryId = "rare_chair";
    } else {
      const [picked, idx] = pickRandomDistinct(ANGRY_IDS, lastAngryIdx);
      lastAngryIdx = idx;
      angryId = picked;
    }

    const angryEntry = audioEngine.getEntry(angryId);

    // Step 1: Angry clip + red face + screen-shake + funny line
    set({
      isBusy: true,
      hadWrongOnCurrent: true,
      streak: 0,
      lastWrongOption: value,
      clip: "angry",
      faceMood: "angry",
      screenShake: true,
      rareEvent,
      subtitle:
        angryEntry?.text ?? "अरे बाप रे! मेरे बाल और खड़े हो गए! चलो गिनते हैं!",
    });

    setTimeout(() => {
      if (timelineToken === myToken) set({ screenShake: false });
    }, 800);

    await audioEngine.playClip(angryId);
    if (timelineToken !== myToken) return;

    // Step 2: Counting clip + Blackboard lines drawn one-by-one for `a`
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
        answer: q.answer,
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
      await sleep(120);
    }

    // Step 3: "+" appears, then `b` lines in second color with continuing count
    set((s) => ({
      tally: { ...s.tally, showPlus: true },
    }));
    await sleep(260);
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
      await sleep(120);
    }

    // Step 4: Explanation line + facepalm
    const expId = `exp_${q.id}`;
    const expEntry = audioEngine.getEntry(expId);
    set((s) => ({
      clip: "talking",
      faceMood: "surprised",
      subtitle:
        expEntry?.text ?? `बेटा, ${q.a} और ${q.b} होते हैं ${q.answer}!`,
      tally: { ...s.tally, showResult: true },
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
