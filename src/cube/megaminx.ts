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
  picture?: MegaPicture;
}

/**
 * Dessin « avant » d'une formule : le Megaminx tenu face `top` en haut, face `front` devant
 * (couleurs du modèle), puis `setup` (par défaut l'inverse de la formule).
 * `piece` = faces de la pièce dont on parle (entourée). Vue `top` : la face du haut de près,
 * `show` dit quoi colorier (autocollants gris seulement, arêtes, coins ou toute la face).
 */
export interface MegaPicture {
  top: MegaFace;
  front: MegaFace;
  setup?: string;
  piece?: MegaFace[];
  /** Pièces déjà posées dans cette étape (en couleur sur le dessin). */
  done?: MegaFace[][];
  view?: "front" | "top";
  show?: "gray" | "edges" | "corners" | "all";
  /** Légende : quel cas le dessin montre. */
  caption?: string;
}

export interface MegaStep {
  title: string;
  goal: string;
  hold?: string;
  text?: string[];
  /** Dessin du but (pièces de l'étape entourées) : vu de dessous (`below`), de face, gris en haut (`front`), ou pas de dessin (`none`). */
  picture: "below" | "front" | "none";
  algs: MegaAlg[];
  tips?: string[];
  /** Pièces finies à la fin de l'étape (plusieurs parties : une par face, pour l'ordre des vérifications). */
  parts: { label?: string; pieces: PieceTest }[];
}

const CHAISE_STORY = ["Il se lève", "Part très loin (deux crans !)", "Sa chaise tombe", "Il revient un peu sur ses pas", "Redresse sa chaise", "Revient devant sa chaise", "Se rassied"];

