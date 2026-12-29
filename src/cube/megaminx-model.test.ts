// Le modèle à autocollants (dessins) doit faire exactement comme le kpuzzle de cubing.js.

import { beforeAll, describe, expect, it } from "vitest";
import type { KPuzzle } from "cubing/kpuzzle";
import { MEGA_FACES, MEGA_STEPS, pieceFaces, piecesBefore, type MegaFace, type Orbit } from "./megaminx";
import { matches, NEIGHBORS, STICKERS, applyMega, drawState, FRONT_VIEW, invertMega, pieceOf, solvedState, stickerPolygon } from "./megaminx-model";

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

describe("dessins du Belge (couronne)", () => {
  const step = MEGA_STEPS[2];
  const centerAt = (st: number[], f: MegaFace) => STICKERS[st[STICKERS.findIndex((s) => s.face === f && !s.near.length)]].face;
  const at = (st: number[], face: MegaFace, near: MegaFace) => STICKERS[st[STICKERS.findIndex((s) => s.face === face && s.near.length === 1 && s.near[0] === near)]];

  it("arête en haut devant, couleur de devant = centre de devant, dessus = centre du côté où elle descend", () => {
    step.algs.forEach((a, i) => {
      const side: MegaFace = i === 0 ? "R" : "L";
      const st = applyMega(solvedState(), `${a.picture!.frame} ${invertMega(a.alg)}`);
      expect(centerAt(st, "U"), a.name).toBe("FR"); // crème en haut
      expect(at(st, "F", "U").face, a.name).toBe(centerAt(st, "F"));
      expect(at(st, "U", "F").face, a.name).toBe(centerAt(st, side));
      expect(pieceOf(at(st, "F", "U")).sort(), a.name).toEqual([...a.picture!.piece].sort());
    });
  });

  it("le Belge ne casse rien de fait (étoile, coins blancs, autres arêtes de la couronne)", () => {
    const done = [...piecesBefore(2), ...step.parts.map((p) => p.pieces)];
    step.algs.forEach((a) => {
      const home = applyMega(solvedState(), a.picture!.frame);
      const before = applyMega(home, invertMega(a.alg));
      home.forEach((id, i) => {
        const f = pieceOf(STICKERS[id]);
        const isTarget = a.picture!.piece.every((x) => f.includes(x)) && f.length === 2;
        if (!isTarget && done.some((t) => matches(t, f))) expect(before[i], `${a.name} : ${f}`).toBe(id);
      });
    });
  });
});
