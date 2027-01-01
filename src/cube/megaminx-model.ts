// Modèle à autocollants du Megaminx, calculé par géométrie (dodécaèdre), pour les dessins fixes
// de la page Megaminx. Mêmes noms de faces et mêmes mouvements que cubing.js (vérifié par
// megaminx-model.test.ts contre son kpuzzle) : un autocollant = (face, faces voisines dont il
// touche le bord) ; centre = aucune, arête = une, coin = deux.

import { MEGA_FACES, type MegaFace, type Orbit, type PieceTest } from "./megaminx";

export type Vec3 = [number, number, number];

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const norm = (a: Vec3): Vec3 => scale(a, 1 / Math.sqrt(dot(a, a)));

// Repère : x à droite, y vers l'arrière, z en haut. U en haut, F devant (vers -y).
const PHI = Math.atan(0.5);
const ring = (deg: number, up: boolean): Vec3 => {
  const a = (deg * Math.PI) / 180;
  return [Math.cos(PHI) * Math.cos(a), Math.cos(PHI) * Math.sin(a), up ? Math.sin(PHI) : -Math.sin(PHI)];
};

/** Normale sortante de chaque face (plan de la face : n·p = 1). */
export const NORMAL: Record<MegaFace, Vec3> = {
  U: [0, 0, 1],
  D: [0, 0, -1],
  F: ring(-90, true),
  R: ring(-18, true),
  BR: ring(54, true),
  BL: ring(126, true),
  L: ring(198, true),
  B: ring(90, false),
  DR: ring(18, false),
  FR: ring(-54, false),
  FL: ring(-126, false),
  DL: ring(162, false),
};

/** Faces voisines (qui partagent un bord). */
export const NEIGHBORS: Record<MegaFace, MegaFace[]> = Object.fromEntries(
  MEGA_FACES.map((a) => [a, MEGA_FACES.filter((b) => b !== a && dot(NORMAL[a], NORMAL[b]) > 0.4)]),
) as Record<MegaFace, MegaFace[]>;

export interface Sticker {
  face: MegaFace;
  /** Voisines dont l'autocollant touche le bord (triées dans l'ordre de MEGA_FACES). */
  near: MegaFace[];
}

const order = (fs: MegaFace[]) => [...fs].sort((a, b) => MEGA_FACES.indexOf(a) - MEGA_FACES.indexOf(b));
const key = (s: Sticker) => `${s.face}:${s.near.join(",")}`;

/** Les 132 autocollants (positions), dans un ordre fixe. */
export const STICKERS: Sticker[] = MEGA_FACES.flatMap((face) => {
  const nb = NEIGHBORS[face];
  const corners = nb.flatMap((b, i) => nb.slice(i + 1).filter((c) => NEIGHBORS[b].includes(c)).map((c) => order([b, c])));
  return [{ face, near: [] }, ...nb.map((b) => ({ face, near: [b] })), ...corners.map((near) => ({ face, near }))];
});
const INDEX = new Map(STICKERS.map((s, i) => [key(s), i]));

/** Faces de la pièce d'un autocollant. */
export const pieceOf = (s: Sticker): MegaFace[] => [s.face, ...s.near];

function rotate(p: Vec3, axis: Vec3, angle: number): Vec3 {
  // Formule de Rodrigues.
  const c = Math.cos(angle), s = Math.sin(angle);
  return add(add(scale(p, c), scale(cross(axis, p), s)), scale(axis, dot(axis, p) * (1 - c)));
}

const nearestFace = (p: Vec3): MegaFace => MEGA_FACES.reduce((best, f) => (dot(NORMAL[f], p) > dot(NORMAL[best], p) ? f : best));

/** Permutation d'un cinquième de tour dans le sens des aiguilles d'une montre : perm[i] = nouvelle position de l'autocollant i. */
function quintPerm(axisFace: MegaFace, whole: boolean): number[] {
  const axis = NORMAL[axisFace];
  const map = Object.fromEntries(MEGA_FACES.map((f) => [f, nearestFace(rotate(NORMAL[f], axis, (-2 * Math.PI) / 5))])) as Record<MegaFace, MegaFace>;
  return STICKERS.map((s, i) => {
    if (!whole && s.face !== axisFace && !s.near.includes(axisFace)) return i;
    return INDEX.get(key({ face: map[s.face], near: order(s.near.map((f) => map[f])) }))!;
  });
}

