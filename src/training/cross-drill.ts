// Exercice « Croix » : mélange guidé, inspection, croix blanche chronométrée (arrêt tout seul
// dès qu'elle est faite), comparée à la croix optimale. Logique pure ; affichage dans
// ui/cross-drill.ts.

import { countMoves } from "../cube/cross";
import { applyAlg, applyMove } from "../cube/facelets";
import { switchFrame } from "../cube/setup";

/** Une croix faite. */
export interface CrossAttempt {
  /** Premier mouvement → mouvement qui termine la croix (ms). */
  timeMs: number;
  /** Mouvements faits (R2 = 1). */
  moves: number;
  /** Mouvements de la croix optimale. */
  optimal: number;
  /** Arrêts de plus de CROSS_PAUSE_MS entre deux mouvements (0 = croix faite d'une traite). */
  pauses: number;
  /** Temps d'inspection (fin du mélange → premier mouvement, ms). */
  inspectionMs: number;
}

/** Pause dans une croix : un vrai arrêt (ralentir pour réfléchir n'en est pas un). */
export const CROSS_PAUSE_MS = 1000;

/** Résultat d'une croix d'après ses mouvements (repère cube) et leurs heures (ms). */
export function crossAttempt(moves: readonly string[], times: readonly number[], optimal: number, inspectionMs: number): CrossAttempt {
  let pauses = 0;
  for (let i = 1; i < times.length; i++) if (times[i] - times[i - 1] > CROSS_PAUSE_MS) pauses++;
  return {
    timeMs: times.length ? times[times.length - 1] - times[0] : 0,
    moves: countMoves(moves),
    optimal,
    pauses,
    inspectionMs,
  };
}

export interface CrossStats {
  count: number;
  avgTimeMs: number;
  avgMoves: number;
  avgOptimal: number;
  /** Croix faites en autant de mouvements que l'optimal. */
  optimalCount: number;
  /** Croix faites d'une traite (sans pause). */
  fluentCount: number;
}

export function crossStats(list: readonly CrossAttempt[]): CrossStats | null {
  if (list.length === 0) return null;
  const avg = (f: (a: CrossAttempt) => number) => list.reduce((s, a) => s + f(a), 0) / list.length;
  return {
    count: list.length,
    avgTimeMs: avg((a) => a.timeMs),
    avgMoves: avg((a) => a.moves),
    avgOptimal: avg((a) => a.optimal),
    optimalCount: list.filter((a) => a.moves <= a.optimal).length,
    fluentCount: list.filter((a) => a.pauses === 0).length,
  };
}

/** Évaluation d'une croix. */
export type CrossGrade = "perfect" | "good" | "average" | "poor";

export const GRADE_LABEL: Record<CrossGrade, string> = { perfect: "Parfait", good: "Très bien", average: "Bien", poor: "Perfectible" };

/**
 * La note porte d'abord sur les mouvements (ce qu'on apprend en premier) ; les pauses ne
 * comptent que pour « Parfait » et pour départager un mouvement de trop.
 * Parfait : optimale, d'une traite. Très bien : optimale, ou un mouvement de trop d'une
 * traite. Bien : 2 mouvements de trop au plus. Perfectible : au-delà.
 */
export function crossGrade(a: Pick<CrossAttempt, "moves" | "optimal" | "pauses">): CrossGrade {
  const over = a.moves - a.optimal;
  if (over <= 0 && a.pauses === 0) return "perfect";
  if (over <= 0 || (over === 1 && a.pauses === 0)) return "good";
  if (over <= 2) return "average";
  return "poor";
}

// --- Astuces liées à la croix qui vient d'être faite (repère cube : blanc = U) ---------

/** Arêtes blanches : emplacement (autocollant blanc, autocollant de côté), face et nom de la couleur de côté. */
const CROSS_EDGES = [
  { stickers: [7, 19], side: 22, name: "verte" },
  { stickers: [5, 10], side: 13, name: "rouge" },
  { stickers: [1, 46], side: 49, name: "bleue" },
  { stickers: [3, 37], side: 40, name: "orange" },
] as const;

const edgeSolved = (f: string, e: (typeof CROSS_EDGES)[number]) => f[e.stickers[0]] === f[4] && f[e.stickers[1]] === f[e.side];
const ALL_MOVES = ["U", "R", "F", "D", "L", "B"].flatMap((m) => [`${m}2`, m, `${m}'`]);

/** « la verte et la rouge », « la verte, la rouge et la bleue ». */
function names(list: readonly string[]): string {
  const la = list.map((n) => (n === "orange" ? "l'orange" : `la ${n}`));
  return la.length > 1 ? `${la.slice(0, -1).join(", ")} et ${la.at(-1)}` : la[0];
}

