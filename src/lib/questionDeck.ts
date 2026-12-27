export type Deck = { queue: string[]; used: string[]; last: string | null };
export const emptyDeck: Deck = { queue: [], used: [], last: null };

/** Unbiased random integer in [0, n) using crypto.getRandomValues. */
function randomInt(n: number): number {
  const limit = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % n;
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** No repeats until every ID in `poolIds` has been shown. Never loops. */
export function draw(deck: Deck, poolIds: string[]): { id: string | null; deck: Deck } {
  const pool = new Set(poolIds);
  if (pool.size === 0) return { id: null, deck };

  let { queue, used } = deck;

  // Mix newly arrived questions into random positions.
  const known = new Set([...queue, ...used]);
  const fresh = [...pool].filter((id) => !known.has(id));
  if (fresh.length) {
    queue = [...queue];
    for (const id of fresh) queue.splice(randomInt(queue.length + 1), 0, id);
  }

  // IDs missing from this pool (offline, other level) stay queued for later.
  let id = queue.find((q) => pool.has(q));
  if (id === undefined) {
    // Cycle complete: reshuffle this pool only.
    const round = shuffle([...pool]);
    if (round.length > 1 && round[0] === deck.last) {
      [round[0], round[round.length - 1]] = [round[round.length - 1], round[0]];
    }
    used = used.filter((u) => !pool.has(u));
    queue = [...queue, ...round];
    id = round[0];
  }

  return {
    id,
    deck: { queue: queue.filter((q) => q !== id), used: [...used, id], last: id },
  };
}
