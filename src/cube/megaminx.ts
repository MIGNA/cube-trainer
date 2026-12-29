// Méthode facile du Megaminx, pour un enfant qui sait résoudre le 3x3 (méthode débutant :
// le Belge, la chaise, le fêtard). Données pures : affichage dans ui/megaminx-summary.ts.
// Tout ce qui est affirmé ici (gestes, cas, ordre des faces) est vérifié sur le modèle du
// Megaminx de cubing.js par megaminx.test.ts.
//
import { BEGINNER_STEPS } from "./beginner";

// Repères : les faces sont nommées comme dans cubing.js. Dans le modèle, le blanc est U ;
// l'enfant tient le Megaminx blanc en bas, gris en haut : `PLAYER_ROTATION` passe du
// modèle à sa tenue, et les formules sont écrites dans sa tenue (U = la face grise du haut).

/** Faces du Megaminx (noms cubing.js). */
export type MegaFace = "U" | "F" | "L" | "BL" | "BR" | "R" | "D" | "B" | "DR" | "FR" | "FL" | "DL";

export const MEGA_FACES: readonly MegaFace[] = ["U", "F", "L", "BL", "BR", "R", "D", "B", "DR", "FR", "FL", "DL"];

/** Couleur de chaque face du modèle (schéma standard : chaque couleur foncée est opposée à sa version claire). */
export const MEGA_COLOR: Record<MegaFace, string> = {
  U: "blanc",
  F: "vert",
  R: "rouge",
  BR: "bleu",
  BL: "jaune",
  L: "violet",
  FR: "crème",
  FL: "bleu clair",
  DL: "orange",
  B: "vert clair",
  DR: "rose",
  D: "gris",
};

/** Faces autour du blanc (dans l'ordre où on les fait), puis faces autour du gris. */
export const RING_WHITE: readonly MegaFace[] = ["F", "R", "BR", "BL", "L"];
export const RING_GRAY: readonly MegaFace[] = ["FR", "FL", "DL", "B", "DR"];

/** Rotation du modèle vers la tenue de l'enfant : blanc en bas, gris en haut (vert en bas à droite devant, crème devant en haut). */
export const PLAYER_ROTATION = "Fv' Fv' Rv'";

export type Orbit = "EDGES" | "CORNERS";

/** Une pièce, décrite par les faces qu'elle touche. */
export type PieceTest = (faces: readonly MegaFace[], orbit: Orbit) => boolean;

const inWhite = (f: MegaFace) => RING_WHITE.includes(f);
const inGray = (f: MegaFace) => RING_GRAY.includes(f);
const count = (faces: readonly MegaFace[], test: (f: MegaFace) => boolean) => faces.filter(test).length;

/** Triangle d'une face X autour du blanc : son coin du bas (X + 2 faces grises voisines) et ses 2 arêtes X-face grise voisine. */
export const triangleOf =
  (x: MegaFace): PieceTest =>
  (faces, orbit) =>
    faces.includes(x) && (orbit === "EDGES" ? faces.length === 2 && inGray(faces.find((f) => f !== x)!) : count(faces, inGray) === 2);

/** Puits : coin entre deux faces voisines autour du blanc et une face autour du gris. */
export const isWell: PieceTest = (faces, orbit) => orbit === "CORNERS" && count(faces, inWhite) === 2 && count(faces, inGray) === 1;

export interface MegaAlg {
  name: string;
  /** Formule dans la tenue de l'enfant (blanc en bas, gris en haut ; U = face grise). */
  alg: string;
  when: string;
  /** Personnages et histoire d'un trait (repris du 3x3). */
  characters?: string[];
  tale?: string;
  /** Histoire, une ligne par mouvement (comme pour le 3x3). */
  story?: string[];
  /**
   * Dessin « avant » : rotation (depuis le modèle, blanc en U) qui met le Megaminx dans la
   * tenue du geste, puis l'inverse de la formule ; `piece` = faces de la pièce dont on parle.
   */
  picture?: { frame: string; piece: MegaFace[] };
}

export interface MegaStep {
  title: string;
  goal: string;
  hold?: string;
  text?: string[];
  /** Dessin du but (pièces de l'étape en vif) au lieu de la 3D. */
  goalPicture?: boolean;
  algs: MegaAlg[];
  tips?: string[];
  /**
   * Pièces finies à la fin de l'étape (3D : celles-ci en couleur, les précédentes atténuées).
   * Plusieurs parties (`parts`) : boutons pour les voir une par une (triangles par couleur).
   */
  parts: { label?: string; pieces: PieceTest }[];
}

