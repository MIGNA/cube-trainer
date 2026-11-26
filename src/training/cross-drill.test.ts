import { describe, expect, it } from "vitest";
import { SOLVED, applyAlg } from "../cube/facelets";
import { crossAttempt, crossFeedback, crossGrade, crossStats, crossTip, gradeCounts, optimalStreak } from "./cross-drill";

describe("exercice croix", () => {
  it("temps, mouvements (R R = R2), pauses de plus d'une seconde", () => {
    const a = crossAttempt(["R", "R", "U", "F'", "D"], [1000, 1100, 1300, 2400, 2500], 4, 9000);
    expect(a).toEqual({ timeMs: 1500, moves: 4, optimal: 4, pauses: 1, inspectionMs: 9000 });
  });

  it("bilan : moyennes, croix optimales, croix d'une traite", () => {
    const s = crossStats([
      { timeMs: 2000, moves: 6, optimal: 6, pauses: 0, inspectionMs: 8000 },
      { timeMs: 4000, moves: 9, optimal: 6, pauses: 2, inspectionMs: 12000 },
    ]);
    expect(s).toEqual({ count: 2, avgTimeMs: 3000, avgMoves: 7.5, avgOptimal: 6, optimalCount: 1, fluentCount: 1 });
    expect(crossStats([])).toBeNull();
  });
});

describe("évaluation d'une croix", () => {
  const g = (moves: number, optimal: number, pauses: number) => crossGrade({ moves, optimal, pauses });
  it("surtout les mouvements : parfait, très bien, bien, perfectible", () => {
    expect(g(6, 6, 0)).toBe("perfect");
    expect(g(6, 6, 3)).toBe("good"); // optimale, même avec des pauses
    expect(g(7, 6, 0)).toBe("good"); // un de trop, d'une traite
    expect(g(7, 6, 1)).toBe("average");
    expect(g(8, 6, 4)).toBe("average");
    expect(g(9, 6, 0)).toBe("poor");
  });

  const a = (moves: number, pauses = 0) => ({ timeMs: 1, moves, optimal: 6, pauses, inspectionMs: 1 });

  it("commentaire : le positif d'abord, un seul conseil", () => {
    expect(crossFeedback(a(6), [])).toEqual({ praise: ["Croix optimale !", "D'une traite !"], tip: null });
    const f = crossFeedback(a(7, 1), [a(9, 3)]);
    expect(f.praise).toEqual(["Seulement 1 mouvement de plus que l'optimal !", "2 pauses de moins que la croix d'avant."]);
    expect(f.tip).toBeNull(); // sans contexte, pas d'astuce générale pour 1 de trop
    expect(crossFeedback(a(10, 2), []).tip).toMatch(/solution optimale/);
    expect(crossFeedback(a(6, 1), [a(6), a(8)]).praise).toContain("2e croix optimale de la séance.");
    expect(crossFeedback(a(8), [a(10), a(11)]).praise).toContain("Ta croix la plus proche de l'optimal de la séance.");
  });

  it("série d'optimales, répartition", () => {
    expect(optimalStreak([a(6), a(8), a(6), a(6)])).toBe(2);
    expect(optimalStreak([a(6), a(8)])).toBe(0);
    expect(gradeCounts([a(6), a(6, 1), a(9)])).toEqual({ perfect: 1, good: 1, average: 0, poor: 1 });
  });
});

describe("astuces liées à la croix (repère cube, blanc en haut)", () => {
  it("placement relatif : l'optimale tourne la face blanche, pas le joueur", () => {
    expect(crossTip(applyAlg(SOLVED, "U F2"), "F2 U'", ["F", "F", "R", "R'"])).toMatch(/les unes par rapport aux autres/);
  });

  it("arêtes déjà ensemble sur la face blanche", () => {
    // U puis F2 : 3 arêtes restent bien placées entre elles (à un tour de U près).
    expect(crossTip(applyAlg(SOLVED, "U F2"), "F2 U'", ["U'", "F", "F"])).toBe(
      "La verte, la bleue et l'orange étaient déjà bien placées les unes par rapport aux autres sur la face blanche : garde-les ensemble et place les autres autour.",
    );
  });

  it("arête en un seul mouvement, écrite blanc en bas", () => {
    const start = applyAlg(SOLVED, "R2 F2 L B");
    const tip = crossTip(start, "", []);
    expect(tip).toMatch(/^L'arête \w+ se plaçait en un seul mouvement : /);
  });
});