const PERMS = new Map<string, number[]>();
function perm(base: string): number[] {
  let p = PERMS.get(base);
  if (!p) {
    const whole = base.endsWith("v");
    p = quintPerm((whole ? base.slice(0, -1) : base) as MegaFace, whole);
    PERMS.set(base, p);
  }
  return p;
}

/** État : pour chaque position, l'autocollant (indice à l'état résolu) qui s'y trouve. */
export type MegaState = number[];

export const solvedState = (): MegaState => STICKERS.map((_, i) => i);

/** Applique une formule (faces cubing.js, rotations Uv Fv Rv ; « 2 » = deux crans). */
export function applyMega(state: MegaState, alg: string): MegaState {
  let s = state;
  for (const tok of alg.split(/\s+/).filter(Boolean)) {
    const m = /^([A-Z]+v?)(\d*)('?)$/.exec(tok);
    if (!m || !(m[1].replace(/v$/, "") in NORMAL)) throw new Error(`Mouvement inconnu : ${tok}`);
    const n = (((Number(m[2] || 1) * (m[3] ? -1 : 1)) % 5) + 5) % 5;
    const p = perm(m[1]);
    for (let k = 0; k < n; k++) {
      const next = s.slice();
      s.forEach((id, i) => (next[p[i]] = id));
      s = next;
    }
  }
  return s;
}

/** Inverse d'une formule. */
export const invertMega = (alg: string): string =>
  alg
    .split(/\s+/)
    .filter(Boolean)
    .reverse()
    .map((t) => (t.endsWith("'") ? t.slice(0, -1) : `${t}'`))
    .join(" ");

/** Face (couleur d'origine) du centre qui est à la position `pos`. */
export const centerAt = (state: MegaState, pos: MegaFace): MegaFace => STICKERS[state[STICKERS.findIndex((s) => s.face === pos && s.near.length === 0)]].face;

let rotationList: string[] | null = null;
/** Les 60 rotations du Megaminx entier, en formules (Uv, Fv, Rv). */
export function rotations(): string[] {
  if (rotationList) return rotationList;
  const seen = new Map<string, string>([[solvedState().join(), ""]]);
  let frontier = [""];
  while (frontier.length) {
    const next: string[] = [];
    for (const a of frontier)
      for (const g of ["Uv", "Fv", "Rv"]) {
        const b = `${a} ${g}`.trim();
        const k = applyMega(solvedState(), b).join();
        if (!seen.has(k)) {
          seen.set(k, b);
          next.push(b);
        }
      }
    frontier = next;
  }
  return (rotationList = [...seen.values()]);
}

/** Rotation (depuis le modèle) qui met la face `top` en haut et `front` devant. */
export function frameFor(top: MegaFace, front: MegaFace): string {
  const r = rotations().find((a) => {
    const st = applyMega(solvedState(), a);
    return centerAt(st, "U") === top && centerAt(st, "F") === front;
  });
  if (r === undefined) throw new Error(`Pas de tenue ${top} en haut, ${front} devant`);
  return r;
}

/** Rotation d'ensemble que fait une formule (Uv… non compensés), en formule ; "" si aucune. */
export function netRotation(alg: string): string {
  const st = applyMega(solvedState(), alg);
  const same = (r: string) => {
    const q = applyMega(solvedState(), r);
    return MEGA_FACES.every((f) => centerAt(q, f) === centerAt(st, f));
  };
  return rotations().find(same)!;
}

/**
 * État juste avant une formule : Megaminx tenu selon `frame` au départ, et résolu une fois la
 * formule jouée (dans la tenue où la formule le laisse, si elle tourne tout le Megaminx).
 */
export const beforeState = (frame: string, alg: string): MegaState => applyMega(solvedState(), `${frame} ${netRotation(alg)} ${invertMega(alg)}`);

// --- Dessin -----------------------------------------------------------------------------

/** Profondeur des coupes (sur une face, les tranches des voisines) ; règle l'aspect seulement. */
const CUT = 0.3;

function vertex(a: MegaFace, b: MegaFace, c: MegaFace): Vec3 {
  // Point commun aux trois plans n·p = 1 (règle de Cramer).
  const [na, nb, nc] = [NORMAL[a], NORMAL[b], NORMAL[c]];
  const det = dot(na, cross(nb, nc));
  return scale(add(add(cross(nb, nc), cross(nc, na)), cross(na, nb)), 1 / det);
}

/** Polygone d'un autocollant (dans le plan de sa face). */
export function stickerPolygon(s: Sticker): Vec3[] {
  const nb = NEIGHBORS[s.face];
  const center = NORMAL[s.face];
  // Sommets de la face, dans l'ordre autour de la normale.
  const ref = norm(cross(center, NORMAL[nb[0]]));
  const other = cross(center, ref);
  const verts = nb
    .flatMap((b, i) => nb.slice(i + 1).filter((c) => NEIGHBORS[b].includes(c)).map((c) => vertex(s.face, b, c)))
    .sort((p, q) => Math.atan2(dot(p, other), dot(p, ref)) - Math.atan2(dot(q, other), dot(q, ref)));
  // Découpe : près du bord de b (n_b·p ≥ 1 − CUT) si b fait partie de `near`, loin sinon.
  let poly = verts;
  for (const b of nb) {
    const n = NORMAL[b];
    const inside = (p: Vec3) => (s.near.includes(b) ? dot(n, p) >= 1 - CUT : dot(n, p) <= 1 - CUT);
    const out: Vec3[] = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length];
      if (inside(p)) out.push(p);
      if (inside(p) !== inside(q)) {
        const t = (1 - CUT - dot(n, p)) / (dot(n, q) - dot(n, p));
        out.push(add(p, scale(add(q, scale(p, -1)), t)));
      }
    });
    poly = out;
  }
  return poly;
}

