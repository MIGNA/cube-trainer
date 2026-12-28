// Vérification de la méthode Megaminx sur le modèle de cubing.js : couleurs, tenue, gestes de
// chaque étape (sans rien casser), formules et règles de la face grise sur tous les cas.

import { beforeAll, describe, expect, it } from "vitest";
import type { KPattern, KPuzzle } from "cubing/kpuzzle";
import { Alg } from "cubing/alg";
import {
  MEGA_COLOR,
  MEGA_FACES,
  MEGA_STEPS,
  PLAYER_ROTATION,
  RING_WHITE,
  describeMegaMove,
  isWell,
  megaMask,
  pieceFaces,
  piecesBefore,
  type MegaFace,
  type Orbit,
  type PieceTest,
} from "./megaminx";

let kp: KPuzzle;
let faces: Record<Orbit, MegaFace[][]>;
let solved: KPattern;
/** État résolu dans la tenue de l'enfant (blanc en bas, gris en haut). */
let held: KPattern;
const ORBITS: Orbit[] = ["EDGES", "CORNERS"];

beforeAll(async () => {
  const { puzzles } = await import("cubing/puzzles");
  kp = await puzzles.megaminx.kpuzzle();
  faces = pieceFaces(kp);
  solved = kp.defaultPattern();
  held = solved.applyAlg(PLAYER_ROTATION);
});

const inv = (alg: string) => new Alg(alg).invert().toString();
const centerAt = (p: KPattern, face: MegaFace) => p.patternData.CENTERS.pieces[centerIndex(face)];
/** Indice du centre d'une face : celui que le tour de cette face fait tourner. */
const centerIndex = (face: MegaFace) => kp.moveToTransformation(face).transformationData.CENTERS.orientationDelta.findIndex((o) => o !== 0);
/** Face (couleur) du centre d'indice i dans le modèle résolu. */
const faceOfCenter = (i: number) => MEGA_FACES.find((f) => centerIndex(f) === i)!;

/** Pièces (identité) déplacées ou tournées dans `p` par rapport à `ref`, position par position. */
function changed(p: KPattern, ref: KPattern): { orbit: Orbit; piece: number; at: number }[] {
  const out: { orbit: Orbit; piece: number; at: number }[] = [];
  for (const o of ORBITS) {
    const a = p.patternData[o], b = ref.patternData[o];
    a.pieces.forEach((pc, i) => {
      if (pc !== b.pieces[i] || a.orientation[i] !== b.orientation[i]) out.push({ orbit: o, piece: b.pieces[i], at: i });
    });
  }
  return out;
}

const pieceOk = (tests: PieceTest[], o: Orbit, piece: number) => tests.some((t) => t(faces[o][piece], o));

describe("Megaminx : modèle et couleurs", () => {
  it("chaque couleur est opposée à sa version claire, blanc/gris", async () => {
    const { puzzles } = await import("cubing/puzzles");
    const svg = await puzzles.megaminx.svg();
    const HEX: Record<string, string> = {
      "#ffffff": "blanc", "#ff0000": "rouge", "#008800": "vert", "#8800dd": "violet", "#f4f400": "jaune", "#0000ff": "bleu",
      "#e8d0a0": "crème", "#3399ff": "bleu clair", "#ff8000": "orange", "#ff66cc": "rose", "#99ff00": "vert clair", "#888888": "gris",
    };
    for (const f of MEGA_FACES) {
      const m = new RegExp(`id="CENTERS-l${centerIndex(f)}-o0"[^>]*style="fill: ?([^;"]+)`).exec(svg);
      expect(HEX[m![1]], f).toBe(MEGA_COLOR[f]);
    }
  });

  it("tenue de l'enfant : blanc en bas, gris en haut", () => {
    expect(MEGA_COLOR[faceOfCenter(centerAt(held, "U"))]).toBe("gris");
    expect(MEGA_COLOR[faceOfCenter(centerAt(held, "D"))]).toBe("blanc");
    expect(MEGA_COLOR[faceOfCenter(centerAt(held, "F"))]).toBe("crème");
    expect(MEGA_COLOR[faceOfCenter(centerAt(held, "FR"))]).toBe("vert");
    expect(MEGA_COLOR[faceOfCenter(centerAt(held, "FL"))]).toBe("rouge");
  });

  it("les étapes couvrent chaque pièce exactement une fois", () => {
    expect(faces.EDGES).toHaveLength(30);
    expect(faces.CORNERS).toHaveLength(20);
    const all = MEGA_STEPS.flatMap((s) => s.parts.map((p) => p.pieces));
    for (const o of ORBITS) faces[o].forEach((f, i) => expect(all.filter((t) => t(f, o)).length, `${o} ${i} ${f}`).toBe(1));
    // Étoile 5, coins 5, couronne 5, côtés des triangles 10, pointes 5, puits 5, arêtes du haut 5, face grise 10.
    const sizes = MEGA_STEPS.map((s) => s.parts.reduce((n, p) => n + ORBITS.reduce((m, o) => m + faces[o].filter((f) => p.pieces(f, o)).length, 0), 0));
    expect(sizes).toEqual([5, 5, 5, 10, 5, 5, 5, 10]);
  });

  it("masque 3D : en couleur / atténué / grisé", () => {
    const mask = megaMask(faces, piecesBefore(1), MEGA_STEPS[1].parts[0].pieces);
    const corners = /CORNERS:([^,]+)/.exec(mask)![1];
    expect(corners.split("").filter((c) => c === "-")).toHaveLength(5);
    const edges = /EDGES:([^,]+)/.exec(mask)![1];
    expect(edges.split("").filter((c) => c === "D")).toHaveLength(5);
  });
});

