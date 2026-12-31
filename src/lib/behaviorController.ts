/**
 * Unified 7-Teacher Behavior Controller (Zero-API, Deterministic Engine)
 *
 * Implements Claude's 3-channel architecture (speech, body, gaze) with strict
 * priority preemption, turn-ID fencing (zero stale timers/callbacks), and
 * config-driven personality profiles for ALL 7 teachers.
 *
 * Strictly on-device memory (localStorage, zero child PII) for India DPDP safety.
 */

export type BehaviorTeacherId =
  | "meethi_madam"
  | "scientist"
  | "aryabhata"
  | "danda_sir"
  | "gappu_robot"
  | "guddi"
  | "sheru";

export type BehaviorState =
  | "LOADING"
  | "INTRO"
  | "ASKING"
  | "OPTIONS"
  | "WAITING"
  | "FEEDBACK"
  | "COUNTING"
  | "TRANSITION";

export type BehaviorEventType =
  | "EXIT"
  | "ANSWER_RESULT"
  | "MID_SPEECH_INTERRUPT"
  | "WRONG_SPECIFIC"
  | "HESITATION_POSE"
  | "HESITATION_HINT"
  | "HESITATION_TOGETHER"
  | "MEMORY_CALLBACK"
  | "POINTER_TRACK";

export const BEHAVIOR_PRIORITY: Record<BehaviorEventType, number> = {
  EXIT: 100,
  ANSWER_RESULT: 90,
  MID_SPEECH_INTERRUPT: 80,
  WRONG_SPECIFIC: 60,
  HESITATION_POSE: 40,
  HESITATION_HINT: 40,
  HESITATION_TOGETHER: 40,
  MEMORY_CALLBACK: 30,
  POINTER_TRACK: 10,
};

export interface TeacherBehaviorConfig {
  gazeSpeed: number; // damping lambda
  maxYawRad: number; // clamped <= 25 deg (0.436 rad)
  maxPitchRad: number; // clamped <= 12 deg (0.209 rad)
  headTiltOnThink: number; // subtle roll (rad)
  hesitationPoseMs: number;
  hesitationHintMs: number;
  hesitationTogetherMs: number;
  interruptCooldownMs: number;
  signatureThink: "glasses_drop" | "wand_chin" | "antenna_pulse" | "pen_tap" | "wand_circle" | "head_scan" | "cheek_finger";
}

export const TEACHER_BEHAVIOR_CONFIGS: Record<BehaviorTeacherId, TeacherBehaviorConfig> = {
  meethi_madam: {
    gazeSpeed: 5.5,
    maxYawRad: 0.32,
    maxPitchRad: 0.16,
    headTiltOnThink: 0.08,
    hesitationPoseMs: 8500,
    hesitationHintMs: 14500,
    hesitationTogetherMs: 22000,
    interruptCooldownMs: 10000,
    signatureThink: "wand_chin",
  },
  scientist: {
    gazeSpeed: 9.0,
    maxYawRad: 0.38,
    maxPitchRad: 0.19,
    headTiltOnThink: -0.09,
    hesitationPoseMs: 7500,
    hesitationHintMs: 13500,
    hesitationTogetherMs: 21000,
    interruptCooldownMs: 10000,
    signatureThink: "antenna_pulse",
  },
  aryabhata: {
    gazeSpeed: 4.5,
    maxYawRad: 0.28,
    maxPitchRad: 0.14,
    headTiltOnThink: 0.06,
    hesitationPoseMs: 9000,
    hesitationHintMs: 15500,
    hesitationTogetherMs: 23000,
    interruptCooldownMs: 10000,
    signatureThink: "pen_tap",
  },
  danda_sir: {
    gazeSpeed: 8.5,
    maxYawRad: 0.4,
    maxPitchRad: 0.18,
    headTiltOnThink: 0.11,
    hesitationPoseMs: 8000,
    hesitationHintMs: 14000,
    hesitationTogetherMs: 22000,
    interruptCooldownMs: 10000,
    signatureThink: "wand_circle",
  },
  gappu_robot: {
    gazeSpeed: 11.0,
    maxYawRad: 0.36,
    maxPitchRad: 0.17,
    headTiltOnThink: -0.1,
    hesitationPoseMs: 7500,
    hesitationHintMs: 13500,
    hesitationTogetherMs: 21000,
    interruptCooldownMs: 10000,
    signatureThink: "head_scan",
  },
  guddi: {
    gazeSpeed: 8.0,
    maxYawRad: 0.36,
    maxPitchRad: 0.18,
    headTiltOnThink: 0.1,
    hesitationPoseMs: 8000,
    hesitationHintMs: 14000,
    hesitationTogetherMs: 21500,
    interruptCooldownMs: 10000,
    signatureThink: "cheek_finger",
  },
  sheru: {
    gazeSpeed: 7.0,
    maxYawRad: 0.4,
    maxPitchRad: 0.18,
    headTiltOnThink: 0.07,
    hesitationPoseMs: 8000,
    hesitationHintMs: 14000,
    hesitationTogetherMs: 22000,
    interruptCooldownMs: 10000,
    signatureThink: "glasses_drop",
  },
};

