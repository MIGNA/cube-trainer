// Le modèle à autocollants (dessins) doit faire exactement comme le kpuzzle de cubing.js.

import { beforeAll, describe, expect, it } from "vitest";
import type { KPuzzle } from "cubing/kpuzzle";
import { MEGA_FACES, MEGA_STEPS, RING_GRAY, pieceFaces, piecesBefore, type MegaFace, type Orbit, type PieceTest } from "./megaminx";
import { beforeState, centerAt, frameFor, netRotation, matches, NEIGHBORS, STICKERS, applyMega, drawState, FRONT_VIEW, invertMega, pieceOf, solvedState, stickerPolygon } from "./megaminx-model";

let kp: KPuzzle;
let faces: Record<Orbit, MegaFace[][]>;

beforeAll(async () => {
  const { puzzles } = await import("cubing/puzzles");
  kp = await puzzles.megaminx.kpuzzle();
  faces = pieceFaces(kp);
});

const same = (a: MegaFace[], b: MegaFace[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Compare, position par position, les pièces du modèle et du kpuzzle après une formule. */
function check(alg: string): void {
  const mine = applyMega(solvedState(), alg);
  const theirs = kp.defaultPattern().applyAlg(alg);
  for (const o of ["EDGES", "CORNERS"] as Orbit[]) {
    faces[o].forEach((pos, i) => {
      const piece = faces[o][theirs.patternData[o].pieces[i]];
      const at = STICKERS.findIndex((s) => s.face === pos[0] && same(pieceOf(s), pos));
      expect(pieceOf(STICKERS[mine[at]]), `${alg} : ${o} ${pos}`).toSatisfy((f: MegaFace[]) => same(f, piece));
    });
  }
  // Centres : la face qui est en U, F, R.
  for (const f of ["U", "F", "R"] as MegaFace[]) {
    const at = STICKERS.findIndex((s) => s.face === f && s.near.length === 0);
    const idx = (face: MegaFace) => kp.moveToTransformation(face).transformationData.CENTERS.orientationDelta.findIndex((x) => x !== 0);
    const theirFace = MEGA_FACES.find((x) => idx(x) === theirs.patternData.CENTERS.pieces[idx(f)]);
    expect(STICKERS[mine[at]].face, `${alg} : centre ${f}`).toBe(theirFace);
  }
}

describe("modèle à autocollants du Megaminx", () => {
  it("132 autocollants, 5 voisines par face", () => {
    expect(STICKERS).toHaveLength(132);
    for (const f of MEGA_FACES) expect(NEIGHBORS[f]).toHaveLength(5);
  });

  it("chaque mouvement et rotation comme cubing.js", () => {
    for (const f of MEGA_FACES) check(f);
    for (const r of ["Uv", "Fv", "Rv"]) check(r);
    check("R U2 R' U' F2' BL DR'");
    check("Fv' Fv' Rv' U R U' R' U' F' U F");
  });

  it("formule puis son inverse = résolu", () => {
    const a = "R U2 BL' DL2 Fv U";
    expect(applyMega(applyMega(solvedState(), a), invertMega(a))).toEqual(solvedState());
  });

  it("polygones : centre pentagone, arête quadrilatère, coin quadrilatère", () => {
    const sizes = (n: number) => stickerPolygon(STICKERS.find((s) => s.face === "U" && s.near.length === n)!).length;
    expect([sizes(0), sizes(1), sizes(2)]).toEqual([5, 4, 4]);
  });

  it("vue de face : U, F, R, L visibles", () => {
    const seen = new Set(drawState(solvedState(), FRONT_VIEW).filter((s) => s.center).map((s) => s.color));
    for (const f of ["U", "F", "R", "L"] as MegaFace[]) expect(seen.has(f)).toBe(true);
  });
});

// --- Dessins de la méthode : ce que montrent les images et ce que disent les textes -------

const BELGE_STEPS = [2, 5]; // couronne, arêtes du haut
const touchesWhite = (f: MegaFace) => f === "U" || NEIGHBORS.U.includes(f);
const edgeAt = (st: number[], face: MegaFace, near: MegaFace) => STICKERS[st[STICKERS.findIndex((s) => s.face === face && s.near.length === 1 && s.near[0] === near)]];
const sameSet = (a: readonly MegaFace[], b: readonly MegaFace[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Les pièces faites (tests) restent en place quand on joue `alg` dans la tenue `frame` (sauf `target`). */
function keeps(frame: string, alg: string, done: PieceTest[], target: MegaFace[]): boolean {
  const after = applyMega(solvedState(), `${frame} ${alg}`);
  // Tenue où la formule laisse le Megaminx (elle peut le tourner en entier).
  const expected = applyMega(solvedState(), `${frame} ${netRotation(alg)}`);
  return expected.every((id, i) => {
    const f = pieceOf(STICKERS[id]);
    return sameSet(f, target) || !done.some((t) => matches(t, f)) || after[i] === id;
  });
}

const allPieces = (n: 2 | 3) => {
  const seen = new Map<string, MegaFace[]>();
  for (const s of STICKERS) if (s.near.length === n - 1) seen.set([...pieceOf(s)].sort().join(), pieceOf(s));
  return [...seen.values()];
};

describe("dessins du Belge (couronne, arêtes du haut)", () => {
  it("arête en haut devant, couleur de devant = centre de devant, dessus = centre du côté où elle descend", () => {
    for (const si of BELGE_STEPS)
      MEGA_STEPS[si].algs.forEach((a, i) => {
        const pic = a.picture!;
        const st = applyMega(solvedState(), `${frameFor(pic.top, pic.front)} ${invertMega(a.alg)}`);
        expect(centerAt(st, "U"), a.name).toBe(pic.top);
        expect(edgeAt(st, "F", "U").face, a.name).toBe(centerAt(st, "F"));
        expect(edgeAt(st, "U", "F").face, a.name).toBe(centerAt(st, i === 0 ? "R" : "L"));
        expect(sameSet(pieceOf(edgeAt(st, "F", "U")), pic.piece!), a.name).toBe(true);
      });
  });

  it("règle de la face du haut : celle qui touche les deux couleurs sans toucher le blanc ; le Belge ne casse rien, des deux côtés", () => {
    const [right, left] = MEGA_STEPS[2].algs.map((a) => a.alg);
    for (const si of BELGE_STEPS) {
      const part = MEGA_STEPS[si].parts[0];
      for (const pc of allPieces(2).filter((f) => matches(part.pieces, f))) {
        const [a, b] = pc;
        const tops = NEIGHBORS[a].filter((x) => NEIGHBORS[b].includes(x) && x !== "U" && !touchesWhite(x));
        expect(tops, `${pc}`).toHaveLength(1);
        if (si === 5) expect(tops[0]).toBe("D"); // arêtes du haut : toujours le gris
        const done = [...piecesBefore(si), part.pieces];
        for (const front of [a, b]) {
          const fr = frameFor(tops[0], front);
          const other = front === a ? b : a;
          const st = applyMega(solvedState(), fr);
          const alg = centerAt(st, "R") === other ? right : centerAt(st, "L") === other ? left : null;
          expect(alg, `${pc} devant ${front}`).not.toBeNull();
          expect(keeps(fr, invertMega(alg!), done, pc), `${pc} devant ${front}`).toBe(true);
        }
      }
    }
  });
});

describe("dessins des coins blancs", () => {
  const step = MEGA_STEPS[1];
  const alg = (name: string) => step.algs.find((a) => a.name === name)!;
  const before = (a: (typeof step.algs)[number]) => {
    const fr = frameFor(a.picture!.top, a.picture!.front);
    return a.picture!.setup ? applyMega(solvedState(), `${fr} ${a.picture!.setup}`) : beforeState(fr, a.alg);
  };
  const whiteSticker = STICKERS.findIndex((s) => s.face === "U" && sameSet(s.near, ["F", "R"]));
  /** Position de l'autocollant blanc du coin. */
  const whiteAt = (st: number[]) => STICKERS[st.indexOf(whiteSticker)];
  const star: PieceTest = MEGA_STEPS[0].parts[0].pieces;

  it("où regarde le blanc sur chaque dessin", () => {
    expect(whiteAt(before(alg("Blanc devant")))).toEqual({ face: "F", near: ["U", "R"] });
    expect(whiteAt(before(alg("Blanc à droite")))).toEqual({ face: "R", near: ["U", "F"] });
    expect(whiteAt(before(alg("Blanc en haut")))).toEqual({ face: "U", near: ["F", "R"] });
    const stuck = whiteAt(before(alg("Coin coincé en bas")));
    expect(sameSet(pieceOf(stuck), ["F", "R", "FR"]) && stuck.face !== "FR").toBe(true);
  });

  it("chaque formule : coin posé, ou retour à un cas connu en tournant le haut ; l'étoile ne bouge jamais", () => {
    const home = applyMega(solvedState(), frameFor("FR", "R"));
    const starOk = (st: number[]) => home.every((id, i) => !matches(star, pieceOf(STICKERS[id])) || st[i] === id);
    for (const a of step.algs) expect(starOk(before(a)), a.name).toBe(true);
    for (const n of ["Blanc devant", "Blanc à droite"]) {
      const end = applyMega(before(alg(n)), alg(n).alg);
      expect(whiteAt(end), n).toEqual(whiteAt(applyMega(home, netRotation(alg(n).alg))));
    }
    const known = ["Blanc devant", "Blanc à droite"].map((n) => whiteAt(before(alg(n))));
    const reaches = (st: number[], targets: { face: MegaFace; near: MegaFace[] }[]) =>
      [0, 1, 2, 3, 4].some((k) => targets.some((t) => JSON.stringify(whiteAt(applyMega(st, "U ".repeat(k)))) === JSON.stringify(t)));
    const up = applyMega(before(alg("Blanc en haut")), alg("Blanc en haut").alg);
    expect(starOk(up) && reaches(up, known)).toBe(true);
    const out = applyMega(before(alg("Coin coincé en bas")), alg("Coin coincé en bas").alg);
    expect(starOk(out) && reaches(out, [...known, whiteAt(before(alg("Blanc en haut")))])).toBe(true);
  });

  it("règle de la face du haut pour chaque coin blanc : les gestes ne cassent ni l'étoile ni les autres coins", () => {
    const corner = MEGA_STEPS[1].parts[0].pieces;
    for (const pc of allPieces(3).filter((f) => matches(corner, f))) {
      const [x, y] = pc.filter((f) => f !== "U");
      const top = NEIGHBORS[x].filter((f) => NEIGHBORS[y].includes(f) && f !== "U")[0];
      // Place du coin devant à droite : le coin résolu est en F-R-FR de la tenue.
      const fr = [frameFor(top, x), frameFor(top, y)].find((r) => {
        const st = applyMega(solvedState(), r);
        const i = STICKERS.findIndex((s) => s.face === "F" && sameSet(s.near, ["R", "FR"]));
        return sameSet(pieceOf(STICKERS[st[i]]), pc);
      })!;
      expect(fr, `${pc}`).toBeDefined();
      for (const a of step.algs) expect(keeps(fr, a.alg, [star, corner], pc), `${pc} ${a.name}`).toBe(true);
    }
  });
});

// --- Étapes 4 et 5 : le V de chaque face autour du gris, puis les pointes ------------------

/** Indice de l'autocollant en position (face, voisines) de la tenue. */
const at = (face: MegaFace, near: MegaFace[]) => STICKERS.findIndex((s) => s.face === face && sameSet(s.near, near));
/** Pièce (faces du modèle) qui est, une fois résolue, à la position `pos` de la tenue `frame`. */
const pieceAt = (frame: string, pos: MegaFace[]) => pieceOf(STICKERS[applyMega(solvedState(), frame)[at(pos[0], pos.slice(1))]]);
/** Tests « cette pièce-là ». */
const only = (piece: MegaFace[]): PieceTest => (f) => sameSet(f, piece);
/** La pièce est-elle à sa place, bien tournée, dans l'état `st` (tenue `frame`) ? */
const placed = (st: number[], frame: string, piece: MegaFace[]) => {
  const home = applyMega(solvedState(), frame);
  return home.every((id, i) => !sameSet(pieceOf(STICKERS[id]), piece) || st[i] === id);
};
/** Où est la pièce dans `st` : face de la tenue sous chacun de ses autocollants, par face de pièce. */
const whereIs = (st: number[], piece: MegaFace[]) =>
  Object.fromEntries(piece.map((c) => [c, STICKERS[st.indexOf(at(c, piece.filter((x) => x !== c)))]]));

describe("étape 4 : le V de chaque face autour du gris (puits puis murs)", () => {
  const step = MEGA_STEPS[3];
  const alg = (name: string) => step.algs.find((a) => a.name === name)!.alg;
  // Positions dans la tenue (gris en haut, la face du V devant) : puits en bas de la face de devant.
  const PUITS: MegaFace[] = ["F", "FR", "FL"], RIGHT: MegaFace[] = ["F", "FR"], LEFT: MegaFace[] = ["F", "FL"];
  // Ce que disent les textes : position de départ (sur la face grise) et couleur du dessus
  // (centre de la tenue dont la couleur est sur le dessus).
  const CASES: { name: string; target: MegaFace[]; from: MegaFace[]; top: MegaFace; also?: Record<string, MegaFace> }[] = [
    { name: "Le puits : couleur de droite dessus", target: PUITS, from: ["U", "F", "R"], top: "FR", also: { F: "F" } },
    { name: "Le puits : couleur de devant dessus", target: PUITS, from: ["U", "F", "R"], top: "F" },
    { name: "Le puits : couleur de gauche dessus", target: PUITS, from: ["U", "F", "R"], top: "FL" },
    { name: "Le mur de droite", target: RIGHT, from: ["U", "L"], top: "F", also: { FR: "L" } },
    { name: "Le mur de droite, arête retournée", target: RIGHT, from: ["U", "F"], top: "FR", also: { F: "F" } },
    { name: "Le mur de gauche", target: LEFT, from: ["U", "R"], top: "F", also: { FL: "R" } },
    { name: "Le mur de gauche, arête retournée", target: LEFT, from: ["U", "F"], top: "FL", also: { F: "F" } },
  ];

  it("chaque formule a son cas dans les textes", () => {
    expect(step.algs.map((a) => a.name)).toEqual(CASES.map((c) => c.name));
  });

  it("sur chaque face, même la dernière : pièce prise sur la face grise comme le dit le texte, posée, rien de cassé", () => {
    for (const x of RING_GRAY) {
      const frame = frameFor("D", x);
      const home = applyMega(solvedState(), frame);
      const colorOf = (pos: MegaFace) => centerAt(home, pos);
      // Les autres V sont finis ; dans ce V, le puits est posé avant les murs (et l'autre mur aussi, au pire).
      const others = step.parts.filter((p) => !p.pieces(pieceAt(frame, PUITS), "CORNERS")).map((p) => p.pieces);
      for (const c of CASES) {
        const piece = pieceAt(frame, c.target);
        const inV = c.target === PUITS ? [] : [PUITS, c.target === RIGHT ? LEFT : RIGHT].map((pos) => only(pieceAt(frame, pos)));
        const done = [...piecesBefore(3), ...others, ...inV];
        const st = beforeState(frame, alg(c.name));
        const w = whereIs(st, piece);
        // Position de départ : la pièce occupe `from`, la couleur `top` sur la face grise.
        expect(sameSet(pieceOf(w[piece[0]]), c.from), `${x} ${c.name} position`).toBe(true);
        const onTop = piece.find((col) => w[col].face === "U")!;
        expect(onTop, `${x} ${c.name} dessus`).toBe(colorOf(c.top));
        for (const [pos, face] of Object.entries(c.also ?? {})) expect(w[colorOf(pos as MegaFace)].face, `${x} ${c.name} ${pos}`).toBe(face);
        // Le texte nomme l'exemple de la crème : la pièce du dessin est bien celle-là.
        if (x === "FR") expect(sameSet(piece, step.algs.find((a) => a.name === c.name)!.picture!.piece!)).toBe(true);
        expect(keeps(frame, alg(c.name), done, piece), `${x} ${c.name} casse`).toBe(true);
        expect(placed(applyMega(st, alg(c.name)), frame, piece), `${x} ${c.name} posée`).toBe(true);
      }
    }
  });

  it("astuces : puits ressorti en tournant la face de devant de deux crans, mur ressorti par la formule à l'envers", () => {
    for (const x of RING_GRAY) {
      const frame = frameFor("D", x);
      const others = step.parts.filter((p) => !p.pieces(pieceAt(frame, PUITS), "CORNERS")).map((p) => p.pieces);
      const onTop = (st: number[], piece: MegaFace[]) => Object.values(whereIs(st, piece)).some((s) => s.face === "U");
      const puits = pieceAt(frame, PUITS);
      expect(keeps(frame, "F2", [...piecesBefore(3), ...others], puits)).toBe(true);
      expect(onTop(applyMega(solvedState(), `${frame} F2`), puits)).toBe(true);
      for (const [pos, other, out] of [[RIGHT, LEFT, "F L F L' F'"], [LEFT, RIGHT, "F' R' F' R F"]] as const) {
        const piece = pieceAt(frame, pos);
        const done = [...piecesBefore(3), ...others, only(puits), only(pieceAt(frame, other))];
        expect(keeps(frame, out, done, piece), `${x} ${out}`).toBe(true);
        expect(onTop(applyMega(solvedState(), `${frame} ${out}`), piece), `${x} ${out}`).toBe(true);
      }
      expect(step.tips!.join(" ")).toContain("F L F L' F'");
      expect(step.tips!.join(" ")).toContain("F' R' F' R F");
    }
  });
});

describe("étape 5 : les pointes des triangles, gestes des coins blancs", () => {
  const step = MEGA_STEPS[4];
  const alg = (start: string) => step.algs.find((a) => a.name.startsWith(start))!;
  const SLOT: MegaFace[] = ["F", "R", "FR"]; // en bas à droite de la face de devant (comme les coins blancs)
  /** Tenue gris en haut où la pointe est à sa place en bas à droite. */
  const frameOf = (tip: MegaFace[]) => tip.filter((f) => RING_GRAY.includes(f)).map((g) => frameFor("D", g)).find((fr) => sameSet(pieceAt(fr, SLOT), tip))!;
  const tips = allPieces(3).filter((f) => matches(step.parts[0].pieces, f));
  const before = (a: (typeof step.algs)[number]) => {
    const fr = frameFor(a.picture!.top, a.picture!.front);
    return a.picture!.setup ? applyMega(solvedState(), `${fr} ${a.picture!.setup}`) : beforeState(fr, a.alg);
  };
  // Pointe du triangle vert (dessins) : couleur du triangle = vert (F du modèle).
  const greenAt = (st: number[]) => STICKERS[st.indexOf(at("F", ["FR", "FL"]))];

  it("5 pointes, chacune a une tenue où sa place est en bas à droite ; les dessins montrent la pointe du vert", () => {
    expect(tips).toHaveLength(5);
    for (const t of tips) expect(frameOf(t), `${t}`).toBeDefined();
    for (const a of step.algs) expect(sameSet(a.picture!.piece!, ["F", "FR", "FL"])).toBe(true);
    expect(sameSet(pieceAt(frameFor("D", "FR"), SLOT), ["F", "FR", "FL"])).toBe(true);
  });

  it("où regarde la couleur du triangle sur chaque dessin", () => {
    expect(greenAt(before(alg("Couleur du triangle devant")))).toEqual({ face: "F", near: ["U", "R"] });
    expect(greenAt(before(alg("Couleur du triangle à droite")))).toEqual({ face: "R", near: ["U", "F"] });
    expect(greenAt(before(alg("Couleur du triangle en haut")))).toEqual({ face: "U", near: ["F", "R"] });
    const stuck = greenAt(before(alg("Coin coincé")));
    expect(sameSet(pieceOf(stuck), SLOT) && stuck.face !== "FR").toBe(true);
  });

  it("chaque formule : pointe posée, ou retour à un cas connu en tournant le haut ; rien de cassé sur le dessin", () => {
    const home = applyMega(solvedState(), frameFor("D", "FR"));
    const done = piecesBefore(4);
    const intact = (st: number[]) => home.every((id, i) => !done.some((t) => matches(t, pieceOf(STICKERS[id]))) || st[i] === id);
    for (const a of step.algs) expect(intact(before(a)), a.name).toBe(true);
    for (const n of ["Couleur du triangle devant", "Couleur du triangle à droite"]) {
      const end = applyMega(before(alg(n)), alg(n).alg);
      expect(greenAt(end), n).toEqual(greenAt(applyMega(home, netRotation(alg(n).alg))));
    }
    const known = ["Couleur du triangle devant", "Couleur du triangle à droite"].map((n) => greenAt(before(alg(n))));
    const reaches = (st: number[], targets: { face: MegaFace; near: MegaFace[] }[]) =>
      [0, 1, 2, 3, 4].some((k) => targets.some((t) => JSON.stringify(greenAt(applyMega(st, "U ".repeat(k)))) === JSON.stringify(t)));
    const up = applyMega(before(alg("Couleur du triangle en haut")), alg("Couleur du triangle en haut").alg);
    expect(intact(up) && reaches(up, known)).toBe(true);
    const out = applyMega(before(alg("Coin coincé")), alg("Coin coincé").alg);
    expect(intact(out) && reaches(out, [...known, greenAt(before(alg("Couleur du triangle en haut")))])).toBe(true);
  });

  it("sur chaque pointe, même la dernière : les gestes ne cassent rien (V, autres pointes)", () => {
    for (const t of tips) {
      const fr = frameOf(t);
      const done = [...piecesBefore(4), (f: readonly MegaFace[], o: Orbit) => step.parts[0].pieces(f, o) && !sameSet(f, t)];
      for (const a of step.algs) expect(keeps(fr, a.alg, done, t), `${t} ${a.name}`).toBe(true);
    }
  });

  it("astuce de l'étape 4 : une pièce d'un V coincée à la place d'une pointe sort avec « coin coincé »", () => {
    const stuck = alg("Coin coincé").alg;
    for (const t of tips) {
      const fr = frameOf(t);
      // Le geste sort ce qui est à la place de la pointe sans toucher aux V finis.
      expect(keeps(fr, stuck, piecesBefore(4), t), `${t}`).toBe(true);
      const w = whereIs(applyMega(solvedState(), `${fr} ${stuck}`), t);
      expect(Object.values(w).some((s) => s.face === "U"), `${t}`).toBe(true);
    }
  });
});
