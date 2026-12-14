import { describe, expect, it } from "vitest";
import { megaminxLines, randomMegaminxScramble } from "./scramble";
import { solveEvent, solvesOf } from "./events";

describe("mélanges Megaminx", () => {
  it("secours : 7 lignes de R±± D±± terminées par U ou U'", () => {
    const lines = randomMegaminxScramble().split("\n");
    expect(lines).toHaveLength(7);
    for (const line of lines) expect(line).toMatch(/^(R(\+\+|--) D(\+\+|--) ){5}U'?$/);
  });
  it("remet en lignes un mélange sur une seule ligne", () => {
    const one = "R++ D-- R++ D++ U R-- D-- U'";
    expect(megaminxLines(one)).toBe("R++ D-- R++ D++ U\nR-- D-- U'");
    expect(megaminxLines("R++ D--\nR-- D++ U")).toBe("R++ D-- R-- D++ U");
  });
});

describe("épreuves", () => {
  it("un solve sans épreuve est un 3x3", () => {
    expect(solveEvent({})).toBe("333");
    const list = [{ id: 1 }, { id: 2, event: "minx" as const }, { id: 3, event: "333" as const }];
    expect(solvesOf(list, "333").map((s) => s.id)).toEqual([1, 3]);
    expect(solvesOf(list, "minx").map((s) => s.id)).toEqual([2]);
  });
});
