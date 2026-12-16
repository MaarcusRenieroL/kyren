/**
 * Ephemeral in-memory presence store for open whiteboards.
 *
 * Maps `boardId -> memberId -> { name, at, cursor }` within the current server
 * process, deduplicated per member. Entries expire after `PRESENCE_MS` (6s)
 * and empty boards are pruned on every check-in.
 */
const viewers = new Map<
  string,
  Map<
    string,
    { name: string; at: number; cursor: { x: number; y: number } | null }
  >
>();

/** Someone is "here" until 6 seconds after their last check-in. */
export const PRESENCE_MS = 6_000;

export type PresenceEntry = {
  id: string;
  name: string;
  cursor: { x: number; y: number } | null;
};

export function updatePresence(
  boardId: string,
  memberId: string,
  name: string,
  cursor: { x: number; y: number } | null,
  now = Date.now(),
): PresenceEntry[] {
  const here = viewers.get(boardId) ?? new Map();
  here.set(memberId, { name, at: now, cursor });
  viewers.set(boardId, here);

  // Forget everyone who has gone quiet, on every board, and boards
  // nobody is on, so the map only holds people looking right now.
  for (const [id, people] of viewers) {
    for (const [viewerId, seen] of people) {
      if (now - seen.at > PRESENCE_MS) people.delete(viewerId);
    }
    if (!people.size) viewers.delete(id);
  }

  return [...here.entries()]
    .filter(([id]) => id !== memberId)
    .map(([id, seen]) => ({ id, name: seen.name, cursor: seen.cursor }));
}

export function clearBoardPresence(boardId: string): void {
  viewers.delete(boardId);
}