const CHAISE_STORY = ["Il se lève", "Part très loin (deux crans !)", "Sa chaise tombe", "Il revient un peu sur ses pas", "Redresse sa chaise", "Revient devant sa chaise", "Se rassied"];

export const MEGA_STEPS: MegaStep[] = [
  {
    title: "1. L'étoile blanche",
    goal: "Placer les 5 arêtes blanches autour du centre blanc, chacune avec son autre couleur alignée sur le centre de la face voisine.",
    hold: "Pour cette étape seulement, regarde la face blanche.",
    text: [
      "C'est la croix du 3x3, avec 5 branches au lieu de 4. Pas de formule : place les arêtes une par une, en regardant.",
      "Vérifie chaque branche : l'autre couleur de l'arête doit être la même que le centre juste à côté.",
    ],
    algs: [],
    parts: [{ pieces: (f, o) => o === "EDGES" && f.includes("U") }],
  },
  {
    title: "2. Les coins blancs",
    goal: "Finir la face blanche : les 5 coins.",
    hold: "Pour chaque coin, penche le Megaminx selon la règle du haut (en haut de la page) : la place du coin devant toi, en bas.",
    text: ["Les gestes du 3x3 : monter, poser, redescendre (blanc devant, blanc à droite, blanc en haut, coin coincé). Rien de nouveau."],
    algs: [],
    parts: [{ pieces: (f, o) => o === "CORNERS" && f.includes("U") }],
  },
  {
    title: "3. La couronne : le Belge",
    goal: "Placer les 5 arêtes qui vont entre deux faces voisines du blanc : vert-rouge, rouge-bleu, bleu-jaune, jaune-violet, violet-vert.",
    goalPicture: true,
    text: [
      "Choisis une arête, par exemple vert-rouge. Trouve la face qui touche ses deux couleurs, à part le blanc : pour vert-rouge, c'est la crème. Ce sera la face du haut.",
      "Amène l'arête sur cette face, en ne tournant que des faces qui ne touchent pas le blanc (le gris et ses voisines) : elles ne cassent rien.",
      "Penche le Megaminx : cette face en haut, le blanc en bas sur le côté. Tourne le haut jusqu'à ce que la couleur de côté de l'arête soit juste au-dessus du centre de la même couleur, et mets ce centre devant toi : l'arête est en haut devant.",
      "Sa couleur du dessus te dit où elle descend : pareille au centre de droite, le Belge vers la droite ; pareille au centre de gauche, le Belge vers la gauche.",
    ],
    algs: BEGINNER_STEPS.find((s) => s.title.includes("Belge"))!.algs.map((a, i) => ({
      name: a.name,
      alg: a.alg,
      when:
        i === 0
          ? "L'arête en haut devant : sa couleur de devant pareille au centre de devant, celle du dessus pareille au centre de droite. Exemple : crème en haut, rouge devant, vert à droite (le blanc en bas à droite)."
          : "L'arête en haut devant, sa couleur du dessus pareille au centre de gauche. Exemple : crème en haut, vert devant, rouge à gauche (le blanc en bas à gauche).",
      characters: a.characters?.map((c) => c.replace("en vif sur l'image", "entourée de blanc sur l'image")),
      tale: a.tale,
      story: a.story,
      picture: { frame: i === 0 ? "Uv Fv Fv" : "Fv Fv Fv", piece: ["F", "R"] },
    })),
    tips: [
      "Arête déjà sur la couronne, mais à la mauvaise place ou retournée : penche le Megaminx avec cette place devant toi, juste sous la face du haut, et fais un Belge : elle sort en haut. Puis place-la normalement.",
    ],
    parts: [{ pieces: (f, o) => o === "EDGES" && f.length === 2 && f.every(inWhite) }],
  },
  {
    title: "4. Les côtés des triangles",
    goal: "Sous chaque face autour du blanc, il y aura un triangle : un coin pointé vers le haut et ses deux arêtes. On commence par les arêtes de tous les triangles, une couleur après l'autre.",
    hold: "Règle du haut pour chaque arête : penche le Megaminx, la place devant toi.",
    text: [
      "Le Belge du 3x3, vers la droite ou vers la gauche : l'arête à placer en haut devant, comme pour la couronne.",
      "Couleur par couleur, en faisant le tour : vert, rouge, bleu, jaune, violet. Toutes les arêtes d'abord : si on fait les coins en même temps, les arêtes du dernier triangle (violet) n'ont plus de place pour passer.",
    ],
    algs: [],
    parts: RING_WHITE.map((x) => ({ label: MEGA_COLOR[x], pieces: (f: readonly MegaFace[], o: Orbit) => o === "EDGES" && triangleOf(x)(f, o) })),
  },
  {
    title: "5. Les pointes des triangles",
    goal: "Le coin du bas de chaque triangle, entre ses deux arêtes.",
    hold: "Règle du haut pour chaque coin : penche le Megaminx, la place devant toi.",
    text: ["Monter, poser, redescendre, comme les coins blancs. Même ordre : vert, rouge, bleu, jaune, violet."],
    algs: [],
    parts: RING_WHITE.map((x) => ({ label: MEGA_COLOR[x], pieces: (f: readonly MegaFace[], o: Orbit) => o === "CORNERS" && triangleOf(x)(f, o) })),
  },
  {
    title: "6. Les puits",
    goal: "Entre deux triangles, il reste un trou en forme de puits : le coin du fond manque. Il y en a 5.",
    hold: "Gris en haut, le puits devant toi : face crème en haut devant, verte en bas à droite, rouge en bas à gauche (ou les couleurs du puits que tu fais).",
    text: [
      "Amène le coin à placer dans la face grise, au-dessus du puits.",
      "Le geste : on ouvre le puits, on fait monter-poser-redescendre avec la face de devant, on referme le puits.",
      "Si le coin arrive mal tourné, ressors-le avec le même geste et recommence, comme pour un coin blanc coincé.",
    ],
    algs: [
      {
        name: "Le puits, par la gauche",
        alg: "FL' F U F' FL",
        when: "Le coin est dans la face grise, au-dessus du puits.",
        story: ["On ouvre le puits (la face en bas à gauche s'écarte)", "La face de devant monte", "On pose le coin", "La face de devant redescend", "On referme le puits"],
      },
      {
        name: "Le puits, par la droite",
        alg: "FR F' U' F FR'",
        when: "Le même geste en miroir, si le coin arrive mieux de ce côté.",
        story: ["On ouvre le puits (la face en bas à droite s'écarte)", "La face de devant monte", "On pose le coin", "La face de devant redescend", "On referme le puits"],
      },
    ],
    parts: [{ pieces: isWell }],
  },
  {
    title: "7. Les arêtes du haut : le Belge",
    goal: "Placer les 5 arêtes entre les faces qui touchent le gris.",
    hold: "Gris en haut : c'est exactement la deuxième couronne du 3x3.",
    text: ["Le Belge, vers la droite ou vers la gauche, avec la face grise comme face du haut : l'arête à placer en haut devant, sa couleur de devant pareille au centre de devant."],
    algs: [],
    parts: [{ pieces: (f, o) => o === "EDGES" && f.length === 2 && f.every(inGray) }],
  },
  {
    title: "8. La face grise",
    goal: "Comme la face jaune du 3x3 : l'étoile, puis les arêtes à leur place, puis les coins à leur place, puis les coins tournés.",
    hold: "Gris en haut. Un cran = un cinquième de tour : U2, c'est deux crans (pas un demi-tour).",
    algs: [
      {
        name: "L'étoile grise",
        alg: "F R U R' U' F'",
        when: "Une seule arête grise bien tournée : mets-la à gauche. Deux mal tournées côte à côte : mets-les devant et à droite. Deux mal tournées séparées par une bonne : une devant, l'autre derrière à droite. Au plus trois fois.",
      },
      {
        name: "Les arêtes à leur place : la chaise",
        alg: "R U2 R' U' R U' R'",
        when: "Tourne le haut pour avoir le plus d'arêtes bien placées (deux voisines si possible). Deux voisines : mets-les à gauche et devant, la chaise fait tourner les trois autres (une ou deux fois). Une seule : mets-la à gauche. Deux séparées : l'une à droite, l'autre derrière à gauche. Aucune : d'où tu veux. Puis une chaise, et on recommence. Trois chaises au plus.",
        story: CHAISE_STORY,
      },
      {
        name: "Les coins à leur place : le fêtard",
        alg: "L' U2 R U2' L U2 R' U2'",
        when: "Le fêtard du 3x3, mais ses amis habitent plus loin : le haut tourne de deux crans au lieu d'un. Ne tourne plus le haut : les arêtes sont faites. Deux coins voisins bien placés : mets-les à droite (devant et derrière), les trois autres tournent (une ou deux fois). Un seul : mets-le devant à droite. Deux séparés : l'un devant à gauche, l'autre derrière à droite. Aucun : d'où tu veux. Puis un fêtard, et on recommence.",
        story: ["Ses amis de gauche montent", "Il va les voir (deux crans)", "Ses amis de droite montent", "Il va les voir", "Ceux de gauche en ont marre et rentrent", "Il va leur dire au revoir", "Ceux de droite rentrent aussi", "Il rentre chez lui"],
      },
      {
        name: "Les coins tournés : chaise à droite + chaise à gauche",
        alg: "R U2 R' U' R U' R' Uv' L' U2' L U L' U L Uv",
        when: "Seuls les deux coins de droite tournent sur eux-mêmes. Coin mal tourné devant à droite : la formule, une ou deux fois, jusqu'à ce que le gris soit en haut. Puis tourne le haut d'un cran vers la gauche (le coin de derrière à droite arrive devant à droite) et recommence. Le cinquième coin se règle tout seul ; à la fin, tourne le haut pour tout aligner.",
        story: [...CHAISE_STORY, "Tourne tout le Megaminx : la face de gauche passe devant", ...CHAISE_STORY.map((l) => `${l} (à gauche)`), "Remets le Megaminx comme au début"],
      },
    ],
    parts: [{ pieces: (f) => f.includes("D") }],
  },
];

