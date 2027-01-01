// Page « Megaminx » de l'onglet Algos : la méthode facile, étape par étape, pour un enfant qui
// sait résoudre le 3x3. Dessins fixes (modèle cube/megaminx-model.ts) : le but de chaque étape,
// et pour chaque formule le Megaminx tenu comme pour le geste, la pièce entourée de blanc.
// Données et vérifications : cube/megaminx.ts.

import {
  MEGA_RULE,
  MEGA_STEPS,
  PLAYER_ROTATION,
  describeMegaMove,
  piecesBefore,
  type MegaAlg,
  type MegaPicture,
  type MegaFace,
  type MegaStep,
} from "../cube/megaminx";
import { BELOW_VIEW, FRONT_VIEW, TOP_VIEW, applyMega, beforeState, frameFor, matches, solvedState } from "../cube/megaminx-model";
import { h } from "./dom";
import { megaSvg } from "./megaminx-svg";

const GOAL_CAPTION = {
  below: "Vu de dessous, le blanc vers toi",
  front: "Gris en haut",
};

/** Dessin du but d'une étape : ses pièces entourées, ce qui est déjà fait en couleur. */
function goalPicture(index: number, where: "below" | "front"): HTMLElement {
  const step = MEGA_STEPS[index];
  const before = piecesBefore(index);
  const svg = megaSvg(applyMega(solvedState(), PLAYER_ROTATION), where === "below" ? BELOW_VIEW : FRONT_VIEW, (f) =>
    step.parts.some((p) => matches(p.pieces, f)) ? 2 : before.some((t) => matches(t, f)) ? 1 : 0, 150);
  return h("figure", { class: "mega-goal" }, svg, h("figcaption", { class: "muted small" }, `${GOAL_CAPTION[where]} : entouré de blanc, ce qu'on place ; en couleur, ce qui est déjà fait.`));
}

/** Ce qu'on colorie sur la face grise (étape 7). */
const SHOW: Record<NonNullable<MegaPicture["show"]>, (piece: MegaFace[], color: MegaFace) => boolean> = {
  gray: (_p, c) => c === "D",
  edges: (p) => p.length === 2 && p.includes("D"),
  corners: (p) => p.length === 3 && p.includes("D"),
  all: (p) => p.includes("D"),
};

/** Dessin « avant » d'une formule : le Megaminx tenu comme pour le geste, la pièce dont on parle entourée. */
function algPicture(a: MegaAlg, index: number): HTMLElement | null {
  const svg = algSvg(a, index);
  if (!svg) return null;
  return h("figure", { class: "mega-alg-picture" }, svg, a.picture?.caption ? h("figcaption", { class: "muted small" }, a.picture.caption) : null);
}

function algSvg(a: MegaAlg, index: number): SVGSVGElement | null {
  const pic = a.picture;
  if (!pic) return null;
  const frame = frameFor(pic.top, pic.front);
  const state = pic.setup ? applyMega(solvedState(), `${frame} ${pic.setup}`) : beforeState(frame, a.alg);
  if (pic.show) {
    const show = SHOW[pic.show];
    return megaSvg(state, TOP_VIEW, (f, c) => (show(f, c) ? 1 : 0), 120);
  }
  const before = piecesBefore(index);
  const piece = pic.piece ?? [];
  const same = (f: MegaFace[]) => f.length === piece.length && piece.every((x) => f.includes(x));
  const done = (f: MegaFace[]) => before.some((t) => matches(t, f)) || (pic.done ?? []).some((d) => d.length === f.length && d.every((x) => f.includes(x)));
  return megaSvg(state, pic.view === "top" ? TOP_VIEW : FRONT_VIEW, (f) => (same(f) ? 2 : done(f) ? 1 : 0), 120);
}

function algBlock(a: MegaAlg, index: number): HTMLElement {
  const moves = a.alg.split(" ");
  return h(
    "div",
    { class: "beginner-alg" },
    h(
      "div",
      { class: "beginner-alg-head" },
      algPicture(a, index),
      h("div", {}, h("strong", {}, a.name), h("p", { class: "muted small" }, a.when), h("p", {}, h("code", { class: "beginner-formula" }, a.alg))),
    ),
    a.characters ? h("div", { class: "beginner-tale" }, h("h3", {}, "Les personnages"), h("ul", {}, ...a.characters.map((c) => h("li", {}, c)))) : null,
    a.tale ? h("div", { class: "beginner-tale" }, h("h3", {}, "L'histoire"), h("p", {}, a.tale)) : null,
    a.tale ? h("h3", { class: "beginner-detail" }, "Le détail, geste par geste") : null,
    h(
      "ol",
      { class: "beginner-moves" },
      ...moves.map((m, i) => h("li", {}, h("code", {}, m), h("span", {}, describeMegaMove(m)), a.story ? h("em", {}, a.story[i]) : null)),
    ),
  );
}

// Étapes ouvertes, retenues d'une visite à l'autre (préférence de cet appareil).
const OPEN_KEY = "megaminx-etapes-ouvertes";

function loadOpen(): Set<string> {
  try {
    const saved = JSON.parse(localStorage.getItem(OPEN_KEY) ?? "[]") as unknown;
    return new Set(Array.isArray(saved) ? saved.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

function saveOpen(open: Set<string>): void {
  try {
    localStorage.setItem(OPEN_KEY, JSON.stringify([...open]));
  } catch {
    // pas grave : l'état ne sera simplement pas retenu
  }
}

function stepCard(step: MegaStep, index: number, open: Set<string>): HTMLElement {
  const el = h(
    "details",
    { class: "card case-block beginner-step" },
    h("summary", {}, h("h2", {}, step.title)),
    h("p", {}, step.goal),
    step.hold ? h("p", { class: "muted small" }, "🖐 ", step.hold) : null,
    step.picture === "none" ? null : goalPicture(index, step.picture),
    step.text ? h(step.algs.length ? "ol" : "ul", { class: "mega-text" }, ...step.text.map((t) => h("li", {}, t))) : null,
    ...step.algs.map((a) => algBlock(a, index)),
    ...(step.tips ?? []).map((t) => h("p", { class: "muted small beginner-tip" }, "💡 ", t)),
  ) as HTMLDetailsElement;
  el.open = open.has(step.title);
  el.addEventListener("toggle", () => {
    if (el.open) open.add(step.title);
    else open.delete(step.title);
    saveOpen(open);
  });
  return el;
}

export function megaminxSummary(): HTMLElement {
  const open = loadOpen();
  return h(
    "div",
    { class: "beginner megaminx" },
    h(
      "p",
      { class: "small beginner-intro" },
      "Le Megaminx se résout comme le 3x3 : mêmes gestes, mêmes histoires (le Belge, la chaise, le fêtard). Il a 12 faces : on les fait dans un ordre précis pour ne jamais casser ce qui est fait. Un cran = un cinquième de tour.",
    ),
    h("div", { class: "card mega-rule" }, h("strong", {}, "La règle du haut"), h("p", { class: "small" }, MEGA_RULE)),
    ...MEGA_STEPS.map((step, i) => stepCard(step, i, open)),
  );
}