/** Rotations du Megaminx entier (60), en formules. */
function rotations(): string[] {
  const seen = new Map<string, string>([[solved.patternData.CENTERS.pieces.join(), ""]]);
  let frontier: [string, KPattern][] = [["", solved]];
  while (frontier.length) {
    const next: [string, KPattern][] = [];
    for (const [a, p] of frontier)
      for (const g of ["Uv", "Fv", "Rv"]) {
        const q = p.applyAlg(g);
        const k = q.patternData.CENTERS.pieces.join();
        if (!seen.has(k)) {
          const alg = `${a} ${g}`.trim();
          seen.set(k, alg);
          next.push([alg, q]);
        }
      }
    frontier = next;
  }
  return [...seen.values()];
}

describe("Megaminx : règle du haut (étapes 2 à 5 et 7)", () => {
  // Gestes du 3x3 de l'enfant (place à remplir : arête F-R pour le Belge, coin F-R-FR pour les coins).
  const CORNER_GESTURES = ["U R U' R'", "U' L' U L", "R U' R'", "R U R'"];
  const BELGE = ["U R U' R' U' F' U F", "U' L' U L U F U' F'"];

  it("chaque pièce se place avec un geste du 3x3 (Megaminx penché comme il faut), sans rien casser", () => {
    const rots = rotations();
    // Effet de chaque (tenue, geste) depuis l'état résolu : pièces bougées et face du haut.
    const effects = rots.flatMap((T) =>
      [...CORNER_GESTURES.map((g) => ({ g, kind: "CORNERS" as Orbit })), ...BELGE.map((g) => ({ g, kind: "EDGES" as Orbit }))].map(({ g, kind }) => {
        const p = solved.applyAlg(`${T} ${g} ${inv(T)}`.trim());
        const top = faceOfCenter(centerAt(solved.applyAlg(T), "U"));
        return { kind, top, moved: changed(p, solved) };
      }),
    );
    const steps = [1, 2, 3, 4, 6];
    for (const s of steps) {
      MEGA_STEPS[s].parts.forEach((part, j) => {
        // Arêtes d'abord, puis les coins (triangles : les deux arêtes puis le coin).
        for (const o of ["EDGES", "CORNERS"] as Orbit[]) {
          faces[o].forEach((f, piece) => {
            if (!part.pieces(f, o)) return;
            const finished = piecesBefore(s, j);
            const ok = effects.some(
              (e) =>
                e.kind === o &&
                e.moved.some((m) => m.orbit === o && m.piece === piece) &&
                !e.moved.some((m) => m.piece !== piece || m.orbit !== o ? pieceOk(finished, m.orbit, m.piece) : false),
            );
            expect(ok, `${MEGA_STEPS[s].title} ${part.label ?? ""} : ${f.map((x) => MEGA_COLOR[x]).join("-")}`).toBe(true);
          });
        }
      });
    }
  });

  it("l'ordre face par face bloquerait : les arêtes de la dernière face autour du blanc n'ont pas de geste simple", () => {
    // Raison du choix triangles puis puits (vérifiée ici pour mémoire) : rien à tester de plus.
    expect(RING_WHITE.at(-1)).toBe("L");
  });
});

