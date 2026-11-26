// Exercice « Croix » (onglet Entraînement) : croix blanche, cube tenu blanc en bas.
// Cube connecté : mélange guidé depuis l'état actuel du cube (pas besoin de le résoudre
// entre deux croix), inspection, chrono au premier mouvement, arrêt tout seul dès que la
// croix est faite, puis comparaison avec la croix optimale. Sans cube : mélange depuis le
// cube résolu et solution optimale à la demande.
// Mélange classique blanc en haut, vert devant (repère du cube, comme au chrono), puis le
// joueur retourne le cube pour l'inspection ; solutions et 3D blanc en bas (repère joueur).

import { cubeFacelets, cubeStatus, onCubeEvent } from "../ble/cube-service";
import { crossSolved, optimalCross, type OptimalCross } from "../cube/cross";
import { SOLVED, applyAlg } from "../cube/facelets";
import { ScrambleTracker } from "../cube/scramble-tracker";
import { setupFromState, switchFrame } from "../cube/setup";
import { faceletsPreview } from "./scramble-preview";
import { addTrainingSession } from "../storage/training";
import { formatTime } from "../timer/format";
import { generateScramble } from "../timer/scramble";
import {
  GRADE_LABEL,
  INSPECTION_MS,
  crossAttempt,
  crossGrade,
  crossStats,
  crossFeedback,
  gradeCounts,
  optimalStreak,
  type CrossAttempt,
} from "../training/cross-drill";
import { crossReplay, type CrossReplay } from "./cross-replay";
import { h } from "./dom";
import { flashName } from "./flash";
import { onHelperSolved } from "./solve-sheet";
import type { SessionControl } from "./views/training";

/** Face de la croix dans le repère cube (blanc = U pour le GAN). */
const CROSS_FACE = "U";

/** Temps en secondes, virgule française : « 2,14 s ». */
const seconds = (ms: number) => `${formatTime(ms).replace(".", ",")} s`;
const decimal = (n: number) => n.toFixed(1).replace(".", ",");

/** Repère cube → repère joueur, quarts de tour identiques regroupés (R R → R2). */
function playerAlg(cubeQuarters: readonly string[]): string {
  const out: string[] = [];
  for (let i = 0; i < cubeQuarters.length; i++) {
    if (cubeQuarters[i] === cubeQuarters[i + 1]) {
      out.push(`${cubeQuarters[i][0]}2`);
      i++;
    } else out.push(cubeQuarters[i]);
  }
  return out.length ? switchFrame(out.join(" ")) : "";
}

/** Tableau des croix d'une séance (bilan et « Mes séances »). */
export function crossTable(list: readonly CrossAttempt[]): HTMLElement {
  const st = crossStats(list);
  return h(
    "div",
    {},
    h(
      "table",
      { class: "warmup-table" },
      h("tr", {}, h("th", {}, "#"), h("th", {}, "Note"), h("th", {}, "Temps"), h("th", {}, "Mouvements"), h("th", {}, "Optimal"), h("th", {}, "Pauses")),
      ...list.map((a, i) =>
        h(
          "tr",
          {},
          h("td", {}, String(i + 1)),
          h("td", {}, h("span", { class: `grade grade-${crossGrade(a)}` }, GRADE_LABEL[crossGrade(a)])),
          h("td", {}, seconds(a.timeMs)),
          h("td", { class: a.moves <= a.optimal ? "rate rate-ok" : "" }, String(a.moves)),
          h("td", {}, String(a.optimal)),
          h("td", {}, a.pauses ? String(a.pauses) : "—"),
        ),
      ),
    ),
    list.length >= 2 ? timeCurve(list) : "",
    st ? gradeLine(list) : "",
    st
      ? h(
          "p",
          { class: "muted small" },
          `Moyenne : ${seconds(st.avgTimeMs)} · ${decimal(st.avgMoves)} mouvements pour ${decimal(st.avgOptimal)} en optimal · ` +
            `${st.optimalCount} / ${st.count} optimales · ${st.fluentCount} / ${st.count} d'une traite.`,
        )
      : "",
  );
}

/** « 3 parfait · 5 bien · 1 moyen » (pastilles colorées). */
function gradeLine(list: readonly CrossAttempt[]): HTMLElement {
  const c = gradeCounts(list);
  const parts = (["perfect", "good", "average", "poor"] as const).filter((g) => c[g] > 0);
  return h("p", { class: "grade-line" }, ...parts.map((g) => h("span", { class: `grade grade-${g}` }, `${c[g]} × ${GRADE_LABEL[g].toLowerCase()}`)));
}

