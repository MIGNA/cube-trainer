// Onglet Algos :
// - #/algos : catalogue par ensemble (CFOP : 21 PLL et 57 OLL ; 2-look ; débutant = synthèse de la méthode),
//   filtrable par état (filtres combinables), en blocs OLL/PLL repliables ;
// - #/algos/notation : catalogue avec la notation ouverte par-dessus (lien direct) ;
// - #/algos/<id> : fiche d'un cas (état d'apprentissage, set-up, mes algos, suggestions, ajout d'un algo).
// L'entraînement (étapes 5-7) piochera dans les cas « à travailler » avec l'algo choisi ici.

import type { View } from "../../app/router";
import { caseView } from "../../cube/case-diagram";
import { SET_CASES, findCase, mainAlg, myAlgs, suggestedAlgs, withMain, without, type AlgSet } from "../../cube/case-algs";
import { caseKind, checkCaseAlg, type CaseDef } from "../../cube/cases";
import { getSetting, setSetting, type CaseStatus } from "../../storage/settings";
import { caseSvg } from "../case-svg";
import { setupPanel } from "../setup-panel";
import { caseTimesCard } from "../case-times";
import { recordPanel } from "../record-panel";
import { openNotation } from "../notation-sheet";
import { h } from "../dom";
import { algView } from "../alg-view";
import { beginnerSummary } from "../beginner-summary";
import { megaminxSummary } from "../megaminx-summary";

/** Lien vers la fiche d'un cas ("T", "OLL 27"…). */
export const algoHref = (id: string) => `#/algos/${encodeURIComponent(id)}`;

const LABEL: Record<CaseStatus, string> = { new: "non appris", learning: "à travailler", known: "maîtrisé" };
const STATUSES: CaseStatus[] = ["new", "learning", "known"];

// Filtres d'état combinables : on affiche les cas dont l'état est coché ; aucun coché = tous.
const FILTERS: [CaseStatus, string][] = [
  ["learning", "À travailler"],
  ["known", "Maîtrisés"],
  ["new", "Non appris"],
];
const SETS: [AlgSet, string][] = [
  ["cfop", "CFOP"],
  ["2look", "2-look"],
  ["beginner", "Débutant"],
  ["megaminx", "Megaminx"],
];

// Choix d'affichage retenus d'une visite à l'autre (préférences de cet appareil).
type Block = "pll" | "oll";
interface Prefs {
  set: AlgSet;
  statuses: CaseStatus[];
  closed: Block[];
}
const PREFS_KEY = "algos-affichage";

function loadPrefs(): Prefs {
  const prefs: Prefs = { set: "cfop", statuses: [], closed: [] };
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as Partial<Prefs>;
    if (SETS.some(([s]) => s === saved.set)) prefs.set = saved.set!;
    if (Array.isArray(saved.statuses)) prefs.statuses = saved.statuses.filter((x) => STATUSES.includes(x));
    if (Array.isArray(saved.closed)) prefs.closed = saved.closed.filter((x) => x === "pll" || x === "oll");
  } catch {
    // stockage indisponible : valeurs par défaut
  }
  return prefs;
}

function savePrefs(prefs: Prefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // pas grave : le choix ne sera simplement pas retenu
  }
}

const titleOf = (c: CaseDef) => ({ eo: c.name, oll: c.id.replace("OLL ", ""), pll: `${c.id}-perm` })[caseKind(c)];
const subtitleOf = (c: CaseDef) => {
  const kind = caseKind(c);
  if (kind === "eo") return "croix jaune";
  return kind === "oll" && c.name !== titleOf(c) ? c.name : "";
};

// Dernier cas ouvert : le catalogue y revient en quittant la fiche.
let lastViewed: string | null = null;