export interface BehaviorLogEntry {
  t: number;
  turnId: number;
  teacher: BehaviorTeacherId;
  state: BehaviorState;
  event: BehaviorEventType;
  priority: number;
  detail?: string;
}

export interface MathMistakeInfo {
  kind: "one_extra" | "one_short" | "generic";
  delta: number;
}

export function classifyMathMistake(chosen: number, correct: number): MathMistakeInfo {
  if (!Number.isFinite(chosen) || !Number.isFinite(correct)) {
    return { kind: "generic", delta: 0 };
  }
  const delta = chosen - correct;
  if (delta === 1) return { kind: "one_extra", delta };
  if (delta === -1) return { kind: "one_short", delta };
  return { kind: "generic", delta };
}

const MEMORY_KEY = "naviko_missed_questions_v1";
const MEMORY_COOLDOWN_QS = 5;

function loadMissedSet(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(MEMORY_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function saveMissedSet(set: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MEMORY_KEY, JSON.stringify([...set].slice(-80)));
  } catch {
    // Non-fatal quota error
  }
}

export class BehaviorController {
  public state: BehaviorState = "LOADING";
  public teacher: BehaviorTeacherId = "scientist";
  public turnId = 0;
  public log: BehaviorLogEntry[] = [];

  // Feature flags (safe progressive rollout across all 7 teachers)
  public flags = {
    gaze: true,
    hesitation: true,
    interrupt: true,
    offByOne: true,
    memoryCallback: true,
  };

  // Clamped pointer gaze target in normalized [-1..1] screen coords
  public pointerGaze = { x: 0, y: 0, activeUntil: 0 };
  // Hesitation visual cue level: 0 = none, 1 = pose (e.g. shades drop), 2 = hint, 3 = together
  public hesitationStage: 0 | 1 | 2 | 3 = 0;

  private activeBodyPriority = 0;
  private lastInterruptAt = 0;
  private lastMemoryCallbackQ = -MEMORY_COOLDOWN_QS;
  private questionCounter = 0;
  private timers: Array<ReturnType<typeof setTimeout>> = [];
  private timingOverride: { pose?: number; hint?: number; together?: number } | null = null;
  private missedQuestions: Set<string> | null = null;

  getConfig(teacherId?: string): TeacherBehaviorConfig {
    const key = (teacherId || this.teacher) as BehaviorTeacherId;
    return TEACHER_BEHAVIOR_CONFIGS[key] || TEACHER_BEHAVIOR_CONFIGS.scientist;
  }

  private ensureMissed(): Set<string> {
    if (!this.missedQuestions) this.missedQuestions = loadMissedSet();
    return this.missedQuestions;
  }

  private record(event: BehaviorEventType, detail?: string): void {
    this.log.push({
      t: Date.now(),
      turnId: this.turnId,
      teacher: this.teacher,
      state: this.state,
      event,
      priority: BEHAVIOR_PRIORITY[event],
      ...(detail ? { detail } : {}),
    });
    if (this.log.length > 60) this.log.splice(0, this.log.length - 60);
  }

  clearTimers(): void {
    for (const id of this.timers) clearTimeout(id);
    this.timers = [];
  }

  setTeacher(teacherId: string): void {
    const next = (teacherId in TEACHER_BEHAVIOR_CONFIGS ? teacherId : "scientist") as BehaviorTeacherId;
    if (next !== this.teacher) {
      this.teacher = next;
      this.resetTurn("LOADING");
    }
  }

  setState(next: BehaviorState): void {
    this.state = next;
    if (next !== "WAITING") {
      this.clearTimers();
      this.hesitationStage = 0;
    }
  }

  resetTurn(nextState: BehaviorState = "ASKING"): number {
    this.clearTimers();
    this.turnId += 1;
    this.activeBodyPriority = 0;
    this.hesitationStage = 0;
    this.state = nextState;
    return this.turnId;
  }

  setTimings(overrides: { pose?: number; hint?: number; together?: number } | null): void {
    this.timingOverride = overrides;
  }

  /** Local touch/drag gaze tracking — zero camera, zero answer leak, clamped ±25°/±12°. */
  onPointerTrack(normX: number, normY: number, holdMs = 1100): boolean {
    if (!this.flags.gaze) return false;
    const x = Math.max(-1, Math.min(1, Number.isFinite(normX) ? normX : 0));
    const y = Math.max(-1, Math.min(1, Number.isFinite(normY) ? normY : 0));
    this.pointerGaze = { x, y, activeUntil: Date.now() + holdMs };
    this.record("POINTER_TRACK", `x=${x.toFixed(2)},y=${y.toFixed(2)}`);
    return true;
  }