/** La règle du haut, rappelée en tête de page. */
export const MEGA_RULE =
  "Au 3x3, monter-poser-redescendre et le Belge se font avec la face du haut. Au Megaminx, penche-le pour que la place à remplir soit devant toi, juste sous la face du haut : ensuite, c'est exactement le geste du 3x3. Il y a plusieurs façons de le pencher : si le geste casse une pièce déjà finie, défais-le et essaie une autre façon (il y en a toujours une qui marche).";

/** Geste en français d'un mouvement du Megaminx (tenue de l'enfant : gris en haut). */
export function describeMegaMove(move: string): string {
  if (move === "Uv'") return "tourner tout le Megaminx : la face de gauche passe devant";
  if (move === "Uv") return "tourner tout le Megaminx : la face de droite passe devant";
  const m = /^(U|F|R|L|FR|FL)(2?)('?)$/.exec(move);
  if (!m) return move;
  const [, face, two, prime] = m;
  const back = prime === "'";
  if (face === "U") return `le haut, ${two ? "deux crans" : "un cran"} vers la ${back ? "droite" : "gauche"}`;
  const names: Record<string, [string, string, string]> = {
    R: ["face de droite", "vers le haut", "vers le bas"],
    L: ["face de gauche", "vers le bas", "vers le haut"],
    F: ["face de devant", "sens des aiguilles d'une montre", "sens inverse"],
    FR: ["face en bas à droite", "sens des aiguilles d'une montre", "sens inverse"],
    FL: ["face en bas à gauche", "sens des aiguilles d'une montre", "sens inverse"],
  };
  const [name, fwd, bwd] = names[face];
  return `${name}, ${two ? "deux crans, " : ""}${back ? bwd : fwd}`;
}

/** Faces de chaque pièce, d'après un modèle (kpuzzle cubing.js) : une face touche une pièce si son tour la déplace. */
export interface KPuzzleLike {
  moveToTransformation(move: string): { transformationData: Record<string, { permutation: number[]; orientationDelta: number[] }> };
}

export function pieceFaces(kp: KPuzzleLike): Record<Orbit, MegaFace[][]> {
  const out = { EDGES: [] as MegaFace[][], CORNERS: [] as MegaFace[][] };
  for (const orbit of ["EDGES", "CORNERS"] as const) {
    const moved = MEGA_FACES.map((f) => {
      const t = kp.moveToTransformation(f).transformationData[orbit];
      return t.permutation.map((p, i) => p !== i || t.orientationDelta[i] !== 0);
    });
    const n = moved[0].length;
    for (let i = 0; i < n; i++) out[orbit].push(MEGA_FACES.filter((_, k) => moved[k][i]));
  }
  return out;
}

/**
 * Masque 3D (cubing.js, pièces repérées par leur identité) : pièces de `now` en couleur,
 * pièces finies avant (`before`) atténuées, le reste grisé ; centres toujours en couleur.
 */
export function megaMask(faces: Record<Orbit, MegaFace[][]>, before: PieceTest[], now: PieceTest): string {
  const orbit = (o: Orbit) =>
    faces[o].map((f) => (now(f, o) ? "-" : before.some((t) => t(f, o)) ? "D" : "I")).join("");
  return `EDGES:${orbit("EDGES")},CORNERS:${orbit("CORNERS")},CENTERS:${"-".repeat(12)}`;
}

/** Toutes les parties d'étapes avant l'étape `step` (partie `part`), dans l'ordre de la méthode. */
export function piecesBefore(step: number, part = 0): PieceTest[] {
  const out: PieceTest[] = [];
  MEGA_STEPS.forEach((s, i) => s.parts.forEach((p, j) => (i < step || (i === step && j < part)) && out.push(p.pieces)));
  return out;
}