/** Mini-courbe des temps de la séance, un point par croix coloré selon son évaluation. */
function timeCurve(list: readonly CrossAttempt[]): SVGElement {
  const W = 300;
  const H = 70;
  const PAD = 6;
  const times = list.map((a) => a.timeMs);
  const min = Math.min(...times);
  const max = Math.max(...times);
  const x = (i: number) => PAD + (i * (W - 2 * PAD)) / (list.length - 1);
  const y = (t: number) => (max === min ? H / 2 : PAD + ((max - t) * (H - 2 * PAD)) / (max - min));
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("class", "cross-curve");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `Temps des croix : de ${seconds(min)} à ${seconds(max)} (plus haut = plus rapide)`);
  const line = document.createElementNS(ns, "polyline");
  line.setAttribute("points", times.map((t, i) => `${x(i)},${y(t)}`).join(" "));
  line.setAttribute("class", "cross-curve-line");
  svg.append(line);
  list.forEach((a, i) => {
    const dot = document.createElementNS(ns, "circle");
    dot.setAttribute("cx", String(x(i)));
    dot.setAttribute("cy", String(y(a.timeMs)));
    dot.setAttribute("r", "4");
    dot.setAttribute("class", `cross-curve-dot grade-${crossGrade(a)}`);
    const title = document.createElementNS(ns, "title");
    title.textContent = `#${i + 1} · ${seconds(a.timeMs)} · ${GRADE_LABEL[crossGrade(a)]}`;
    dot.append(title);
    svg.append(dot);
  });
  return svg;
}

/** Solutions optimales, repère joueur. */
function solutionsBlock(opt: OptimalCross): HTMLElement {
  return h(
    "div",
    { class: "cross-solutions" },
    h("p", {}, `Croix optimale : ${opt.length} mouvement${opt.length > 1 ? "s" : ""}`),
    ...opt.solutions.map((s) => h("p", {}, h("code", {}, switchFrame(s)))),
  );
}

type Phase =
  | { kind: "preparing" }
  | { kind: "scrambling"; tracker: ScrambleTracker; target: string }
  | { kind: "inspecting"; since: number; optimal: OptimalCross; target: string; start: string }
  | { kind: "solving"; inspectionMs: number; optimal: OptimalCross; moves: string[]; times: number[]; start: string }
  | { kind: "error" };

