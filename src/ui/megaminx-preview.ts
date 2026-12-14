// Aperçu 3D du Megaminx mélangé (lecteur cubing.js chargé à la demande). On peut le faire
// tourner du doigt pour voir les autres faces ; rien n'est animé.

import { h } from "./dom";

export function megaminxPreview(scramble: string): HTMLElement {
  const box = h("div", { class: "megaminx-preview" }, h("p", { class: "muted small" }, "Chargement de l'aperçu…"));
  void import("cubing/twisty")
    .then(({ TwistyPlayer }) => {
      const player = new TwistyPlayer({
        puzzle: "megaminx",
        experimentalSetupAlg: scramble.replace(/\s+/g, " ").trim(),
        alg: "",
        background: "none",
        controlPanel: "none",
        hintFacelets: "none",
      });
      box.replaceChildren(player);
    })
    .catch(() => box.replaceChildren(h("p", { class: "muted small" }, "Aperçu indisponible.")));
  return box;
}
