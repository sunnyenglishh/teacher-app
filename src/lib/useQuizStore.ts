import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Deck, draw, emptyDeck } from "./questionDeck";

export type QuestionRef = { id: string; level: string };
type Phase = "idle" | "asking" | "done";

type QuizState = {
  pool: Record<string, QuestionRef>;
  deck: Deck;
  turn: number;
  phase: Phase;
  currentId: string | null;
  addQuestions: (questions: QuestionRef[]) => void;
  next: (fromTurn: number, level: string) => boolean;
  finish: (fromTurn: number) => void;
};

export const useQuizStore = create<QuizState>()(
  persist(
    (set, get) => ({
      pool: {},
      deck: emptyDeck,
      turn: 0,
      phase: "idle",
      currentId: null,

      // Call with local JSON at startup and again when the online feed arrives.
      // Same ID = same question, so the newer copy replaces the older.
      addQuestions: (questions) =>
        set((s) => ({
          pool: {
            ...s.pool,
            ...Object.fromEntries(questions.map((q) => [String(q.id), q])),
          },
        })),

      // Check and update happen synchronously, so rapid double-taps are rejected.
      next: (fromTurn, level) => {
        const s = get();
        if (fromTurn !== s.turn || s.phase === "asking") return false;

        const ids = Object.keys(s.pool).filter((id) => s.pool[id].level === level);
        const { id, deck } = draw(s.deck, ids);
        if (id === null) return false;

        set({ deck, currentId: id, turn: s.turn + 1, phase: "asking" });
        return true;
      },

      // Call when the answer and explanation are over. Stale turns are ignored.
      finish: (fromTurn) => {
        if (fromTurn === get().turn) set({ phase: "done" });
      },
    }),
    {
      name: "quiz-deck-v1",
      partialize: (s) => ({ deck: s.deck }), // only history survives a reload
    }
  )
);
