import { load } from "./audioCache";
import { say } from "./audioQueue";

export type Phase = "preparing" | "intro" | "question" | "awaiting";

/** Resolves when the work finishes, fails or times out. The lesson never hangs. */
const within = (p: Promise<unknown>, ms: number) =>
  new Promise<"ok" | "error" | "timeout">((resolve) => {
    const t = setTimeout(() => resolve("timeout"), ms);
    p.then(() => "ok" as const, () => "error" as const).then((r) => {
      clearTimeout(t);
      resolve(r);
    });
  });

export function createGate() {
  let open!: () => void;
  const promise = new Promise<void>((r) => (open = r));
  return { promise, open };
}

export async function openLesson(o: {
  teacherId: string; questionId: string;
  introUrl: string; questionUrls: string[]; // question, then the options
  sceneReady: Promise<void>;
  signal: AbortSignal; // abort on leaving the screen, together with cancelAll()
  setPhase: (p: Phase) => void;
  onFallback: () => void; // show the 2D teacher
  onClip?: (index: number) => void; // highlight the option being read
}) {
  o.setPhase("preparing");
  const [scene] = await Promise.all([
    within(o.sceneReady, 6000),
    within(Promise.all([o.introUrl, ...o.questionUrls].map((u) => load(u))), 4000),
  ]);
  if (o.signal.aborted) return;
  if (scene !== "ok") o.onFallback();

  o.setPhase("intro");
  if ((await say(`intro:${o.teacherId}`, [o.introUrl])) === "cancelled") return;
  if (o.signal.aborted) return;

  o.setPhase("question");
  const result = await say(`q:${o.questionId}`, o.questionUrls, { onClip: o.onClip });
  if (result !== "cancelled" && !o.signal.aborted) o.setPhase("awaiting");
}