/**
 * Astuce pour cette croix, d'après l'état après le mélange, une croix optimale et les
 * quarts de tour faits (tout en repère cube) ; null si aucune ne s'applique.
 * 1. Placement relatif : l'optimale tourne la face blanche, le joueur non.
 * 2. Arêtes déjà bien placées les unes par rapport aux autres sur la face blanche.
 * 3. Arête qui se plaçait en un seul mouvement.
 */
export function crossTip(start: string, optimal: string, played: readonly string[]): string | null {
  const turnsWhite = (moves: readonly string[]) => moves.some((m) => m[0] === "U");
  if (turnsWhite(optimal.split(" ").filter(Boolean)) && !turnsWhite(played)) {
    return "Place les arêtes les unes par rapport aux autres (la verte en face de la bleue, la rouge à côté de la verte…), puis aligne tout d'un seul tour de la face blanche : pas besoin de mettre chaque arête au bon centre une par une.";
  }
  // Arêtes déjà ensemble : bien placées à un tour de la face blanche près.
  for (const auf of ["", "U", "U2", "U'"]) {
    const s = auf ? applyAlg(start, auf) : start;
    const together = CROSS_EDGES.filter((e) => edgeSolved(s, e));
    if (together.length >= 2 && together.length < 4) {
      return `${names(together.map((e) => e.name)).replace(/^l/, "L")} étaient déjà bien placées les unes par rapport aux autres sur la face blanche : garde-les ensemble et place les autres autour.`;
    }
  }
  // Arête en un seul mouvement (hors face blanche, demi-tours d'abord).
  for (const e of CROSS_EDGES) {
    if (edgeSolved(start, e)) continue;
    const m = ALL_MOVES.find((mv) => mv[0] !== "U" && edgeSolved(applyMove(start, mv), e));
    if (m) return `L'arête ${e.name} se plaçait en un seul mouvement : ${switchFrame(m)}. Commence par les arêtes faciles.`;
  }
  return null;
}

/**
 * Commentaire d'une croix : d'abord ce qui est bien (comparé aussi aux croix d'avant de la
 * séance), puis un seul conseil au plus, lié à cette croix (`ctx` : état après le mélange,
 * croix optimale et quarts de tour faits, repère cube).
 */
export function crossFeedback(
  a: CrossAttempt,
  before: readonly CrossAttempt[],
  ctx?: { start: string; optimal: string; played: readonly string[] },
): { praise: string[]; tip: string | null } {
  const over = a.moves - a.optimal;
  const praise: string[] = [];
  if (over <= 0) praise.push("Croix optimale !");
  else if (over === 1) praise.push("Seulement 1 mouvement de plus que l'optimal !");
  else if (over === 2) praise.push("2 mouvements de plus que l'optimal : tout près.");
  if (a.pauses === 0) praise.push("D'une traite !");
  const prev = before.at(-1);
  if (prev && a.pauses > 0 && a.pauses < prev.pauses) {
    const d = prev.pauses - a.pauses;
    praise.push(`${d} pause${d > 1 ? "s" : ""} de moins que la croix d'avant.`);
  }
  if (over > 0 && before.length >= 2 && before.every((b) => b.moves - b.optimal > over)) praise.push("Ta croix la plus proche de l'optimal de la séance.");
  const optimals = [...before, a].filter((b) => b.moves <= b.optimal).length;
  if (over <= 0 && optimals >= 2) praise.push(`${optimals}e croix optimale de la séance.`);
  if (praise.length === 0) praise.push(`Croix faite en ${a.moves} mouvements (optimal : ${a.optimal}).`);
  // Conseil seulement s'il y avait plus court.
  const tip =
    over <= 0
      ? null
      : ((ctx && crossTip(ctx.start, ctx.optimal, ctx.played)) ??
        (over > 2 ? "Regarde la solution optimale et rejoue-la en 3D : il y avait plus court." : null));
  return { praise, tip };
}

/** Croix optimales d'affilée à la fin de la liste (série en cours). */
export function optimalStreak(list: readonly Pick<CrossAttempt, "moves" | "optimal">[]): number {
  let n = 0;
  for (let i = list.length - 1; i >= 0 && list[i].moves <= list[i].optimal; i--) n++;
  return n;
}

/** Répartition des évaluations. */
export function gradeCounts(list: readonly CrossAttempt[]): Record<CrossGrade, number> {
  const out: Record<CrossGrade, number> = { perfect: 0, good: 0, average: 0, poor: 0 };
  for (const a of list) out[crossGrade(a)]++;
  return out;
}

/** Durée d'inspection conseillée (WCA). */
export const INSPECTION_MS = 15000;
