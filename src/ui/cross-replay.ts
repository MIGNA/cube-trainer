// Simulation 3D d'une croix (lecteur cubing.js chargé à la demande) : le cube tenu blanc
// en bas, seules les 4 arêtes blanches en couleur (le reste grisé), et deux formules à
// rejouer : la croix optimale (tempo régulier) et celle du joueur (en temps réel).
// Rien ne part tout seul : le joueur lance la lecture. La formule en dessous suit la
// lecture (mouvement en cours surligné) et se touche pour y aller.

import type { TwistyPlayer } from "cubing/twisty";
import type { Move } from "cubing/alg";
import { invertAlg } from "../cube/facelets";
import { replayTimeline } from "../cube/reconstruction";
import { h } from "./dom";

/**
 * Pièces affichées (ordre cubing.js) : arêtes UF UR UB UL en couleur, centres en couleur,
 * tout le reste grisé. Les masques suivent les pièces : les arêtes blanches restent
 * allumées où qu'elles soient.
 */
const CROSS_MASK = "EDGES:----IIIIIIII,CORNERS:IIIIIIII,CENTERS:------";

export interface CrossReplay {
  el: HTMLElement;
  dispose(): void;
}

export interface ReplayLine {
  label: string;
  /** Formule, repère joueur (jaune en haut, vert devant). Avec `times` : un quart de tour par mouvement. */
  alg: string;
  /** Heure de chaque quart de tour (ms) : lecture en temps réel. */
  times?: number[];
}

/**
 * @param optimalCube une croix optimale (repère cube) : son inverse redonne la position des
 *   arêtes de la croix (le reste est grisé, peu importe où il est).
 */
export function crossReplay(optimalCube: string, lines: ReplayLine[]): CrossReplay {
  let player: TwistyPlayer | null = null;
  let MoveClass: typeof Move | null = null;
  let disposed = false;
  let current = 0;
  const box = h("div", { class: "replay-player cross-replay-player" });
  const algBox = h("div", { class: "replay-alg cross-replay-alg" });
  const buttons = lines.map((l, i) => h("button", { class: "secondary", onclick: () => select(i) }, l.label));
  const note = h("p", { class: "muted small cross-replay-note" });
  const panel = h("div", { class: "cross-replay", hidden: true }, h("div", { class: "row segmented" }, ...buttons), box, note, algBox);
  const open = h(
    "button",
    {
      class: "secondary",
      onclick: () => {
        open.hidden = true;
        panel.hidden = false;
        load();
      },
    },
    "Voir en 3D",
  );

  function select(i: number): void {
    current = i;
    const line = lines[i];
    buttons.forEach((b, k) => b.classList.toggle("selected", k === i));
    note.textContent = line.times ? "En temps réel, pauses comprises. Touche ▶ pour lancer." : "Touche ▶ pour lancer.";
    if (!player || !MoveClass) {
      algBox.textContent = line.alg || "—";
      return;
    }
    const M = MoveClass;
    player.pause();
    player.alg = line.alg;
    if (line.times && line.times.length) {
      const t0 = line.times[0];
      const quarters = line.alg.split(" ");
      const spans = replayTimeline(line.times.map((t) => t - t0));
      player.experimentalModel.animationTimelineLeavesRequest.set(
        // Horaires en ms : cubing.js les « marque » (MillisecondTimestamp), d'où le transtypage.
        spans.map((span, k) => ({ animLeaf: M.fromString(quarters[k]), start: span.start, end: span.end })) as never,
      );
      player.tempoScale = 1;
    } else {
      player.experimentalModel.animationTimelineLeavesRequest.set(null);
      player.tempoScale = 0.8;
    }
    player.jumpToStart();
  }

  function load(): void {
    box.replaceChildren(h("p", { class: "muted" }, "Chargement de la 3D…"));
    void Promise.all([import("cubing/twisty"), import("cubing/alg")])
      .then(([{ TwistyPlayer, TwistyAlgViewer }, { Move: M }]) => {
        if (disposed) return;
        MoveClass = M;
        player = new TwistyPlayer({
          puzzle: "3x3x3",
          // Position des arêtes de la croix, puis cube retourné : blanc en bas, vert devant.
          experimentalSetupAlg: `${optimalCube ? invertAlg(optimalCube) : ""} z2`.trim(),
          experimentalStickeringMaskOrbits: CROSS_MASK,
          background: "none",
          controlPanel: "bottom-row",
          hintFacelets: "none",
        });
        box.replaceChildren(player);
        // Formule qui suit la lecture (mouvement en cours surligné), touchable.
        algBox.replaceChildren(new TwistyAlgViewer({ twistyPlayer: player }));
        select(current);
      })
      .catch(() => box.replaceChildren(h("p", { class: "muted" }, "3D indisponible.")));
  }

  select(0);
  return {
    el: h("div", {}, open, panel),
    dispose() {
      disposed = true;
      player?.pause();
    },
  };
}
