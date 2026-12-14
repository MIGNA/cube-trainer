// Épreuves du chrono. Les solves sans champ `event` (tous ceux d'avant) sont des 3x3.

import type { Solve } from "../storage/db";

export type PuzzleEvent = "333" | "minx";

export const EVENTS: readonly PuzzleEvent[] = ["333", "minx"];

export const EVENT_LABEL: Record<PuzzleEvent, string> = { "333": "3x3", minx: "Megaminx" };

export const solveEvent = (s: Pick<Solve, "event">): PuzzleEvent => s.event ?? "333";

/** Solves d'une épreuve, dans le même ordre. */
export function solvesOf<T extends Pick<Solve, "event">>(list: readonly T[], event: PuzzleEvent): T[] {
  return list.filter((s) => solveEvent(s) === event);
}