  /** Returns active gaze offset in normalized [-1..1], or null when idle. */
  getActivePointerGaze(): { x: number; y: number } | null {
    if (!this.flags.gaze) return null;
    if (Date.now() > this.pointerGaze.activeUntil) return null;
    return { x: this.pointerGaze.x, y: this.pointerGaze.y };
  }

  /** Start hesitation ladder strictly in WAITING state. Any tap/exit cancels all timers via turnId. */
  startHesitationLadder(callbacks?: {
    onPose?: () => void;
    onHint?: () => void;
    onTogether?: () => void;
  }): void {
    this.clearTimers();
    this.hesitationStage = 0;
    if (!this.flags.hesitation) return;
    this.state = "WAITING";
    const myTurn = this.turnId;
    const cfg = this.getConfig();
    const poseMs = this.timingOverride?.pose ?? cfg.hesitationPoseMs;
    const hintMs = this.timingOverride?.hint ?? cfg.hesitationHintMs;
    const togetherMs = this.timingOverride?.together ?? cfg.hesitationTogetherMs;

    const schedule = (ms: number, event: BehaviorEventType, stage: 1 | 2 | 3, fn?: () => void) => {
      const tid = setTimeout(() => {
        if (this.turnId !== myTurn || this.state !== "WAITING") return;
        const prio = BEHAVIOR_PRIORITY[event];
        if (prio < this.activeBodyPriority) return;
        this.activeBodyPriority = prio;
        this.hesitationStage = stage;
        this.record(event);
        fn?.();
      }, ms);
      this.timers.push(tid);
    };

    schedule(poseMs, "HESITATION_POSE", 1, callbacks?.onPose);
    schedule(hintMs, "HESITATION_HINT", 2, callbacks?.onHint);
    schedule(togetherMs, "HESITATION_TOGETHER", 3, callbacks?.onTogether);
  }

  /** Preempts speech/body immediately on mid-speech tap; enforces 10s ack cooldown. */
  onMidSpeechInterrupt(source: "answer" | "teacher" | "repeat"): { shouldPlayAck: boolean } {
    if (!this.flags.interrupt) return { shouldPlayAck: false };
    this.clearTimers();
    this.hesitationStage = 0;
    const prio = BEHAVIOR_PRIORITY.MID_SPEECH_INTERRUPT;
    this.activeBodyPriority = prio;
    const now = Date.now();
    const cfg = this.getConfig();
    const shouldPlayAck =
      source !== "answer" && now - this.lastInterruptAt >= cfg.interruptCooldownMs;
    if (shouldPlayAck) this.lastInterruptAt = now;
    this.record("MID_SPEECH_INTERRUPT", `source=${source},ack=${shouldPlayAck}`);
    return { shouldPlayAck };
  }

  /** Records answer result & classifies off-by-one math mistakes + on-device memory. */
  onAnswer(questionId: string, correct: boolean, mathInfo?: { chosen: number; answer: number }): {
    mistake: MathMistakeInfo;
    isMemoryWin: boolean;
  } {
    this.clearTimers();
    this.hesitationStage = 0;
    this.activeBodyPriority = BEHAVIOR_PRIORITY.ANSWER_RESULT;
    this.state = "FEEDBACK";
    this.questionCounter += 1;

    const missed = this.ensureMissed();
    let isMemoryWin = false;
    if (correct) {
      if (
        this.flags.memoryCallback &&
        missed.has(questionId) &&
        this.questionCounter - this.lastMemoryCallbackQ >= MEMORY_COOLDOWN_QS
      ) {
        isMemoryWin = true;
        this.lastMemoryCallbackQ = this.questionCounter;
        missed.delete(questionId);
        saveMissedSet(missed);
        this.record("MEMORY_CALLBACK", `win:${questionId}`);
      }
      this.record("ANSWER_RESULT", `correct:${questionId}`);
      return { mistake: { kind: "generic", delta: 0 }, isMemoryWin };
    }

    // Wrong answer — remember locally on device (zero child PII)
    missed.add(questionId);
    saveMissedSet(missed);
    const mistake =
      this.flags.offByOne && mathInfo
        ? classifyMathMistake(mathInfo.chosen, mathInfo.answer)
        : { kind: "generic" as const, delta: 0 };
    this.record("ANSWER_RESULT", `wrong:${questionId}:${mistake.kind}`);
    if (mistake.kind !== "generic") {
      this.record("WRONG_SPECIFIC", `${mistake.kind}(delta=${mistake.delta})`);
    }
    return { mistake, isMemoryWin: false };
  }

  onExit(): void {
    this.clearTimers();
    this.turnId += 1;
    this.activeBodyPriority = BEHAVIOR_PRIORITY.EXIT;
    this.hesitationStage = 0;
    this.state = "LOADING";
    this.record("EXIT");
  }
}

export const behaviorController = new BehaviorController();