export function runCrossDrill(container: HTMLElement, onQuit: () => void, onEnded: () => void): SessionControl {
  const connected = cubeStatus.get().state === "connected" && cubeFacelets.get() !== null;
  if (!connected) return runManual(container, onQuit, onEnded);

  const results: CrossAttempt[] = [];
  let phase: Phase = { kind: "preparing" };
  /** Dernière croix faite (affichée pendant le mélange suivant). */
  let lastResult: HTMLElement | null = null;
  let replay: CrossReplay | null = null;
  let ticker = 0;
  let paused = false;
  let pausedState: string | null = null;
  let ended = false;
  /** Numéro de la préparation en cours (une préparation dépassée est ignorée). */
  let prepId = 0;

  const status = h("div", {});
  const clock = h("p", { class: "big-time warmup-clock" });
  const result = h("div", {});
  const count = h("div", {});
  const skipBtn = h("button", { class: "secondary", onclick: () => void prepare() }, "Autre mélange");
  const endBtn = h("button", { onclick: () => void end() }, "Terminer");

  async function prepare(): Promise<void> {
    const id = ++prepId;
    phase = { kind: "preparing" };
    render();
    try {
      const scramble = await generateScramble();
      const current = cubeFacelets.get();
      if (!current) return;
      // Mélange (repère cube, blanc en haut) → chemin depuis l'état actuel du cube.
      const path = await setupFromState(current, switchFrame(scramble));
      if (id !== prepId) return;
      phase = { kind: "scrambling", tracker: new ScrambleTracker(path), target: applyAlg(current, path) };
      checkScrambled();
    } catch (err) {
      console.error(err);
      if (id === prepId) phase = { kind: "error" };
    }
    render();
  }

  /** Mélange fini : inspection (ou nouveau mélange si la croix est déjà faite, ce qui arrive rarement). */
  function checkScrambled(): void {
    if (phase.kind !== "scrambling" || !phase.tracker.done) return;
    const state = cubeFacelets.get()!;
    if (crossSolved(state, CROSS_FACE)) {
      void prepare();
      return;
    }
    phase = { kind: "inspecting", since: performance.now(), optimal: optimalCross(state, CROSS_FACE), target: phase.target, start: state };
  }

  function onMove(move: string, now: number): void {
    if (phase.kind === "scrambling") {
      phase.tracker.apply(move);
      checkScrambled();
    } else if (phase.kind === "inspecting") {
      phase = { kind: "solving", inspectionMs: now - phase.since, optimal: phase.optimal, moves: [move], times: [now], start: phase.start };
      checkCross();
    } else if (phase.kind === "solving") {
      phase.moves.push(move);
      phase.times.push(now);
      checkCross();
    }
    render();
  }

  function checkCross(): void {
    if (phase.kind !== "solving" || !crossSolved(cubeFacelets.get()!, CROSS_FACE)) return;
    const a = crossAttempt(phase.moves, phase.times, phase.optimal.length, phase.inspectionMs);
    const before = crossStats(results);
    const feedback = crossFeedback(a, results, { start: phase.start, optimal: phase.optimal.solutions[0] ?? "", played: phase.moves });
    const record = results.length > 0 && a.timeMs < Math.min(...results.map((r) => r.timeMs));
    results.push(a);
    const grade = crossGrade(a);
    const streak = optimalStreak(results);
    flashName(record ? "Record !" : GRADE_LABEL[grade], grade === "poor" && !record ? "ko" : "ok");
    // Petits plus : record de la séance, série d'optimales, comparaison à la moyenne.
    const extras = [
      ...(record ? ["🏆 Record de la séance !"] : []),
      ...(streak >= 2 ? [`🔥 ${streak} croix optimales d'affilée`] : []),
      ...(!record && before && before.count >= 2 && a.timeMs < before.avgTimeMs ? ["Plus rapide que ta moyenne de la séance."] : []),
      ...(a.inspectionMs > INSPECTION_MS ? [`Inspection : ${Math.round(a.inspectionMs / 1000)} s (plus de 15 s).`] : []),
    ];
    replay?.dispose();
    const mine = playerAlg(phase.moves);
    replay = crossReplay(phase.optimal.solutions[0] ?? "", [
      { label: "Croix optimale", alg: switchFrame(phase.optimal.solutions[0] ?? "") },
      { label: "Ta croix (temps réel)", alg: phase.moves.map((m) => switchFrame(m)).join(" "), times: [...phase.times] },
    ]);
    lastResult = h(
      "div",
      { class: "cross-result" },
      h(
        "div",
        { class: "cross-head" },
        h("span", { class: `grade grade-${grade} grade-big` }, GRADE_LABEL[grade]),
        h("span", { class: "big-time" }, seconds(a.timeMs)),
      ),
      h("p", { class: "cross-praise" }, feedback.praise.join(" ")),
      ...(feedback.tip ? [h("p", { class: "cross-tip" }, `💡 ${feedback.tip}`)] : []),
      ...extras.map((t) => h("p", { class: "cross-extra" }, t)),
      h("p", { class: "muted small" }, `Tu as fait (${a.moves}) : `, h("code", {}, mine)),
      solutionsBlock(phase.optimal),
      replay.el,
    );
    void prepare();
  }

  function render(): void {
    if (ended) return;
    clearInterval(ticker);
    // Pendant la séance : nombre de croix et courbe des temps (dès 2 croix).
    count.replaceChildren(
      ...(results.length ? [h("p", { class: "muted small" }, `${results.length} croix faite${results.length > 1 ? "s" : ""}.`)] : []),
      ...(results.length >= 2 ? [timeCurve(results)] : []),
    );
    clock.hidden = phase.kind !== "inspecting" && phase.kind !== "solving";
    result.replaceChildren(...(lastResult && (phase.kind === "preparing" || phase.kind === "scrambling" || phase.kind === "error") ? [lastResult] : []));
    skipBtn.hidden = phase.kind !== "scrambling" && phase.kind !== "inspecting";
    switch (phase.kind) {
      case "preparing":
        status.replaceChildren(h("p", { class: "muted" }, "Calcul du mélange depuis l'état du cube…"));
        break;
      case "error":
        status.replaceChildren(
          h("p", { class: "status err" }, "Impossible de calculer le mélange (état du cube incohérent ?)."),
          h("button", { onclick: () => void prepare() }, "Réessayer"),
        );
        break;
      case "scrambling": {
        const view = phase.tracker.view();
        status.replaceChildren(
          h("p", { class: "muted small" }, lastResult ? "Mélange suivant" : "Mélange", " (blanc en haut, vert devant) :"),
          h(
            "p",
            { class: "scramble" },
            ...view.steps.flatMap((s, i) => [i > 0 ? " " : "", h("span", { class: `step ${s.state}` }, s.text)]),
          ),
          ...(view.corrections.length ? [h("p", { class: "corrections" }, `⚠ Corrige d'abord : ${view.corrections.join(" ")}`)] : []),
          // Aperçu du cube une fois mélangé, blanc en haut (comme le mélange).
          h("div", { class: "scramble-preview-box" }, faceletsPreview(phase.target)),
        );
        break;
      }
      case "inspecting": {
        status.replaceChildren(
          h("p", { class: "cross-flip" }, "Retourne le cube : blanc en bas, vert devant."),
          h("p", {}, "Inspection : planifie ta croix blanche. Le chrono part à ton premier mouvement."),
          // Aperçu gardé pour vérifier le mélange, avec le verdict du cube lui-même.
          h("div", { class: "scramble-preview-box" }, faceletsPreview(phase.target)),
          cubeFacelets.get() === phase.target
            ? h("p", { class: "status ok" }, "✓ Ton cube correspond au mélange (aperçu blanc en haut).")
            : h("p", { class: "status err" }, "Ton cube ne correspond pas exactement au mélange : touche « Autre mélange » si besoin."),
        );
        const since = phase.since;
        const tick = () => {
          const left = INSPECTION_MS - (performance.now() - since);
          clock.textContent = left > 0 ? String(Math.ceil(left / 1000)) : "Vas-y !";
          clock.classList.toggle("late", left <= 0);
        };
        tick();
        ticker = window.setInterval(tick, 200);
        break;
      }
      case "solving": {
        status.replaceChildren(h("p", {}, "Croix en cours…"));
        const start = phase.times[0];
        const tick = () => (clock.textContent = formatTime(performance.now() - start));
        clock.classList.remove("late");
        tick();
        ticker = window.setInterval(tick, 50);
        break;
      }
    }
  }

  let saved = false;
  async function end(): Promise<void> {
    if (ended) return;
    ended = true;
    prepId++;
    clearInterval(ticker);
    replay?.dispose();
    onEnded();
    if (results.length && !saved) {
      saved = true;
      await addTrainingSession({ date: Date.now(), kind: "cross", items: [], crosses: results });
    }
    container.replaceChildren(
      h(
        "section",
        { class: "card" },
        h("h2", {}, "Bilan · Croix"),
        results.length ? crossTable(results) : h("p", { class: "muted" }, "Aucune croix faite."),
        h("button", { onclick: () => onQuit() }, "Retour"),
      ),
    );
  }

  const unsubscribe = onCubeEvent((event) => {
    if (paused || ended) return;
    if (event.type === "move") onMove(event.move, performance.now());
    else if (event.type === "facelets" && phase.kind === "solving") {
      // État recalé par le cube (mouvement perdu) : la croix est peut-être faite.
      checkCross();
      render();
    }
  });
  const offSolved = onHelperSolved(() => {
    if (!paused && !ended) void prepare();
  });

  container.replaceChildren(
    h(
      "section",
      { class: "card cross-drill" },
      h("h2", {}, "Croix blanche"),
      status,
      clock,
      result,
      count,
      h("div", { class: "row" }, skipBtn, endBtn),
    ),
  );
  void prepare();

  return {
    pause() {
      paused = true;
      pausedState = cubeFacelets.get();
      clearInterval(ticker);
    },
    resume() {
      paused = false;
      // Cube tourné pendant l'absence : nouveau mélange depuis son état actuel.
      if (cubeFacelets.get() !== pausedState || phase.kind === "solving") void prepare();
      else render();
    },
    dispose() {
      prepId++;
      clearInterval(ticker);
      replay?.dispose();
      unsubscribe();
      offSolved();
    },
  };
}

