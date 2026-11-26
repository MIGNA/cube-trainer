// Croix optimale : le plus petit nombre de mouvements (tours de faces, R2 = 1) pour faire
// la croix d'une face, et les solutions de cette longueur.
// Seules comptent les 4 arêtes de la croix : 12 emplacements × 2 orientations chacune.
// Une table des distances (parcours en largeur depuis la croix faite, ~190 000 états) est
// calculée une fois, puis chaque recherche suit les distances qui décroissent.
// Couleurs lues par rapport aux centres (repère cube, comme le reste de l'appli).

import { CROSS_GROUPS, FACES, OPPOSITE, allSolved, applyAlg, applyMove, type Face } from "./facelets";

/** Les 2 autocollants de chaque emplacement d'arête (ordre Kociemba : UR UF UL UB DR DF DL DB FR FL BL BR). */
const EDGE_STICKERS: readonly (readonly [number, number])[] = [
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
  [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
];

/** Centre de chaque face (index de son autocollant). */
const CENTER: Record<Face, number> = { U: 4, R: 13, F: 22, D: 31, L: 40, B: 49 };

/** Arêtes de la croix du haut, dans l'ordre de leur emplacement (UR, UF, UL, UB) : face de l'autre couleur. */
const CROSS_SIDES: readonly Face[] = ["R", "F", "L", "B"];

/** Les 18 mouvements : chaque face, quart de tour, demi-tour, quart inverse. */
const MOVES: readonly string[] = FACES.flatMap((f) => [f, `${f}2`, `${f}'`]);

// Un caractère différent par autocollant : appliquer un mouvement donne sa permutation.
const LABELS = Array.from({ length: 54 }, (_, i) => String.fromCharCode(0x100 + i)).join("");

/**
 * Effet d'un mouvement sur les arêtes : l'arête de l'emplacement t va en `to[t]`, retournée
 * si `flip[t]` (son autocollant 0 se retrouve en position 1 du nouvel emplacement).
 */
interface EdgeMove {
  to: number[];
  flip: number[];
}

function edgeMove(move: string): EdgeMove {
  const after = applyMove(LABELS, move);
  const to = new Array<number>(12);
  const flip = new Array<number>(12);
  EDGE_STICKERS.forEach(([a], s) => {
    const src = after.charCodeAt(a) - 0x100;
    const t = EDGE_STICKERS.findIndex((st) => st.includes(src));
    to[t] = s;
    flip[t] = EDGE_STICKERS[t][0] === src ? 0 : 1;
  });
  return { to, flip };
}

let tables: { moves: EdgeMove[]; dist: Uint8Array } | null = null;

/** État d'une arête : emplacement × 2 + orientation (0..23) ; état de la croix : 4 arêtes en base 24. */
const encode = (pieces: readonly number[]) => pieces[0] + 24 * (pieces[1] + 24 * (pieces[2] + 24 * pieces[3]));
const decode = (code: number) => [code % 24, Math.floor(code / 24) % 24, Math.floor(code / 576) % 24, Math.floor(code / 13824)];
const SOLVED_CODE = encode([0, 2, 4, 6]);

function step(code: number, m: EdgeMove): number {
  return encode(decode(code).map((p) => m.to[p >> 1] * 2 + ((p & 1) ^ m.flip[p >> 1])));
}

function getTables(): { moves: EdgeMove[]; dist: Uint8Array } {
  if (tables) return tables;
  const moves = MOVES.map(edgeMove);
  const dist = new Uint8Array(24 ** 4).fill(255);
  dist[SOLVED_CODE] = 0;
  let frontier = [SOLVED_CODE];
  for (let d = 0; frontier.length > 0; d++) {
    const next: number[] = [];
    for (const code of frontier)
      for (const m of moves) {
        const n = step(code, m);
        if (dist[n] === 255) {
          dist[n] = d + 1;
          next.push(n);
        }
      }
    frontier = next;
  }
  tables = { moves, dist };
  return tables;
}

/** Rotation du cube entier qui amène la face X en haut. */
function rotationToUp(face: Face): string {
  return ["", "x", "x2", "x'", "z", "z'"].find((r) => applyAlg(LABELS, r).charCodeAt(CENTER.U) - 0x100 === CENTER[face])!;
}

/** Face d'origine de chaque face après la rotation (pour réécrire les solutions). */
function faceMap(rotation: string): Record<Face, Face> {
  const after = applyAlg(LABELS, rotation);
  return Object.fromEntries(FACES.map((f) => [f, FACES[Math.floor((after.charCodeAt(CENTER[f]) - 0x100) / 9)]])) as Record<Face, Face>;
}

/** État de la croix du haut (couleurs comparées aux centres). */
function crossCode(facelets: string): number {
  const up = facelets[CENTER.U];
  const pieces = [0, 0, 0, 0];
  EDGE_STICKERS.forEach(([a, b], s) => {
    const [ca, cb] = [facelets[a], facelets[b]];
    const ori = ca === up ? 0 : cb === up ? 1 : -1;
    if (ori < 0) return;
    const other = ori === 0 ? cb : ca;
    const piece = CROSS_SIDES.findIndex((f) => facelets[CENTER[f]] === other);
    if (piece >= 0) pieces[piece] = s * 2 + ori;
  });
  return encode(pieces);
}

/** La croix de la face X est-elle faite (arêtes à leur place, couleurs des centres) ? */
export function crossSolved(facelets: string, face: Face): boolean {
  return allSolved(facelets, CROSS_GROUPS[face].cross);
}

export interface OptimalCross {
  /** Nombre de mouvements de la croix optimale (R2 = 1). */
  length: number;
  /** Quelques solutions de cette longueur (repère cube), les plus confortables d'abord. */
  solutions: string[];
}

/**
 * Croix optimale de la face X pour l'état donné (repère cube). Les solutions évitent
 * autant que possible la face arrière (B), moins pratique.
 */
export function optimalCross(facelets: string, face: Face, max = 5): OptimalCross {
  const { moves, dist } = getTables();
  const rotation = rotationToUp(face);
  const back = faceMap(rotation);
  const start = crossCode(rotation ? applyAlg(facelets, rotation) : facelets);
  const length = dist[start];
  const found: string[][] = [];
  const path: number[] = [];
  const LIMIT = 200;
  (function search(code: number, last: number): void {
    if (found.length >= LIMIT) return;
    if (dist[code] === 0) {
      found.push(path.map((i) => MOVES[i]));
      return;
    }
    for (let i = 0; i < MOVES.length; i++) {
      const f = Math.floor(i / 3);
      if (last >= 0) {
        const lf = Math.floor(last / 3);
        // Même face deux fois, ou faces opposées dans les deux ordres : doublons inutiles.
        if (f === lf || (FACES[f] === OPPOSITE[FACES[lf]] && f < lf)) continue;
      }
      const n = step(code, moves[i]);
      if (dist[n] !== dist[code] - 1) continue;
      path.push(i);
      search(n, i);
      path.pop();
    }
  })(start, -1);
  const solutions = found
    .map((s) => s.map((m) => back[m[0] as Face] + m.slice(1)))
    .map((s) => ({ s, cost: s.filter((m) => m[0] === "B").length * 2 + s.filter((m) => m[0] === OPPOSITE[face]).length }))
    .sort((a, b) => a.cost - b.cost)
    .slice(0, max)
    .map(({ s }) => s.join(" "));
  return { length, solutions };
}

/**
 * Mouvements faits (quarts de tour) comptés comme un cubeur : deux quarts de tour identiques
 * d'affilée = un demi-tour (R R = R2 = 1 mouvement) ; un aller-retour (R R') compte 2.
 */
export function countMoves(quarters: readonly string[]): number {
  let n = 0;
  for (let i = 0; i < quarters.length; i++) {
    n++;
    if (quarters[i] === quarters[i + 1]) i++;
  }
  return n;
}