export const MEGA_STEPS: MegaStep[] = [
  {
    title: "1. L'étoile blanche",
    goal: "Placer les 5 arêtes blanches autour du centre blanc, chacune avec son autre couleur alignée sur le centre de la face voisine.",
    hold: "Pour cette étape seulement, regarde la face blanche.",
    picture: "below",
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
    picture: "below",
    text: [
      "Choisis un coin blanc, par exemple blanc-vert-rouge. Trouve la face qui touche ses deux autres couleurs, à part le blanc : pour vert-rouge, c'est la crème. Ce sera la face du haut.",
      "Amène le coin sur cette face, en ne tournant que des faces qui ne touchent pas le blanc (le gris et ses voisines) : elles ne cassent rien.",
      "Penche le Megaminx : cette face en haut, la place du coin devant toi en bas à droite (le blanc en bas à droite). Tourne le haut pour mettre le coin juste au-dessus de sa place.",
      "Regarde son autocollant blanc : devant, à droite ou en haut. Chaque cas a sa formule, ce sont celles du 3x3.",
    ],
    algs: BEGINNER_STEPS.find((s) => s.title.includes("Coins blancs"))!.algs.map((a): MegaAlg => {
      const alg = a.alg.replace(/^y /, "Uv ");
      const base = { name: a.name, alg, story: a.story?.map((l) => l.replace("le cube", "le Megaminx")) };
      const picture = (setup?: string): MegaPicture => ({ top: "FR", front: "R", piece: ["U", "F", "R"], setup });
      switch (a.name) {
        case "Blanc devant":
          return { ...base, when: "Le coin au-dessus de sa place, son autocollant blanc regarde vers toi.", picture: picture() };
        case "Blanc à droite":
          return { ...base, when: "Le coin au-dessus de sa place, son autocollant blanc regarde vers la droite. On tourne tout le Megaminx d'un cran : le blanc regarde vers toi, le coin est au-dessus de sa place à gauche.", picture: picture() };
        case "Blanc en haut":
          return {
            ...base,
            when: "L'autocollant blanc regarde vers le haut : on le ramène d'abord sur le côté. Ensuite, tourne le haut pour remettre le coin au-dessus de sa place : c'est « blanc devant » ou « blanc à droite ». Coin au-dessus de la place de gauche : le miroir L' U L.",
            picture: picture("F' U2 L F"),
          };
        default:
          return {
            ...base,
            when: "Un coin blanc est en bas mais mal placé ou mal tourné : mets-le en bas à droite (même tenue), et fais-le sortir. Il est alors en haut : on revient à un cas connu.",
            picture: picture("R U2 L U' R'"),
          };
      }
    }),
    parts: [{ pieces: (f, o) => o === "CORNERS" && f.includes("U") }],
  },
  {
    title: "3. La couronne : le Belge",
    goal: "Placer les 5 arêtes qui vont entre deux faces voisines du blanc : vert-rouge, rouge-bleu, bleu-jaune, jaune-violet, violet-vert.",
    picture: "below",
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
      picture: { top: "FR", front: i === 0 ? "R" : "F", piece: ["F", "R"] },
    })),
    tips: [
      "Arête déjà sur la couronne, mais à la mauvaise place ou retournée : penche le Megaminx avec cette place devant toi, juste sous la face du haut, et fais un Belge : elle sort en haut. Puis place-la normalement.",
    ],
    parts: [{ pieces: (f, o) => o === "EDGES" && f.length === 2 && f.every(inWhite) }],
  },
  {
    title: "4. Les puits et les côtés des triangles",
    goal: "Gris en haut, chaque face qui touche le gris a un V à remplir en bas : le puits (le coin du fond, entre deux triangles) et ses deux murs (un côté de chaque triangle voisin).",
    hold: "Gris en haut, la face dont on remplit le V devant toi. Exemple : crème devant ; son V, c'est le coin crème-vert-rouge et les arêtes crème-vert (à droite) et crème-rouge (à gauche).",
    picture: "front",
    text: [
      "Choisis une face qui touche le gris (dans l'ordre que tu veux) et mets-la devant toi. Les pièces de son V ont sa couleur et celles des faces d'en bas : à droite et à gauche (vert et rouge pour la crème).",
      "D'abord le puits : amène son coin sur la face grise, en haut devant à droite. Regarde la couleur du dessus : trois cas, trois petites formules.",
      "Puis les deux murs, dans l'ordre que tu veux : amène l'arête sur la face grise. Sa couleur du dessus dit où la mettre et quelle formule faire.",
      "Finis un V avant de passer au suivant : tourne tout le Megaminx pour mettre la face suivante devant.",
    ],
    algs: [
      {
        name: "Le puits : couleur de droite dessus",
        alg: "F U F",
        when: "Le coin en haut devant à droite. Dessus : la couleur de la face en bas à droite (vert). La couleur de devant (crème) est devant.",
        picture: { top: "D", front: "FR", piece: ["F", "R", "FR"] },
      },
      {
        name: "Le puits : couleur de devant dessus",
        alg: "R' F R",
        when: "Le coin en haut devant à droite. Dessus : la couleur de la face de devant (crème).",
        picture: { top: "D", front: "FR", piece: ["F", "R", "FR"] },
      },
      {
        name: "Le puits : couleur de gauche dessus",
        alg: "F' L F' L'",
        when: "Le coin en haut devant à droite. Dessus : la couleur de la face en bas à gauche (rouge).",
        picture: { top: "D", front: "FR", piece: ["F", "R", "FR"] },
      },
      {
        name: "Le mur de droite",
        alg: "F L F' L' F'",
        when: "L'arête en haut à gauche, sur la face grise. Dessus : la couleur de devant (crème) ; l'autre (vert) sur la face de gauche.",
        picture: { top: "D", front: "FR", piece: ["F", "FR"], done: [["F", "R", "FR"]] },
      },
      {
        name: "Le mur de droite, arête retournée",
        alg: "F L F U F L' F'",
        when: "L'arête en haut devant. Dessus : la couleur d'en bas à droite (vert) ; devant : la crème.",
        picture: { top: "D", front: "FR", piece: ["F", "FR"], done: [["F", "R", "FR"]] },
      },
      {
        name: "Le mur de gauche",
        alg: "F' R' F R F",
        when: "Le miroir du mur de droite : l'arête en haut à droite. Dessus : la couleur de devant (crème) ; l'autre (rouge) sur la face de droite.",
        picture: { top: "D", front: "FR", piece: ["R", "FR"], done: [["F", "R", "FR"]] },
      },
      {
        name: "Le mur de gauche, arête retournée",
        alg: "F' R' F' U' F' R F",
        when: "L'arête en haut devant. Dessus : la couleur d'en bas à gauche (rouge) ; devant : la crème.",
        picture: { top: "D", front: "FR", piece: ["R", "FR"], done: [["F", "R", "FR"]] },
      },
    ],
    tips: [
      "Puits mal tourné (avant de poser les murs) : tourne la face de devant de deux crans, il remonte sur la face grise.",
      "Mur retourné à sa place : la formule à l'envers le ressort sur la face grise. À droite F L F L' F', à gauche F' R' F' R F.",
      "Pièce ailleurs que sur la face grise : sur une face dont le V n'est pas commencé, mets cette face devant et tourne-la, la pièce monte. Coincée entre deux V finis : un coin se sort comme un coin coincé (étape 5), une arête avec un Belge (étape 6).",
    ],
    parts: RING_GRAY.map((x) => ({
      label: MEGA_COLOR[x],
      pieces: (f: readonly MegaFace[], o: Orbit) => f.includes(x) && (o === "EDGES" ? f.length === 2 && f.some(inWhite) : isWell(f, o)),
    })),
  },
  {
    title: "5. Les pointes des triangles",
    goal: "Il manque le coin du haut de chaque triangle, entre deux V. Ce sont les coins blancs, avec la couleur du triangle à la place du blanc : mêmes formules.",
    hold: "Gris en haut, la place de la pointe devant toi en bas à droite, sous l'arête entre la face de devant et celle de droite.",
    picture: "front",
    text: [
      "Choisis une pointe, par exemple celle du triangle vert : le coin vert-crème-bleu clair.",
      "Mets ses deux autres couleurs devant et à droite : crème devant, bleu clair à droite. Sa place est en bas à droite de la face de devant, au-dessus du triangle vert.",
      "Amène le coin sur la face grise, juste au-dessus de sa place (en haut devant à droite).",
      "Regarde où est la couleur du triangle (le vert) : devant, à droite ou en haut. Chaque cas a sa formule, celles des coins blancs.",
    ],
    algs: BEGINNER_STEPS.find((s) => s.title.includes("Coins blancs"))!.algs.map((a): MegaAlg => {
      const base = { name: a.name.replace("Blanc", "Couleur du triangle"), alg: a.alg.replace(/^y /, "Uv "), story: a.story?.map((l) => l.replace("le cube", "le Megaminx")) };
      const picture = (setup?: string): MegaPicture => ({ top: "D", front: "FR", piece: ["F", "FR", "FL"], setup });
      switch (a.name) {
        case "Blanc devant":
          return { ...base, when: "Le coin au-dessus de sa place, la couleur du triangle (vert) regarde vers toi.", picture: picture() };
        case "Blanc à droite":
          return { ...base, when: "Le coin au-dessus de sa place, le vert regarde vers la droite. On tourne tout le Megaminx d'un cran : le vert regarde vers toi, le coin est au-dessus de sa place à gauche.", picture: picture() };
        case "Blanc en haut":
          return {
            ...base,
            when: "Le vert regarde vers le haut : on le ramène d'abord sur le côté. Ensuite, tourne le haut pour remettre le coin au-dessus de sa place : c'est un des deux cas d'avant.",
            picture: picture("F' U2 L F L'"),
          };
        default:
          return {
            ...base,
            name: "Coin coincé",
            when: "Un coin est dans la place d'une pointe mais n'est pas le bon, ou mal tourné : mets cette place en bas à droite (même tenue) et fais-le sortir. Il est alors sur la face grise : on revient à un cas connu.",
            picture: picture("R U R' U' R U R'"),
          };
      }
    }),
    parts: [{ pieces: (f, o) => o === "CORNERS" && count(f, inGray) === 2 && count(f, inWhite) === 1 }],
  },
  {
    title: "6. Les arêtes du haut : le Belge",
    goal: "Placer les 5 arêtes entre les faces qui touchent le gris.",
    picture: "front",
    text: [
      "Gris en haut, comme la deuxième couronne du 3x3 : la face grise est la seule qu'on tourne pour amener une arête.",
      "Trouve une arête sans gris sur la face grise. Tourne le haut jusqu'à ce que sa couleur de côté soit juste au-dessus du centre de la même couleur, et mets ce centre devant toi : l'arête est en haut devant.",
      "Sa couleur du dessus te dit où elle descend : pareille au centre de droite, le Belge vers la droite ; pareille au centre de gauche, le Belge vers la gauche.",
    ],
    algs: BEGINNER_STEPS.find((s) => s.title.includes("Belge"))!.algs.map((a, i) => ({
      name: a.name,
      alg: a.alg,
      when:
        i === 0
          ? "Gris en haut, l'arête en haut devant, sa couleur du dessus pareille au centre de droite. Exemple : crème devant, bleu clair à droite."
          : "Gris en haut, l'arête en haut devant, sa couleur du dessus pareille au centre de gauche. Exemple : bleu clair devant, crème à gauche.",
      story: a.story,
      picture: { top: "D", front: i === 0 ? "FR" : "FL", piece: ["FR", "FL"] },
    })),
    tips: ["Arête déjà entre deux faces mais à la mauvaise place ou retournée : mets cette place devant toi, à droite, et fais un Belge vers la droite : elle sort sur la face grise. Puis place-la normalement."],
    parts: [{ pieces: (f, o) => o === "EDGES" && f.length === 2 && f.every(inGray) }],
  },
  {
    title: "7. La face grise",
    goal: "Comme la face jaune du 3x3 : l'étoile, puis les arêtes à leur place, puis les coins à leur place, puis les coins tournés.",
    hold: "Gris en haut. Un cran = un cinquième de tour : U2, c'est deux crans (pas un demi-tour).",
    picture: "none",
    algs: [
      {
        name: "L'étoile grise",
        alg: "F R U R' U' F'",
        picture: { top: "D", front: "FR", view: "top", show: "gray", caption: "Ici : une mal tournée devant, l'autre derrière à droite." },
        when: "Une seule arête grise bien tournée : mets-la à gauche. Deux mal tournées côte à côte : mets-les devant et à droite. Deux mal tournées séparées par une bonne : une devant, l'autre derrière à droite. Au plus trois fois.",
      },
      {
        name: "Les arêtes à leur place : la chaise",
        alg: "R U2 R' U' R U' R'",
        picture: { top: "D", front: "FR", view: "top", show: "edges", caption: "Ici : bien placées à gauche et devant." },
        when: "Tourne le haut pour avoir le plus d'arêtes bien placées (deux voisines si possible). Deux voisines : mets-les à gauche et devant, la chaise fait tourner les trois autres (une ou deux fois). Une seule : mets-la à gauche. Deux séparées : l'une à droite, l'autre derrière à gauche. Aucune : d'où tu veux. Puis une chaise, et on recommence. Trois chaises au plus.",
        story: CHAISE_STORY,
      },
      {
        name: "Les coins à leur place : le fêtard",
        alg: "L' U2 R U2' L U2 R' U2'",
        picture: { top: "D", front: "FR", view: "top", show: "corners", caption: "Ici : bien placés les deux de droite." },
        when: "Le fêtard du 3x3, mais ses amis habitent plus loin : le haut tourne de deux crans au lieu d'un. Ne tourne plus le haut : les arêtes sont faites. Deux coins voisins bien placés : mets-les à droite (devant et derrière), les trois autres tournent (une ou deux fois). Un seul : mets-le devant à droite. Deux séparés : l'un devant à gauche, l'autre derrière à droite. Aucun : d'où tu veux. Puis un fêtard, et on recommence.",
        story: ["Ses amis de gauche montent", "Il va les voir (deux crans)", "Ses amis de droite montent", "Il va les voir", "Ceux de gauche en ont marre et rentrent", "Il va leur dire au revoir", "Ceux de droite rentrent aussi", "Il rentre chez lui"],
      },
      {
        name: "Les coins tournés : chaise à droite + chaise à gauche",
        alg: "R U2 R' U' R U' R' Uv' L' U2' L U L' U L Uv",
        picture: { top: "D", front: "FR", view: "top", show: "all", caption: "Ici : les deux coins de droite tournés." },
        when: "Seuls les deux coins de droite tournent sur eux-mêmes. Coin mal tourné devant à droite : la formule, une ou deux fois, jusqu'à ce que le gris soit en haut. Puis tourne le haut d'un cran vers la gauche (le coin de derrière à droite arrive devant à droite) et recommence. Le cinquième coin se règle tout seul ; à la fin, tourne le haut pour tout aligner.",
        story: [...CHAISE_STORY, "Tourne tout le Megaminx : la face de gauche passe devant", ...CHAISE_STORY.map((l) => `${l} (à gauche)`), "Remets le Megaminx comme au début"],
      },
    ],
    parts: [{ pieces: (f) => f.includes("D") }],
  },
];

/** La règle du haut, rappelée en tête de page. */
export const MEGA_RULE =
  "Au 3x3, monter-poser-redescendre et le Belge se font avec la face du haut. Au Megaminx, penche-le pour que la place à remplir soit devant toi, juste sous la face du haut : ensuite, c'est exactement le geste du 3x3. Chaque étape dit quelle face mettre en haut.";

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

/** Toutes les parties d'étapes avant l'étape `step` (partie `part`), dans l'ordre de la méthode. */
export function piecesBefore(step: number, part = 0): PieceTest[] {
  const out: PieceTest[] = [];
  MEGA_STEPS.forEach((s, i) => s.parts.forEach((p, j) => (i < step || (i === step && j < part)) && out.push(p.pieces)));
  return out;
}
