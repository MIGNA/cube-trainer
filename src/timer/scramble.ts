// Mélanges.
// - generateScramble() : mélange officiel WCA « random-state » via cubing.js
//   (chargé à la demande, calcul dans un worker). Le premier prend ~1 s, d'où
//   un mélange d'avance gardé en réserve.
// - randomMoveScramble() : secours si cubing.js échoue (20 mouvements aléatoires).

import type { PuzzleEvent } from "./events";

const next = new Map<PuzzleEvent, Promise<string>>();

async function computeScramble(event: PuzzleEvent): Promise<string> {
  try {
    const { randomScrambleForEvent } = await import("cubing/scramble");
    const alg = (await randomScrambleForEvent(event)).toString();
    return event === "minx" ? megaminxLines(alg) : alg;
  } catch (err) {
    console.warn("cubing.js indisponible, mélange aléatoire simple", err);
    return event === "minx" ? randomMegaminxScramble() : randomMoveScramble();
  }
}

/** Renvoie un mélange WCA de l'épreuve (3x3 par défaut) et prépare le suivant en arrière-plan. */
export async function generateScramble(event: PuzzleEvent = "333"): Promise<string> {
  const current = next.get(event) ?? computeScramble(event);
  next.set(event, computeScramble(event));
  return current;
}

/** Mélange Megaminx remis en lignes : une ligne se termine par U ou U' (7 lignes en WCA). */
export function megaminxLines(alg: string): string {
  const lines: string[] = [];
  let line: string[] = [];
  for (const token of alg.split(/\s+/).filter(Boolean)) {
    line.push(token);
    if (token === "U" || token === "U'") {
      lines.push(line.join(" "));
      line = [];
    }
  }
  if (line.length) lines.push(line.join(" "));
  return lines.join("\n");
}

/**
 * Secours Megaminx (notation WCA « Pochmann ») : 7 lignes de 10 mouvements R±± D±± en
 * alternance, chacune terminée par U ou U'. C'est déjà la forme du mélange officiel.
 */
export function randomMegaminxScramble(random: () => number = Math.random): string {
  const pm = () => (random() < 0.5 ? "++" : "--");
  const lines: string[] = [];
  for (let l = 0; l < 7; l++) {
    const moves: string[] = [];
    for (let i = 0; i < 5; i++) moves.push(`R${pm()}`, `D${pm()}`);
    moves.push(random() < 0.5 ? "U" : "U'");
    lines.push(moves.join(" "));
  }
  return lines.join("\n");
}

const FACES = ["U", "D", "R", "L", "F", "B"] as const;
const AXIS: Record<(typeof FACES)[number], number> = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };
const SUFFIXES = ["", "'", "2"] as const;

export function randomMoveScramble(length = 20, random: () => number = Math.random): string {
  const moves: string[] = [];
  let last: (typeof FACES)[number] | null = null;
  let beforeLast: (typeof FACES)[number] | null = null;

  while (moves.length < length) {
    const face = FACES[Math.floor(random() * FACES.length)];
    // Pas deux fois la même face d'affilée (R R'),
    // ni la même face séparée par sa face opposée (R L R).
    if (face === last) continue;
    if (last && beforeLast && face === beforeLast && AXIS[face] === AXIS[last]) continue;

    moves.push(face + SUFFIXES[Math.floor(random() * SUFFIXES.length)]);
    beforeLast = last;
    last = face;
  }
  return moves.join(" ");
}