export const casesView: View = {
  title: "Algos",
  mount(container, params) {
    if (params[0] === "notation") {
      // Lien direct : on revient à l'adresse du catalogue et on ouvre la notation par-dessus.
      history.replaceState(history.state, "", "#/algos");
      const cleanup = mountCatalogue(container);
      openNotation();
      return cleanup;
    }
    const c = params[0] ? findCase(decodeURIComponent(params[0])) : undefined;
    if (c) return mountCase(container, c);
    return mountCatalogue(container);
  },
};

// --- Catalogue ------------------------------------------------------------

function mountCatalogue(container: HTMLElement): () => void {
  let statuses: Record<string, CaseStatus> = {};
  let algs: Record<string, string[]> = {};
  const prefs = loadPrefs();
  const active = new Set(prefs.statuses);
  const save = () => savePrefs({ ...prefs, statuses: [...active] });
  const status = (id: string): CaseStatus => statuses[id] ?? "new";

  // Mode sélection : toucher un cas le coche (au lieu d'ouvrir sa fiche) ; une barre en bas
  // applique un état à tous les cas cochés d'un coup.
  let selecting = false;
  const selected = new Set<string>();

  const cards = new Map<string, HTMLElement>();
  function card(c: CaseDef): HTMLElement {
    const sub = subtitleOf(c);
    const el = h(
      "a",
      {
        class: "case-card",
        href: algoHref(c.id),
        onclick: (e: Event) => {
          if (!selecting) return;
          e.preventDefault();
          if (selected.has(c.id)) selected.delete(c.id);
          else selected.add(c.id);
          refreshSelection();
        },
      },
      h("span", { class: "case-check", "aria-hidden": "true" }, "✓"),
      caseSvg(caseView(c.alg), caseKind(c)),
      h("strong", {}, titleOf(c)),
      sub ? h("small", { class: "muted" }, sub) : null,
      h("code", { class: "case-alg" }),
      h("span", { class: "case-badge" }),
    );
    if (c.id === lastViewed) el.classList.add("target");
    cards.set(c.id, el);
    return el;
  }

  const setFilters = (change: () => void) => {
    change();
    // Tout coché revient à ne rien filtrer : on rallume « Tous ».
    if (active.size === STATUSES.length) active.clear();
    save();
    refresh();
  };
  const setBtns = SETS.map(([s, label]) =>
    h("button", { class: "secondary", onclick: () => ((prefs.set = s), save(), build(), refresh()) }, label),
  );
  const allBtn = h("button", { class: "secondary", onclick: () => setFilters(() => active.clear()) }, "Tous");
  const filterBtns = FILTERS.map(([f, label]) => {
    const n = h("span", { class: "filter-count" });
    const btn = h(
      "button",
      { class: "secondary", onclick: () => setFilters(() => (active.has(f) ? active.delete(f) : active.add(f))) },
      label,
      " ",
      n,
    );
    return { f, btn, n };
  });

  // Blocs PLL et OLL repliables (ouverts par défaut, état retenu).
  const blocks = (["pll", "oll"] as Block[]).map((b) => {
    const title = h("span", {});
    const count = h("span", { class: "case-count" });
    const body = h("div", {});
    const empty = h("p", { class: "muted small" }, "Aucun cas avec ces filtres.");
    // « Tout cocher » : seulement les cas affichés (filtres compris).
    const checkAll = h("button", { class: "secondary check-all", onclick: () => toggleBlock(block) }, "Tout cocher");
    const el = h("details", { class: "card case-block" }, h("summary", {}, h("h2", {}, title, count)), checkAll, body, empty) as HTMLDetailsElement;
    el.open = !prefs.closed.includes(b);
    el.addEventListener("toggle", () => {
      prefs.closed = el.open ? prefs.closed.filter((x) => x !== b) : [...new Set([...prefs.closed, b])];
      save();
    });
    const block = { b, el, title, count, body, empty, checkAll, cases: [] as CaseDef[] };
    return block;
  });
  type BlockView = (typeof blocks)[number];

  const visibleIds = (block: BlockView) => block.cases.filter((c) => !cards.get(c.id)!.hidden).map((c) => c.id);
  function toggleBlock(block: BlockView): void {
    const ids = visibleIds(block);
    const all = ids.length > 0 && ids.every((id) => selected.has(id));
    for (const id of ids) {
      if (all) selected.delete(id);
      else selected.add(id);
    }
    refreshSelection();
  }

  const selectBtn = h("button", { class: "secondary", onclick: () => setSelecting(!selecting) }, "Sélectionner");
  const selCount = h("span", { class: "selection-count" });
  const applyBtns = STATUSES.map((st) =>
    h("button", { class: `secondary status-${st}`, onclick: () => void applyStatus(st) }, LABEL[st].replace(/^./, (x) => x.toUpperCase())),
  );
  const selectionBar = h(
    "div",
    { class: "selection-bar" },
    selCount,
    h("div", { class: "row" }, ...applyBtns),
    h("button", { class: "link", onclick: () => setSelecting(false) }, "Annuler"),
  );

  function setSelecting(on: boolean): void {
    selecting = on;
    selected.clear();
    selectBtn.textContent = on ? "Annuler la sélection" : "Sélectionner";
    selectBtn.classList.toggle("selected", on);
    refreshSelection();
  }

  function refreshSelection(): void {
    container.classList.toggle("selecting", selecting);
    selectionBar.hidden = !selecting;
    for (const [id, el] of cards) el.classList.toggle("checked", selecting && selected.has(id));
    for (const block of blocks) {
      block.checkAll.hidden = !selecting || prefs.set === "beginner" || prefs.set === "megaminx";
      const ids = visibleIds(block);
      block.checkAll.textContent = ids.length > 0 && ids.every((id) => selected.has(id)) ? "Tout décocher" : "Tout cocher";
    }
    selCount.textContent = selected.size === 0 ? "Touche les cas à changer" : `${selected.size} cas → `;
    for (const b of applyBtns) b.disabled = selected.size === 0;
  }

  async function applyStatus(st: CaseStatus): Promise<void> {
    // Relu juste avant d'écrire : ne pas écraser un changement fait ailleurs.
    const next = { ...(await getSetting("caseStatus")) };
    for (const id of selected) {
      if (st === "new") delete next[id];
      else next[id] = st;
    }
    await setSetting("caseStatus", next);
    statuses = next;
    setSelecting(false);
    refresh();
  }
  // Débutant : simple synthèse de la méthode, sans état ni filtres.
  const beginner = beginnerSummary();
  const megaminx = megaminxSummary();
  const intro = h(
    "p",
    { class: "muted small" },
    "Dernière couche en haut (jaune), face verte devant. Les flèches montrent où va chaque pièce. Touche un cas pour choisir ton algo et son état.",
  );
  const statusRow = h("div", { class: "case-filters" }, allBtn, ...filterBtns.map((b) => b.btn));

  // Contenu des blocs selon l'ensemble choisi.
  function build(): void {
    const set = SET_CASES[prefs.set];
    // Débutant et Megaminx : pages de synthèse, sans cas ni état.
    const isBeginner = prefs.set === "beginner" || prefs.set === "megaminx";
    beginner.hidden = prefs.set !== "beginner";
    megaminx.hidden = prefs.set !== "megaminx";
    intro.hidden = isBeginner;
    statusRow.hidden = isBeginner;
    selectBtn.hidden = isBeginner;
    if (isBeginner && selecting) setSelecting(false);
    for (const block of blocks) {
      const groups = set[block.b];
      block.cases = groups.flatMap((g) => g.cases);
      block.el.hidden = block.cases.length === 0;
      const name = block.b.toUpperCase() + (prefs.set === "2look" ? " 2-look" : "");
      block.title.textContent = `${name} (${block.cases.length})`;
      block.body.replaceChildren(
        ...groups.map((g) =>
          h(
            "div",
            { class: "case-group" },
            g.label ? h("h3", { class: "case-group-title" }, g.label) : null,
            g.hint ? h("p", { class: "muted small case-group-hint" }, g.hint) : null,
            h("div", { class: "case-grid" }, ...g.cases.map((c) => cards.get(c.id) ?? card(c))),
          ),
        ),
      );
    }
    setBtns.forEach((btn, i) => btn.classList.toggle("selected", SETS[i][0] === prefs.set));
  }

  function refresh(): void {
    const shown = (s: CaseStatus) => active.size === 0 || active.has(s);
    for (const block of blocks) {
      for (const c of block.cases) {
        const el = cards.get(c.id)!;
        const s = status(c.id);
        el.classList.toggle("learning", s === "learning");
        el.classList.toggle("known", s === "known");
        el.querySelector(".case-badge")!.textContent = LABEL[s];
        el.querySelector(".case-alg")!.textContent = mainAlg(c, algs);
        el.hidden = !shown(s);
      }
      // Groupe sans cas visible masqué ; message si plus rien dans le bloc.
      for (const g of block.body.children) {
        (g as HTMLElement).hidden = [...g.querySelectorAll<HTMLElement>(".case-card")].every((el) => el.hidden);
      }
      block.empty.hidden = block.cases.some((c) => shown(status(c.id)));
      const n = (s: CaseStatus) => block.cases.filter((c) => status(c.id) === s).length;
      block.count.textContent = ` · ${n("known")} maîtrisés, ${n("learning")} à travailler`;
    }
    const all = blocks.flatMap((b) => b.cases);
    allBtn.classList.toggle("selected", active.size === 0);
    for (const { f, btn, n } of filterBtns) {
      btn.classList.toggle("selected", active.has(f));
      n.textContent = `(${all.filter((c) => status(c.id) === f).length})`;
    }
    refreshSelection(); // les filtres changent les cas visibles (« Tout cocher »)
  }

  container.append(
    h("h1", {}, "Algos"),
    intro,
    h("div", { class: "case-filters" }, ...setBtns),
    statusRow,
    h("div", { class: "row selection-toggle" }, selectBtn),
    beginner,
    megaminx,
    ...blocks.map((b) => b.el),
    selectionBar,
  );
  build();
  refresh();
  if (lastViewed) cards.get(lastViewed)?.scrollIntoView({ block: "center" });

  void Promise.all([getSetting("caseStatus"), getSetting("caseAlgs")]).then(([s, a]) => {
    statuses = s;
    algs = a;
    refresh();
  });
  // Le conteneur est partagé par toutes les pages : ne pas y laisser la classe du mode sélection.
  return () => container.classList.remove("selecting");
}