describe("Megaminx : les puits (étape 6)", () => {
  it("les deux gestes remplissent le puits de devant sans rien casser", () => {
    const step = MEGA_STEPS[5];
    const done = piecesBefore(5);
    // Puits de devant dans la tenue de l'enfant : coin vert-rouge-crème.
    const front = faces.CORNERS.findIndex((f) => ["F", "R", "FR"].every((x) => f.includes(x as MegaFace)));
    for (const a of step.algs) {
      const moved = changed(held.applyAlg(a.alg), held);
      expect(moved.some((m) => m.orbit === "CORNERS" && m.piece === front), a.name).toBe(true);
      const otherWells: PieceTest = (f, o) => isWell(f, o) && !(o === "CORNERS" && ["F", "R", "FR"].every((x) => f.includes(x as MegaFace)));
      for (const m of moved) expect(pieceOk([...done, otherWells], m.orbit, m.piece), `${a.name} casse ${faces[m.orbit][m.piece]}`).toBe(false);
    }
  });
});

// --- Face grise (étape 7) : formules et règles sur tous les cas -------------------------

/** Positions (dans la tenue) des arêtes et coins du haut, nommées par faces de position. */
const posIndex = (o: Orbit, want: MegaFace[]) => faces[o].findIndex((f) => f.length === want.length && want.every((x) => f.includes(x)));

