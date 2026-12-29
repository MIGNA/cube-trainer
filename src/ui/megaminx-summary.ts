// Page « Megaminx » de l'onglet Algos : la méthode facile, étape par étape, pour un enfant qui
// sait résoudre le 3x3. Chaque étape a un Megaminx en 3D (cubing.js, chargé à l'ouverture de
// l'étape) : les pièces de l'étape en couleur, celles déjà finies atténuées, le reste grisé.
// Les formules se rejouent en 3D. Données et vérifications : cube/megaminx.ts.

import type { TwistyPlayer } from "cubing/twisty";
import {
  MEGA_RULE,
  MEGA_STEPS,
  PLAYER_ROTATION,
  describeMegaMove,
  megaMask,
  pieceFaces,
  piecesBefore,
  type MegaAlg,
  type MegaFace,
  type MegaStep,
  type Orbit,
} from "../cube/megaminx";
import { BELOW_VIEW, FRONT_VIEW, applyMega, invertMega, matches, solvedState } from "../cube/megaminx-model";
import { h } from "./dom";
import { megaSvg } from "./megaminx-svg";

/** Faces de chaque pièce, calculées une fois depuis le modèle de cubing.js. */
let facesPromise: Promise<Record<Orbit, MegaFace[][]>> | null = null;
function loadFaces(): Promise<Record<Orbit, MegaFace[][]>> {
  facesPromise ??= import("cubing/puzzles").then(async ({ puzzles }) => pieceFaces(await puzzles.megaminx.kpuzzle()));
  return facesPromise;
}

async function newPlayer(options: Record<string, unknown>): Promise<TwistyPlayer> {
  const { TwistyPlayer } = await import("cubing/twisty");
  return new TwistyPlayer({ puzzle: "megaminx", background: "none", hintFacelets: "none", ...options });
}

/** Megaminx 3D d'une étape ; plusieurs parties (triangles par couleur) : boutons pour passer de l'une à l'autre. */
function stepPicture(step: MegaStep, index: number): { el: HTMLElement; load(): void } {
  const box = h("div", { class: "mega-player" }, h("p", { class: "muted small" }, "Chargement de la 3D…"));
  let player: TwistyPlayer | null = null;
  let faces: Record<Orbit, MegaFace[][]> | null = null;
  let current = 0;
  const buttons = step.parts.length > 1 ? step.parts.map((p, j) => h("button", { class: "secondary", onclick: () => show(j) }, p.label ?? String(j + 1))) : [];

  function show(j: number): void {
    current = j;
    buttons.forEach((b, k) => b.classList.toggle("selected", k === j));
    if (player && faces) player.experimentalStickeringMaskOrbits = megaMask(faces, piecesBefore(index, j), step.parts[j].pieces);
  }

  let started = false;
  return {
    el: h("div", { class: "mega-picture" }, buttons.length ? h("div", { class: "row segmented mega-parts" }, ...buttons) : null, box, h("p", { class: "muted small" }, "En couleur : l'étape. Atténué : déjà fait. Tourne-le du doigt.")),
    load() {
      if (started) return;
      started = true;
      void Promise.all([loadFaces(), newPlayer({ experimentalSetupAlg: PLAYER_ROTATION, alg: "", controlPanel: "none" })])
        .then(([f, p]) => {
          faces = f;
          player = p;
          box.replaceChildren(p);
          show(current);
        })
        .catch(() => box.replaceChildren(h("p", { class: "muted small" }, "3D indisponible.")));
    },
  };
}

/** Bouton « Voir en 3D » : la formule jouée depuis le cas qu'elle résout (tenue de l'enfant). */
function algPlayer(alg: string): HTMLElement {
  const box = h("div", { class: "mega-player" });
  const btn = h(
    "button",
    {
      class: "secondary",
      onclick: () => {
        btn.hidden = true;
        box.replaceChildren(h("p", { class: "muted small" }, "Chargement de la 3D…"));
        void import("cubing/alg")
          .then(({ Alg }) => newPlayer({ experimentalSetupAlg: `${PLAYER_ROTATION} ${new Alg(alg).invert().toString()}`, alg, controlPanel: "bottom-row", tempoScale: 0.7 }))
          .then((p) => box.replaceChildren(p))
          .catch(() => box.replaceChildren(h("p", { class: "muted small" }, "3D indisponible.")));
      },
    },
    "Voir en 3D",
  );
  return h("div", {}, btn, box);
}

/** Dessin du but d'une étape : ses pièces entourées, ce qui est déjà fait en couleur (vu de dessous, blanc vers toi). */
function goalPicture(index: number): HTMLElement {
  const step = MEGA_STEPS[index];
  const before = piecesBefore(index);
  const svg = megaSvg(applyMega(solvedState(), PLAYER_ROTATION), BELOW_VIEW, (f) =>
    step.parts.some((p) => matches(p.pieces, f)) ? 2 : before.some((t) => matches(t, f)) ? 1 : 0, 150);
  return h("figure", { class: "mega-goal" }, svg, h("figcaption", { class: "muted small" }, "Vu de dessous, le blanc vers toi : entouré de blanc, ce qu'on place ; en couleur, ce qui est déjà fait."));
}

/** Dessin « avant » d'une formule : le Megaminx penché comme pour le geste, la pièce dont on parle en vif. */
function algPicture(a: MegaAlg, index: number): SVGSVGElement | null {
  if (!a.picture) return null;
  const { frame, piece } = a.picture;
  const before = piecesBefore(index);
  const same = (f: MegaFace[]) => f.length === piece.length && piece.every((x) => f.includes(x));
  return megaSvg(applyMega(solvedState(), `${frame} ${invertMega(a.alg)}`), FRONT_VIEW, (f) => (same(f) ? 2 : before.some((t) => matches(t, f)) ? 1 : 0), 120);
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
    a.picture ? null : algPlayer(a.alg),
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
  // Étapes refaites en dessins fixes : plus de 3D.
  const picture = step.goalPicture ? { el: goalPicture(index), load() {} } : stepPicture(step, index);
  const el = h(
    "details",
    { class: "card case-block beginner-step" },
    h("summary", {}, h("h2", {}, step.title)),
    h("p", {}, step.goal),
    step.hold ? h("p", { class: "muted small" }, "🖐 ", step.hold) : null,
    picture.el,
    step.text ? h(step.goalPicture ? "ol" : "ul", { class: "mega-text" }, ...step.text.map((t) => h("li", {}, t))) : null,
    ...step.algs.map((a) => algBlock(a, index)),
    ...(step.tips ?? []).map((t) => h("p", { class: "muted small beginner-tip" }, "💡 ", t)),
  ) as HTMLDetailsElement;
  el.open = open.has(step.title);
  if (el.open) picture.load();
  el.addEventListener("toggle", () => {
    if (el.open) {
      open.add(step.title);
      picture.load();
    } else open.delete(step.title);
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