// --- Fiche d'un cas -------------------------------------------------------

function mountCase(container: HTMLElement, c: CaseDef): () => void {
  lastViewed = c.id;
  let statuses: Record<string, CaseStatus> = {};
  let algs: Record<string, string[]> = {};
  const list = () => myAlgs(c, algs);

  async function saveStatus(s: CaseStatus): Promise<void> {
    statuses = { ...statuses };
    if (s === "new") delete statuses[c.id];
    else statuses[c.id] = s;
    refresh();
    await setSetting("caseStatus", statuses);
  }

  async function saveAlgs(next: string[]): Promise<void> {
    algs = { ...algs };
    // L'algo standard seul = valeur par défaut, inutile de la stocker.
    if (next.length === 1 && next[0] === c.alg) delete algs[c.id];
    else algs[c.id] = next;
    refresh();
    await setSetting("caseAlgs", algs);
  }

  const setup = setupPanel(c);
  const statusBtns = STATUSES.map((s) => h("button", { class: "secondary", onclick: () => void saveStatus(s) }, LABEL[s]));
  const mine = h("div", { class: "alg-list" });
  const suggestions = h("div", { class: "alg-list" });
  const suggestionsCard = h("section", { class: "card" }, h("h2", {}, "Suggestions"), suggestions);

  const input = h("input", {
    type: "text",
    placeholder: "ex. R U R' U' …",
    autocapitalize: "off",
    autocomplete: "off",
  }) as HTMLInputElement;
  input.spellcheck = false;
  const message = h("p", { class: "status" });
  // Formule enregistrée avec le cube : placée dans le champ, à vérifier (et corriger) avant l'ajout.
  const record = recordPanel(c, (alg) => {
    input.value = alg;
    message.classList.remove("ok", "err");
    message.textContent = "Formule enregistrée. Corrige-la si besoin (r, M, rotations…), puis touche « Vérifier ».";
  });
  function addCustom(): void {
    const result = checkCaseAlg(c, input.value);
    message.classList.toggle("ok", result.ok);
    message.classList.toggle("err", !result.ok);
    if (!result.ok) {
      message.textContent = result.error;
      return;
    }
    message.textContent = "Algo vérifié et choisi ✓";
    record.reset();
    input.value = "";
    void saveAlgs(withMain(list(), result.alg));
  }

  function row(alg: string, ...actions: (HTMLElement | null)[]): HTMLElement {
    return h("div", { class: "alg-row" }, algView(alg, { interactive: true }), h("div", { class: "alg-actions" }, ...actions));
  }

  function refresh(): void {
    const s = statuses[c.id] ?? "new";
    statusBtns.forEach((b, i) => b.classList.toggle("selected", STATUSES[i] === s));

    const current = list();
    setup.refresh([...current, ...suggestedAlgs(c)]);
    mine.replaceChildren(
      ...current.map((alg, i) =>
        i === 0
          ? row(alg, h("span", { class: "alg-main" }, "★ entraîné"), current.length > 1 ? removeBtn(alg) : null)
          : row(alg, h("button", { class: "secondary", onclick: () => void saveAlgs(withMain(current, alg)) }, "Entraîner"), removeBtn(alg)),
      ),
    );
    const others = suggestedAlgs(c).filter((a) => !current.includes(a));
    suggestions.replaceChildren(...others.map((alg) => row(alg, h("button", { class: "secondary", onclick: () => void saveAlgs(withMain(current, alg)) }, "Choisir"))));
    suggestionsCard.hidden = others.length === 0;
  }

  function removeBtn(alg: string): HTMLElement {
    return h("button", { class: "secondary", title: "Retirer de mes algos", onclick: () => void saveAlgs(without(list(), alg)) }, "✕");
  }

  const sub = subtitleOf(c);
  container.append(
    h("a", { href: "#/algos", class: "back" }, "‹ Algos"),
    h(
      "section",
      { class: "card case-head" },
      caseSvg(caseView(c.alg), caseKind(c), 140),
      h("div", {}, h("h1", {}, titleOf(c)), sub ? h("p", { class: "muted" }, sub) : null, h("div", { class: "case-filters" }, ...statusBtns)),
    ),
    setup.el,
    h(
      "section",
      { class: "card" },
      h("h2", {}, "Mes algos"),
      h("p", { class: "muted small" }, "Le premier (★) est celui que tu entraînes."),
      mine,
    ),
    // Temps par situation : pas pour les croix du 2-look (jamais reconnues en solve ni en exercice).
    ...(caseKind(c) === "eo" ? [] : [caseTimesCard(c.id)]),
    suggestionsCard,
    h(
      "section",
      { class: "card" },
      h("h2", {}, "Ajouter mon algo"),
      h("p", { class: "muted small" }, "Il est vérifié sur le cube virtuel : il doit résoudre ce cas sans casser les deux premières couches. AUF, rotations (x y z) et mouvements larges (r, Rw, M) acceptés."),
      h(
        "form",
        { class: "alg-form", onsubmit: (e: Event) => (e.preventDefault(), addCustom()) },
        input,
        h("button", { type: "submit" }, "Vérifier"),
      ),
      message,
      record.el,
    ),
  );
  refresh();

  void Promise.all([getSetting("caseStatus"), getSetting("caseAlgs")]).then(([s, a]) => {
    statuses = s;
    algs = a;
    refresh();
  });
  return () => {
    setup.destroy();
    record.destroy();
  };
}