/** Sans cube : mélange depuis le cube résolu, croix optimale à la demande. */
function runManual(container: HTMLElement, onQuit: () => void, onEnded: () => void): SessionControl {
  const body = h("div", {});
  async function next(): Promise<void> {
    body.replaceChildren(h("p", { class: "muted" }, "Calcul du mélange…"));
    const scramble = await generateScramble();
    const opt = optimalCross(applyAlg(SOLVED, scramble), CROSS_FACE);
    const reveal = h(
      "button",
      {
        class: "secondary",
        onclick: () => reveal.replaceWith(solutionsBlock(opt)),
      },
      "Voir la croix optimale",
    );
    body.replaceChildren(
      h("p", { class: "muted small" }, "Mélange depuis le cube résolu (blanc en haut, vert devant) :"),
      h("p", { class: "scramble" }, scramble),
      h("div", { class: "scramble-preview-box" }, faceletsPreview(applyAlg(SOLVED, scramble))),
      h("p", {}, "Retourne le cube (blanc en bas, vert devant), planifie ta croix blanche, fais-la, puis compare."),
      reveal,
    );
  }
  container.replaceChildren(
    h(
      "section",
      { class: "card cross-drill" },
      h("h2", {}, "Croix blanche"),
      h("p", { class: "muted small" }, "Sans cube connecté : pas de chrono ni de suivi, seulement le mélange et la solution optimale."),
      body,
      h("div", { class: "row" }, h("button", { class: "secondary", onclick: () => void next() }, "Mélange suivant"), h("button", { onclick: () => {
        onEnded();
        onQuit();
      } }, "Terminer")),
    ),
  );
  void next();
  return { pause() {}, resume() {}, dispose() {} };
}