export interface View {
  /** Vers l'observateur. */
  toward: Vec3;
  /** Direction qui doit apparaître en haut. */
  up: Vec3;
}

/** Vue de face, la face du haut (U) penchée vers l'observateur : celle des gestes (règle du haut). */
export const FRONT_VIEW: View = { toward: add(NORMAL.F, scale(NORMAL.U, 0.55)), up: NORMAL.U };

/** Vue de dessous (tenue de l'enfant : blanc en bas), le devant en haut de l'image : toute la face blanche et sa couronne. */
export const BELOW_VIEW: View = { toward: add(NORMAL.D, scale(NORMAL.F, 0.4)), up: NORMAL.U };

/** Vue de dessus, le devant légèrement visible : la face du haut de près (face grise). */
export const TOP_VIEW: View = { toward: add(NORMAL.U, scale(NORMAL.F, 0.45)), up: NORMAL.U };

export interface DrawnSticker {
  points: [number, number][];
  /** Face (couleur) de l'autocollant qui est là. */
  color: MegaFace;
  /** Faces de la pièce à laquelle il appartient (identité). */
  piece: MegaFace[];
  center: boolean;
}

/** Autocollants visibles d'un état, projetés (x à droite, y vers le bas). */
export function drawState(state: MegaState, view: View): DrawnSticker[] {
  const v = norm(view.toward);
  const up = norm(add(view.up, scale(v, -dot(view.up, v))));
  const right = cross(up, v);
  const out: DrawnSticker[] = [];
  STICKERS.forEach((pos, i) => {
    if (dot(NORMAL[pos.face], v) < 0.05) return;
    const id = STICKERS[state[i]];
    const poly = stickerPolygon(pos);
    const c = scale(poly.reduce(add, [0, 0, 0] as Vec3), 1 / poly.length);
    // Légèrement rétréci vers son centre pour laisser voir les joints.
    const pts = poly.map((p) => add(c, scale(add(p, scale(c, -1)), 0.88)));
    out.push({ points: pts.map((p) => [dot(p, right), -dot(p, up)]), color: id.face, piece: pieceOf(id), center: id.near.length === 0 });
  });
  return out;
}

/** Orbite d'une pièce d'après ses faces. */
export const orbitOf = (faces: MegaFace[]): Orbit | null => (faces.length === 2 ? "EDGES" : faces.length === 3 ? "CORNERS" : null);

/** Pièce d'un autocollant concernée par un test de pièce (les centres ne le sont jamais). */
export const matches = (test: PieceTest, faces: MegaFace[]): boolean => {
  const o = orbitOf(faces);
  return o !== null && test(faces, o);
};
