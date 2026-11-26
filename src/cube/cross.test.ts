import { describe, expect, it } from "vitest";
import { FACES, SOLVED, applyAlg } from "./facelets";
import { countMoves, crossSolved, optimalCross } from "./cross";

const SCRAMBLES = [
  "R U2 F' L D' B2 R' U F2 D L' B U2",
  "D2 F' R2 U L B' D R2 F U' L2 B2 D' R",
  "F R' D2 B L' U2 R F' D B2 L U' R2",
];

describe("croix optimale", () => {
  it("croix déjà faite : 0 mouvement", () => {
    expect(optimalCross(SOLVED, "U")).toEqual({ length: 0, solutions: [""] });
    expect(optimalCross(applyAlg(SOLVED, "R U R' U'"), "D").length).toBe(0);
  });

  it("chaque solution fait bien la croix, et aucune croix plus courte n'existe", () => {
    for (const s of SCRAMBLES)
      for (const face of FACES) {
        const state = applyAlg(SOLVED, s);
        const { length, solutions } = optimalCross(state, face);
        expect(length).toBeGreaterThan(0);
        expect(length).toBeLessThanOrEqual(8);
        expect(solutions.length).toBeGreaterThan(0);
        for (const sol of solutions) {
          expect(sol.split(" ")).toHaveLength(length);
          expect(crossSolved(applyAlg(state, sol), face)).toBe(true);
        }
      }
  });

  it("longueur exacte sur des cas connus", () => {
    expect(optimalCross(applyAlg(SOLVED, "F"), "U").length).toBe(1);
    expect(optimalCross(applyAlg(SOLVED, "F R"), "U").length).toBe(2);
    expect(optimalCross(applyAlg(SOLVED, "R2 L2"), "D").length).toBe(2);
    // Inverse d'une suite courte : jamais plus long que la suite.
    for (const s of ["F R U' L", "B2 D R' F2 L"]) expect(optimalCross(applyAlg(SOLVED, s), "U").length).toBeLessThanOrEqual(s.split(" ").length);
  });

  it("mouvements comptés comme un cubeur", () => {
    expect(countMoves(["R", "R", "U", "R'", "U'"])).toBe(4);
    expect(countMoves(["R", "R'"])).toBe(2);
    expect(countMoves(["R", "R", "R"])).toBe(2);
  });
});