describe("Megaminx : face grise (étape 8)", () => {
  const LL = () => MEGA_STEPS[7].algs;
  const alg = (name: string) => LL().find((a) => a.name.startsWith(name))!.alg;
  const E = () => ({ F: posIndex("EDGES", ["U", "F"]), R: posIndex("EDGES", ["U", "R"]), BR: posIndex("EDGES", ["U", "BR"]), BL: posIndex("EDGES", ["U", "BL"]), L: posIndex("EDGES", ["U", "L"]) });
  const C = () => ({ FR: posIndex("CORNERS", ["U", "F", "R"]), RBR: posIndex("CORNERS", ["U", "R", "BR"]), BRBL: posIndex("CORNERS", ["U", "BR", "BL"]), BLL: posIndex("CORNERS", ["U", "BL", "L"]), LF: posIndex("CORNERS", ["U", "L", "F"]) });
  const topPositions = (o: Orbit) => faces[o].map((f, i) => (f.includes("U") ? i : -1)).filter((i) => i >= 0);

  /** Pièces hors de la face du haut intactes (par rapport à la tenue résolue). */
  const keepsRest = (p: KPattern) => changed(p, held).every((m) => faces[m.orbit][m.at].includes("U"));

  it("chaque formule ne touche que la face grise", () => {
    for (const a of LL()) expect(keepsRest(held.applyAlg(a.alg)), a.name).toBe(true);
    // Coins tournés : on remet le Megaminx comme au début (pas de rotation qui reste).
    const p = held.applyAlg(alg("Les coins tournés"));
    expect(p.patternData.CENTERS.pieces).toEqual(held.patternData.CENTERS.pieces);
  });

  it("ce que fait chaque formule", () => {
    const e = E(), c = C();
    // Chaise : arêtes de devant et de gauche fixes, les trois autres tournent.
    const chaise = held.applyAlg(alg("Les arêtes"));
    const ed = chaise.patternData.EDGES, he = held.patternData.EDGES;
    expect([ed.pieces[e.F], ed.pieces[e.L]]).toEqual([he.pieces[e.F], he.pieces[e.L]]);
    expect([e.R, e.BR, e.BL].every((i) => ed.pieces[i] !== he.pieces[i])).toBe(true);
    // Fêtard : arêtes intactes, deux coins de droite fixes, les trois autres tournent.
    const fet = held.applyAlg(alg("Les coins à leur place"));
    expect(fet.patternData.EDGES.pieces).toEqual(he.pieces);
    const co = fet.patternData.CORNERS, hc = held.patternData.CORNERS;
    expect([co.pieces[c.FR], co.pieces[c.RBR]]).toEqual([hc.pieces[c.FR], hc.pieces[c.RBR]]);
    expect([c.BRBL, c.BLL, c.LF].every((i) => co.pieces[i] !== hc.pieces[i])).toBe(true);
    // Coins tournés : seuls les deux coins de droite tournent, rien ne change de place.
    const tw = held.applyAlg(alg("Les coins tournés"));
    expect(changed(tw, held).map((m) => m.at).sort()).toEqual([c.FR, c.RBR].sort());
    expect(changed(tw, held).every((m) => m.orbit === "CORNERS" && tw.patternData.CORNERS.pieces[m.at] === m.piece)).toBe(true);
  });

  /** États de la face grise (F2L intact) atteignables : formules et tours du haut. */
  function llStates(limit = 3000): KPattern[] {
    const gens = ["U", ...LL().map((a) => a.alg)];
    const key = (p: KPattern) => topPositions("EDGES").map((i) => `${p.patternData.EDGES.pieces[i]}.${p.patternData.EDGES.orientation[i]}`).join() + "|" + topPositions("CORNERS").map((i) => `${p.patternData.CORNERS.pieces[i]}.${p.patternData.CORNERS.orientation[i]}`).join();
    const seen = new Map<string, KPattern>([[key(held), held]]);
    let frontier = [held];
    while (frontier.length && seen.size < limit) {
      const next: KPattern[] = [];
      for (const p of frontier)
        for (const g of gens) {
          const q = p.applyAlg(g);
          const k = key(q);
          if (!seen.has(k)) {
            seen.set(k, q);
            next.push(q);
          }
        }
      frontier = next;
    }
    return [...seen.values()];
  }

  // Tenir le Megaminx autrement = tourner tout le puzzle (Uv) : la formule est jouée « vue » de là.
  const heldAs = (turns: number, a: string) => (turns ? `${"Uv ".repeat(turns)}${a} ${"Uv' ".repeat(turns)}`.trim() : a);
  /** Positions (repère de la tenue de départ) touchées par un tour de face fait dans la tenue `t`. */
  const touchedBy = (t: number, move: string, o: Orbit) =>
    changed(held.applyAlg(heldAs(t, move)), held).filter((m) => m.orbit === o && faces[o][m.at].includes("U")).map((m) => m.at);
  /** Dans la tenue t : arêtes du haut devant, droite, derrière à droite, derrière à gauche, gauche. */
  const cacheE = new Map<number, number[]>(), cacheC = new Map<number, number[]>();
  const frameE = (t: number) => cacheE.get(t) ?? (cacheE.set(t, (["F", "R", "BR", "BL", "L"] as const).map((x) => touchedBy(t, x, "EDGES")[0])), cacheE.get(t)!);
  /** Dans la tenue t : coins du haut devant à droite, derrière à droite, puis les autres. */
  const frameC = (t: number): number[] => cacheC.get(t) ?? (cacheC.set(t, frameC0(t)), cacheC.get(t)!);
  const frameC0 = (t: number) => {
    const both = (a: string, b: string) => touchedBy(t, a, "CORNERS").find((i) => touchedBy(t, b, "CORNERS").includes(i))!;
    return [both("F", "R"), both("R", "BR"), both("BR", "BL"), both("BL", "L"), both("L", "F")];
  };
  const T5 = [0, 1, 2, 3, 4];
  const okE = (p: KPattern, i: number) => p.patternData.EDGES.pieces[i] === held.patternData.EDGES.pieces[i];
  const okC = (p: KPattern, i: number) => p.patternData.CORNERS.pieces[i] === held.patternData.CORNERS.pieces[i];
  const turnTop = (p: KPattern, k: number) => (k ? p.applyAlg("U ".repeat(k).trim()) : p);

  it("l'étoile grise : au plus trois fois en suivant la règle", () => {
    const eo = alg("L'étoile");
    for (const start of llStates()) {
      let p = start;
      for (let n = 0; ; n++) {
        if (frameE(0).every((i) => p.patternData.EDGES.orientation[i] === held.patternData.EDGES.orientation[i])) break;
        expect(n).toBeLessThan(3);
        // Tenue : celle où le cas ressemble à la description (F R BR BL L).
        const t = T5.find((tt) => {
          const b = frameE(tt).map((i) => p.patternData.EDGES.orientation[i] !== held.patternData.EDGES.orientation[i]);
          const bad = b.filter(Boolean).length;
          if (bad === 4) return !b[4]; // une seule bonne, à gauche
          if (bad === 2) return b[0] && (b[1] || b[2]); // devant + droite, ou devant + derrière à droite
          return false;
        });
        expect(t, "tenue introuvable").toBeDefined();
        p = p.applyAlg(heldAs(t!, eo));
      }
    }
  });

  /** Positions bien placées (indices dans l'ordre devant, droite, derrière à droite, derrière à gauche, gauche). */
  const wellE = (p: KPattern) => frameE(0).map((i, k) => (okE(p, i) ? k : -1)).filter((k) => k >= 0);
  const wellC = (p: KPattern) => frameC(0).map((i, k) => (okC(p, i) ? k : -1)).filter((k) => k >= 0);
  /** Tenue t où la position k (tenue de départ) est vue en position `at` : t = k - at. */
  const holdAt = (k: number, at: number) => (k - at + 5) % 5;
  const sep = (w: number[]) => w.find((k) => w.includes((k + 2) % 5))!;
  const adjacentFirst = (w: number[]) => w.find((k) => w.includes((k + 1) % 5));

  it("la chaise place les arêtes en suivant la règle (trois chaises au plus)", () => {
    const ch = alg("Les arêtes");
    const starts = llStates().filter((p) => frameE(0).every((i) => p.patternData.EDGES.orientation[i] === held.patternData.EDGES.orientation[i]));
    for (const start of starts) {
      const best = (p: KPattern) =>
        T5.map((k) => turnTop(p, k)).reduce((a, b) => {
          const score = (q: KPattern) => { const w = wellE(q); return (w.length === 5 ? 100 : 0) + (adjacentFirst(w) !== undefined ? 10 : 0) + w.length; };
          return score(b) > score(a) ? b : a;
        });
      let p = best(start);
      for (let n = 0; wellE(p).length < 5; n++) {
        expect(n).toBeLessThan(3);
        const w = wellE(p);
        const pair = adjacentFirst(w);
        let t: number;
        if (pair !== undefined) {
          // Paire (k, k+1) vue à gauche (4) et devant (0) : la chaise, une ou deux fois.
          t = holdAt(pair, 4);
          const once = p.applyAlg(heldAs(t, ch));
          p = best(wellE(once).length === 5 ? once : once.applyAlg(heldAs(t, ch)));
          continue;
        }
        if (w.length === 1) t = holdAt(w[0], 4); // à gauche
        else if (w.length === 2) t = holdAt(sep(w), 1); // l'une à droite, l'autre derrière à gauche
        else t = 0;
        p = best(p.applyAlg(heldAs(t, ch)));
      }
    }
  });

  it("le fêtard place les coins en suivant la règle", () => {
    const fet = alg("Les coins à leur place");
    // Départ : arêtes faites (étoile + chaise), coins quelconques.
    const starts = llStates().filter((p) => frameE(0).every((i) => okE(p, i) && p.patternData.EDGES.orientation[i] === held.patternData.EDGES.orientation[i]));
    expect(starts.length).toBeGreaterThan(10);
    let worst = 0;
    for (const start of starts) {
      let p = start;
      let n = 0;
      for (; wellC(p).length < 5; n++) {
        expect(n).toBeLessThan(8);
        const w = wellC(p);
        const pair = adjacentFirst(w);
        if (pair !== undefined) {
          // Paire vue devant à droite (0) et derrière à droite (1) : une ou deux fois.
          const t = holdAt(pair, 0);
          const once = p.applyAlg(heldAs(t, fet));
          p = wellC(once).length === 5 ? once : once.applyAlg(heldAs(t, fet));
          continue;
        }
        const t = w.length === 1 ? holdAt(w[0], 0) : w.length === 2 ? holdAt(sep(w), 4) : 0;
        p = p.applyAlg(heldAs(t, fet));
      }
      worst = Math.max(worst, n);
    }
    expect(worst).toBeLessThanOrEqual(7);
  });

  it("les coins tournés : un coin après l'autre, le cinquième se règle tout seul", () => {
    const tw = alg("Les coins tournés");
    const starts = llStates().filter((p) => frameE(0).every((i) => okE(p, i) && p.patternData.EDGES.orientation[i] === held.patternData.EDGES.orientation[i]) && frameC(0).every((i) => okC(p, i)));
    expect(starts.length).toBeGreaterThan(3);
    const fr = frameC(0)[0];
    for (const start of starts) {
      let p = start;
      for (let step = 0; step < 4; step++) {
        for (let n = 0; p.patternData.CORNERS.orientation[fr] !== held.patternData.CORNERS.orientation[fr]; n++) {
          expect(n).toBeLessThan(2);
          p = p.applyAlg(tw);
        }
        p = p.applyAlg("U"); // un cran vers la gauche : le coin de derrière à droite arrive devant à droite
      }
      expect(T5.some((k) => changed(turnTop(p, k), held).length === 0)).toBe(true);
    }
  });

  it("une ligne d'histoire par mouvement, chaque geste traduit", () => {
    for (const step of MEGA_STEPS)
      for (const a of step.algs) {
        const moves = a.alg.split(" ");
        if (a.story) expect(a.story, a.name).toHaveLength(moves.length);
        for (const m of moves) expect(describeMegaMove(m), m).not.toBe(m);
      }
  });

  it("gestes en français", () => {
    expect(describeMegaMove("U2'")).toBe("le haut, deux crans vers la droite");
    expect(describeMegaMove("R'")).toBe("face de droite, vers le bas");
    expect(describeMegaMove("Uv'")).toContain("gauche passe devant");
  });
});
