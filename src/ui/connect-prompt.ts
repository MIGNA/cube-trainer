// Proposer de connecter le cube au bon moment (Chrome n'ouvre la fenêtre Bluetooth qu'après
// un toucher : on ne peut que proposer un bouton).
// - `withCube(start)` : avant un exercice, panneau « Cube non connecté » → Connecter (puis
//   l'exercice démarre tout seul) ou Sans cube.
// - `connectBanner()` : bandeau fin pour le chrono, non bloquant.
// Une seule fois par ouverture de l'appli : après « Sans cube » ou le bandeau fermé, on ne
// redemande plus.

import { connectGanCube, cubeFacelets, cubeStatus, isWebBluetoothAvailable } from "../ble/cube-service";
import { h } from "./dom";

let declined = false;

const isReady = () => cubeStatus.get().state === "connected" && cubeFacelets.get() !== null;
const shouldAsk = () => !declined && !isReady() && isWebBluetoothAvailable();

/** Lance `start`, après avoir proposé de connecter le cube s'il ne l'est pas. */
export function withCube(start: () => void): void {
  if (!shouldAsk()) {
    start();
    return;
  }
  const message = h("p", { class: "muted small" });
  const connectBtn = h("button", { onclick: () => connect() }, "Connecter le cube");
  const withoutBtn = h(
    "button",
    {
      class: "secondary",
      onclick: () => {
        declined = true;
        close();
        start();
      },
    },
    "Sans cube",
  );
  const backdrop = h("div", { class: "sheet-backdrop", onclick: () => close() });
  const dialog = h(
    "div",
    { class: "connect-prompt", role: "dialog", "aria-modal": "true", "aria-labelledby": "connect-prompt-title" },
    h("h2", { id: "connect-prompt-title" }, "Cube non connecté"),
    h("p", {}, "Avec le cube connecté, tout est compté tout seul. Sans cube, l'exercice se fait à la main."),
    message,
    h("div", { class: "row" }, withoutBtn, connectBtn),
  );
  let unsubscribe: (() => void) | null = null;
  let timer = 0;
  document.body.append(backdrop, dialog);
  connectBtn.focus();

  function close(): void {
    unsubscribe?.();
    clearTimeout(timer);
    backdrop.remove();
    dialog.remove();
  }

  function connect(): void {
    void connectGanCube();
    unsubscribe?.();
    const offStatus = cubeStatus.subscribe((s) => {
      connectBtn.disabled = s.state === "connecting";
      message.textContent =
        s.state === "connecting" ? "Connexion…" : s.state === "error" ? `Échec de la connexion : ${s.message}` : s.state === "connected" ? "Connecté, lecture de l'état du cube…" : "";
      if (s.state === "error" || s.state === "disconnected") connectBtn.textContent = "Réessayer";
    });
    // Connecté ET état du cube reçu : l'exercice peut partir (il lit l'état au démarrage).
    const offFacelets = cubeFacelets.subscribe(() => {
      if (!isReady()) return;
      close();
      start();
    });
    unsubscribe = () => {
      offStatus();
      offFacelets();
    };
  }
}

/** Bandeau « connecte le cube » du chrono (null si inutile) ; se masque tout seul une fois connecté. */
export function connectBanner(): { el: HTMLElement; dispose(): void } | null {
  if (!shouldAsk()) return null;
  const el = h(
    "div",
    { class: "connect-banner" },
    h("span", {}, "Connecte le cube pour le départ et l'arrêt automatiques."),
    h("button", { class: "link", onclick: () => void connectGanCube() }, "Connecter"),
    h(
      "button",
      {
        class: "connect-banner-close",
        "aria-label": "Fermer",
        onclick: () => {
          declined = true;
          el.remove();
        },
      },
      "×",
    ),
  );
  const off = cubeStatus.subscribe((s) => {
    if (s.state === "connected") el.remove();
  });
  return { el, dispose: off };
}
