// Dessin fixe d'un Megaminx (page Megaminx), comme le petit cube de la page Débutant :
// pièce dont on parle avec un liseré blanc, ce qui est déjà fait en couleur, le reste en gris,
// centres toujours en couleur pour se repérer. (Pas d'atténuation : le blanc atténué
// ressemblerait au gris, qui est une couleur du Megaminx.)

import type { MegaFace } from "../cube/megaminx";
import { drawState, type MegaState, type View } from "../cube/megaminx-model";

const NS = "http://www.w3.org/2000/svg";
const GRAY = "#4a525e";

/** Couleurs des faces (noms cubing.js, schéma standard). */
export const MEGA_HEX: Record<MegaFace, string> = {
  U: "#f4f4f4", // blanc
  F: "#00a651", // vert
  R: "#e8262b", // rouge
  BR: "#1e64d6", // bleu
  BL: "#ffd500", // jaune
  L: "#8e44c9", // violet
  FR: "#f0deb4", // crème
  FL: "#62b8ff", // bleu clair
  DL: "#ff7a1a", // orange
  B: "#9be33a", // vert clair
  DR: "#ff80c8", // rose
  D: "#a3a9b0", // gris
};

/** Importance d'une pièce (par ses faces) : 2 = celle dont on parle (liseré), 1 = déjà faite (en couleur), 0 = le reste (gris). */
export type MegaEmphasis = (piece: MegaFace[], color: MegaFace) => 0 | 1 | 2;

export function megaSvg(state: MegaState, view: View, emphasis: MegaEmphasis, size = 110): SVGSVGElement {
  const stickers = drawState(state, view);
  const xs = stickers.flatMap((s) => s.points.map((p) => p[0]));
  const ys = stickers.flatMap((s) => s.points.map((p) => p[1]));
  const pad = 0.06;
  const [x0, y0] = [Math.min(...xs) - pad, Math.min(...ys) - pad];
  const [w, hgt] = [Math.max(...xs) - x0 + pad, Math.max(...ys) - y0 + pad];
  const svg = document.createElementNS(NS, "svg");
  for (const [k, v] of Object.entries({ viewBox: `${x0} ${y0} ${w} ${hgt}`, width: size, height: (size * hgt) / w, class: "case-svg mega-svg" })) svg.setAttribute(k, String(v));
  // Les pièces en vif à la fin, pour que leur liseré ne soit pas recouvert.
  const ranked = stickers.map((s) => ({ s, k: s.center ? -1 : emphasis(s.piece, s.color) })).sort((a, b) => (a.k === 2 ? 1 : 0) - (b.k === 2 ? 1 : 0));
  for (const { s, k } of ranked) {
    const poly = document.createElementNS(NS, "polygon");
    const attrs: Record<string, string | number> = {
      points: s.points.map(([a, b]) => `${a.toFixed(3)},${b.toFixed(3)}`).join(" "),
      fill: k === 0 ? GRAY : MEGA_HEX[s.color],
      "stroke-linejoin": "round",
    };
    if (k === 2) Object.assign(attrs, { stroke: "#fff", "stroke-width": 0.045 });
    for (const [a, v] of Object.entries(attrs)) poly.setAttribute(a, String(v));
    svg.append(poly);
  }
  return svg;
}
