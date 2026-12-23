// Petites animations maison des exercices : un bonhomme vu de profil, en boucle.
// Tout est calculé ici (pas de vidéo, pas d'internet) : chaque animation est une suite
// de poses clés, et on passe en douceur d'une pose à la suivante.
//
// Repère : vue de côté, le bonhomme regarde vers la droite. Zone de dessin 220 × 160,
// le sol est à y = 150. Un angle de 0° pointe vers le bas, 90° vers l'avant (droite),
// 180° vers le haut, -90° vers l'arrière (gauche).

export const LARGEUR = 220;
export const HAUTEUR = 160;
export const SOL = 150;
const CHEVILLE = SOL - 4; // hauteur des chevilles quand le pied est à plat

const L = { tronc: 40, cou: 9, tete: 8, cuisse: 34, tibia: 34, pied: 11, bras: 24, avantBras: 23 };

export type Point = { x: number; y: number };

/** Une pose : position de la hanche + angles de chaque segment (en degrés, absolus). */
export type Pose = {
  hanche: Point;
  tronc: number;
  tete: number;
  cuisseA: number; tibiaA: number; piedA: number;
  cuisseB: number; tibiaB: number; piedB: number;
  brasA: number; avantBrasA: number;
  brasB: number; avantBrasB: number;
};

export type Etape = { pose: Pose; texte: string; /** durée du passage vers la pose suivante (ms) */ duree: number; /** pause sur la pose (ms) */ pause?: number };

/** Matériel et décor (gris), dessinés en plus du bonhomme. */
export type Decor =
  | { type: 'ligne'; de: Point; a: Point; epaisseur?: number }
  | { type: 'rect'; x: number; y: number; l: number; h: number };
export type Articulation = 'mainA' | 'mainB' | 'chevilleA' | 'chevilleB' | 'epaule';
/** Objet qui suit une articulation : haltère, disque de barre, boudin de machine. */
export type Objet = { sur: Articulation; forme: 'haltere' | 'disque' | 'rouleau' };
/** Câble de machine : de la poulie (fixe) jusqu'à la main. */
export type Cable = { de: Point; vers: Articulation };

export type Options = {
  /** Les mains suivent une ligne droite entre deux poses ; le coude part de ce côté (+1 / -1). */
  coudes?: 1 | -1;
  /** Côté des genoux (+1 par défaut). */
  genoux?: 1 | -1;
  /** Jambes interpolées par angles (et non pieds en ligne droite), ex. leg curl. */
  jambesParAngles?: boolean;
  decor?: Decor[];
  objets?: Objet[];
  cables?: Cable[];
};

export type Animation = Options & { etapes: Etape[]; dureeTotale: number };

/** Squelette calculé : positions des articulations (A = côté proche, B = côté loin). */
export type Squelette = {
  tete: Point; cou: Point; epaule: Point; hanche: Point;
  genouA: Point; chevilleA: Point; orteilA: Point;
  genouB: Point; chevilleB: Point; orteilB: Point;
  coudeA: Point; mainA: Point; coudeB: Point; mainB: Point;
};

const rad = (deg: number) => (deg * Math.PI) / 180;
const dir = (deg: number, longueur: number): Point => ({ x: Math.sin(rad(deg)) * longueur, y: Math.cos(rad(deg)) * longueur });
const plus = (a: Point, b: Point): Point => ({ x: a.x + b.x, y: a.y + b.y });
const angleVers = (de: Point, a: Point) => (Math.atan2(a.x - de.x, a.y - de.y) * 180) / Math.PI;

export function squelette(p: Pose): Squelette {
  const hanche = p.hanche;
  const epaule = plus(hanche, dir(p.tronc, L.tronc));
  const cou = plus(epaule, dir(p.tete, L.cou * 0.4));
  const tete = plus(epaule, dir(p.tete, L.cou + L.tete));
  const genouA = plus(hanche, dir(p.cuisseA, L.cuisse));
  const chevilleA = plus(genouA, dir(p.tibiaA, L.tibia));
  const genouB = plus(hanche, dir(p.cuisseB, L.cuisse));
  const chevilleB = plus(genouB, dir(p.tibiaB, L.tibia));
  const coudeA = plus(epaule, dir(p.brasA, L.bras));
  const coudeB = plus(epaule, dir(p.brasB, L.bras));
  return {
    tete, cou, epaule, hanche,
    genouA, chevilleA, orteilA: plus(chevilleA, dir(p.piedA, L.pied)),
    genouB, chevilleB, orteilB: plus(chevilleB, dir(p.piedB, L.pied)),
    coudeA, mainA: plus(coudeA, dir(p.avantBrasA, L.avantBras)),
    coudeB, mainB: plus(coudeB, dir(p.avantBrasB, L.avantBras)),
  };
}

/**
 * Angles des deux os d'un membre pour que son bout touche `cible` (cinématique inverse).
 * `cote` = +1 : l'articulation du milieu part vers l'avant (genou), -1 : vers l'arrière.
 */
export function membreVers(origine: Point, cible: Point, l1: number, l2: number, cote: 1 | -1): [number, number] {
  const dx = cible.x - origine.x;
  const dy = cible.y - origine.y;
  const d = Math.min(l1 + l2 - 0.01, Math.max(Math.abs(l1 - l2) + 0.01, Math.hypot(dx, dy)));
  const base = angleVers(origine, cible);
  const alpha = (Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)) * 180) / Math.PI;
  const a1 = base + cote * alpha;
  const milieu = plus(origine, dir(a1, l1));
  return [a1, angleVers(milieu, cible)];
}

const jambe = (hanche: Point, cheville: Point, cote: 1 | -1 = 1) => membreVers(hanche, cheville, L.cuisse, L.tibia, cote);
const bras = (epaule: Point, main: Point, cote: 1 | -1) => membreVers(epaule, main, L.bras, L.avantBras, cote);
const epauleDe = (hanche: Point, tronc: number) => plus(hanche, dir(tronc, L.tronc));

// Interpolation d'angles par le chemin le plus court.
function melangeAngle(a: number, b: number, t: number) {
  const diff = ((((b - a) % 360) + 540) % 360) - 180;
  return a + diff * t;
}

const melangePoint = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/**
 * Pose intermédiaire. Les pieds (et les mains si `brasAuSol`) suivent une ligne droite
 * entre les deux poses, puis on recalcule genoux et coudes : ainsi un pied posé reste posé.
 */
export function melangePoses(a: Pose, b: Pose, t: number, opts: Options = {}): Pose {
  const r = {} as Pose;
  for (const cle of Object.keys(a) as (keyof Pose)[]) {
    if (cle === 'hanche') continue;
    (r[cle] as number) = melangeAngle(a[cle] as number, b[cle] as number, t);
  }
  r.hanche = melangePoint(a.hanche, b.hanche, t);
  const sa = squelette(a);
  const sb = squelette(b);
  const g = opts.genoux ?? 1;
  if (!opts.jambesParAngles) [r.cuisseA, r.tibiaA] = jambe(r.hanche, melangePoint(sa.chevilleA, sb.chevilleA, t), g);
  if (!opts.jambesParAngles) [r.cuisseB, r.tibiaB] = jambe(r.hanche, melangePoint(sa.chevilleB, sb.chevilleB, t), g);
  if (opts.coudes) {
    const epaule = epauleDe(r.hanche, r.tronc);
    [r.brasA, r.avantBrasA] = bras(epaule, melangePoint(sa.mainA, sb.mainA, t), opts.coudes);
    [r.brasB, r.avantBrasB] = bras(epaule, melangePoint(sa.mainB, sb.mainB, t), opts.coudes);
  }
  return r;
}

const douceur = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;

function creer(etapes: Etape[], opts: Options = {}): Animation {
  return { ...opts, etapes, dureeTotale: etapes.reduce((s, e) => s + e.duree + (e.pause ?? 0), 0) };
}

/** Pose et texte à afficher au temps `ms` (l'animation boucle). */
export function poseAuTemps(anim: Animation, ms: number): { pose: Pose; texte: string } {
  let t = ((ms % anim.dureeTotale) + anim.dureeTotale) % anim.dureeTotale;
  for (let i = 0; i < anim.etapes.length; i++) {
    const e = anim.etapes[i];
    const suivante = anim.etapes[(i + 1) % anim.etapes.length];
    const pause = e.pause ?? 0;
    if (t < pause) return { pose: e.pose, texte: e.texte };
    t -= pause;
    if (t < e.duree) return { pose: melangePoses(e.pose, suivante.pose, douceur(t / e.duree), anim), texte: e.texte };
    t -= e.duree;
  }
  return { pose: anim.etapes[0].pose, texte: anim.etapes[0].texte };
}

// ---------------------------------------------------------------- les exercices

type Spec = {
  hanche: Point;
  tronc: number;
  tete?: number;
  /** Chevilles visées (les genoux se placent tout seuls). */
  chevilleA: Point;
  chevilleB?: Point;
  piedA?: number;
  piedB?: number;
  genoux?: 1 | -1;
  /** Mains visées (les coudes se placent tout seuls, du côté `coudes`)… */
  mainA?: Point;
  mainB?: Point;
  coudes?: 1 | -1;
  /** … ou angles des bras donnés directement [bras, avant-bras]. */
  brasA?: [number, number];
  brasB?: [number, number];
};

/** Fabrique une pose à partir de la hanche, du buste et des points visés par les pieds et les mains. */
function P(s: Spec): Pose {
  const g = s.genoux ?? 1;
  const cB = s.chevilleB ?? { x: s.chevilleA.x - 2, y: s.chevilleA.y };
  const [cuisseA, tibiaA] = jambe(s.hanche, s.chevilleA, g);
  const [cuisseB, tibiaB] = jambe(s.hanche, cB, g);
  const epaule = epauleDe(s.hanche, s.tronc);
  let brasA = s.brasA ?? [6, 10];
  let brasB = s.brasB ?? (s.brasA ? [s.brasA[0] - 6, s.brasA[1] - 6] : [-6, -2]);
  if (s.mainA) {
    brasA = bras(epaule, s.mainA, s.coudes ?? -1);
    brasB = bras(epaule, s.mainB ?? { x: s.mainA.x - 3, y: s.mainA.y }, s.coudes ?? -1);
  }
  return {
    hanche: s.hanche, tronc: s.tronc, tete: s.tete ?? s.tronc,
    cuisseA, tibiaA, piedA: s.piedA ?? 90, cuisseB, tibiaB, piedB: s.piedB ?? s.piedA ?? 90,
    brasA: brasA[0], avantBrasA: brasA[1], brasB: brasB[0], avantBrasB: brasB[1],
  };
}

const sol = (x: number): Point => ({ x, y: CHEVILLE });
const HAUT_DEBOUT = CHEVILLE - L.cuisse - L.tibia + 0.02;

/** Debout, pieds à plat sous la hanche, à la position x. */
function debout(x: number, brasA = 6, brasB = -6): Pose {
  return P({ hanche: { x, y: HAUT_DEBOUT }, tronc: 180, chevilleA: sol(x + 1), chevilleB: sol(x - 2), brasA: [brasA, brasA + 4], brasB: [brasB, brasB + 4] });
}

// Décor commun (gris).
const banc = (x: number, l: number, y: number): Decor[] => [
  { type: 'rect', x, y, l, h: 5 },
  { type: 'ligne', de: { x: x + 8, y: y + 5 }, a: { x: x + 8, y: SOL } },
  { type: 'ligne', de: { x: x + l - 8, y: y + 5 }, a: { x: x + l - 8, y: SOL } },
];
const deuxHalteres: Objet[] = [{ sur: 'mainB', forme: 'haltere' }, { sur: 'mainA', forme: 'haltere' }];
const barre: Objet[] = [{ sur: 'mainA', forme: 'disque' }];

// --- Squats

function squat(): Animation {
  const haut = P({ hanche: { x: 105, y: HAUT_DEBOUT }, tronc: 180, chevilleA: sol(106), chevilleB: sol(103), brasA: [80, 88], brasB: [76, 84] });
  const bas = P({ hanche: { x: 84, y: CHEVILLE - 38 }, tronc: 142, tete: 150, chevilleA: sol(106), chevilleB: sol(103), brasA: [96, 96], brasB: [92, 92] });
  return creer([
    { pose: haut, texte: 'Descends comme pour t’asseoir', duree: 1400, pause: 300 },
    { pose: bas, texte: 'Pousse dans les talons, remonte', duree: 1100, pause: 250 },
  ]);
}

function gobletSquat(): Animation {
  const pose = (hanche: Point, tronc: number) => {
    const e = epauleDe(hanche, tronc);
    return P({ hanche, tronc, chevilleA: sol(106), chevilleB: sol(103), mainA: plus(e, plus(dir(tronc - 90, 14), dir(tronc + 180, 12))), coudes: -1 });
  };
  return creer([
    { pose: pose({ x: 105, y: HAUT_DEBOUT }, 180), texte: 'Haltère contre la poitrine, descends', duree: 1400, pause: 300 },
    { pose: pose({ x: 86, y: CHEVILLE - 38 }, 152), texte: 'Buste droit, remonte', duree: 1100, pause: 250 },
  ], { coudes: -1, objets: [{ sur: 'mainA', forme: 'haltere' }] });
}

function squatBarre(): Animation {
  const pose = (hanche: Point, tronc: number) => {
    const e = epauleDe(hanche, tronc);
    return P({ hanche, tronc, tete: tronc + 8, chevilleA: sol(106), chevilleB: sol(103), mainA: plus(e, plus(dir(tronc + 90, 8), dir(tronc + 180, 5))), coudes: 1 });
  };
  return creer([
    { pose: pose({ x: 105, y: HAUT_DEBOUT }, 180), texte: 'Barre sur le haut du dos, descends', duree: 1500, pause: 300 },
    { pose: pose({ x: 82, y: CHEVILLE - 36 }, 145), texte: 'Cuisses parallèles, remonte', duree: 1200, pause: 250 },
  ], { coudes: 1, objets: barre });
}

// --- Pompes et gainage

/** Corps gainé en appui sur les orteils : renvoie hanche et axe pour une inclinaison donnée. */
function corpsGaine(orteil: Point, inclinaison: number) {
  const axe = 90 + inclinaison; // direction pieds → tête
  const pied = axe - 100; // de la cheville vers l'orteil
  const cheville = plus(orteil, dir(pied + 180, L.pied));
  const hanche = plus(cheville, dir(axe, L.tibia + L.cuisse));
  return { axe, pied, cheville, hanche, epaule: epauleDe(hanche, axe) };
}

function pompes(): Animation {
  const orteil = { x: 22, y: SOL };
  const milieu = corpsGaine(orteil, 12);
  const main = { x: milieu.epaule.x + 4, y: SOL - 1 };
  const pose = (inclinaison: number) => {
    const c = corpsGaine(orteil, inclinaison);
    return P({ hanche: c.hanche, tronc: c.axe, tete: c.axe - 4, chevilleA: c.cheville, chevilleB: c.cheville, piedA: c.pied, mainA: main, coudes: -1 });
  };
  return creer([
    { pose: pose(18.5), texte: 'Corps bien droit, descends la poitrine', duree: 1300, pause: 250 },
    { pose: pose(5), texte: 'Pousse le sol, remonte', duree: 1000, pause: 200 },
  ], { coudes: -1 });
}

function gainage(): Animation {
  const orteil = { x: 26, y: SOL };
  // On cherche l'inclinaison qui met les coudes au sol, juste sous les épaules.
  let inc = 4;
  while (corpsGaine(orteil, inc).epaule.y > CHEVILLE - L.bras && inc < 40) inc += 0.1;
  const pose = (i: number) => {
    const c = corpsGaine(orteil, i);
    return P({ hanche: c.hanche, tronc: c.axe, tete: c.axe - 6, chevilleA: c.cheville, chevilleB: c.cheville, piedA: c.pied, brasA: [0, 90], brasB: [0, 86] });
  };
  return creer([
    { pose: pose(inc), texte: 'Corps aligné, ventre et fesses serrés', duree: 1600, pause: 600 },
    { pose: pose(inc + 0.8), texte: 'Respire normalement, tiens', duree: 1600, pause: 600 },
  ]);
}

function mountainClimbers(): Animation {
  const hanche = { x: 100, y: 110.6 };
  const tronc = 102;
  const epaule = epauleDe(hanche, tronc);
  const main = { x: epaule.x + 2, y: SOL - 1 };
  const pose = (a: Point, b: Point, pA: number, pB: number) => P({ hanche, tronc, tete: tronc + 4, chevilleA: a, chevilleB: b, piedA: pA, piedB: pB, mainA: main });
  const tendue = { x: hanche.x - 60, y: SOL - 9 };
  const ramenee = { x: hanche.x + 8, y: SOL - 8 };
  const croise = { x: hanche.x - 28, y: SOL - 8 };
  return creer([
    { pose: pose(ramenee, tendue, 80, 30), texte: 'Genou vers la poitrine', duree: 210, pause: 90 },
    { pose: pose(croise, croise, 50, 50), texte: 'Change vite, hanches basses', duree: 210 },
    { pose: pose(tendue, ramenee, 30, 80), texte: 'Change vite, hanches basses', duree: 210, pause: 90 },
    { pose: pose(croise, croise, 50, 50), texte: 'Genou vers la poitrine', duree: 210 },
  ], { coudes: -1 });
}

// --- Fentes

function fentes(halteres: boolean): Animation {
  const bras = (avant: boolean): [number, number] => (halteres ? [2, 0] : avant ? [-14, -6] : [14, 22]);
  const fente = (avantA: boolean): Pose => {
    const x = 102;
    const devant = sol(x + 33);
    const derriere = { x: x - 30, y: SOL - 6 };
    return P({
      hanche: { x, y: CHEVILLE - 34 }, tronc: 180,
      chevilleA: avantA ? devant : derriere, chevilleB: avantA ? derriere : devant,
      piedA: avantA ? 90 : 62, piedB: avantA ? 62 : 90,
      brasA: bras(avantA), brasB: bras(!avantA),
    });
  };
  const droit = halteres ? P({ hanche: { x: 100, y: HAUT_DEBOUT }, tronc: 180, chevilleA: sol(101), chevilleB: sol(98), brasA: [2, 0], brasB: [-2, -2] }) : debout(100);
  return creer([
    { pose: droit, texte: 'Grand pas en avant', duree: 1000, pause: 200 },
    { pose: fente(true), texte: 'Descends, genoux à angle droit', duree: 1000, pause: 300 },
    { pose: droit, texte: halteres ? 'Pousse sur le talon avant' : 'Change de jambe', duree: 1000, pause: 200 },
    { pose: fente(false), texte: 'Descends, buste droit', duree: 1000, pause: 300 },
  ], halteres ? { objets: deuxHalteres } : {});
}

// --- Soulevé de terre roumain

function souleveRoumain(avecBarre: boolean): Animation {
  const pose = (hanche: Point, tronc: number) => P({ hanche, tronc, tete: tronc + 10, chevilleA: sol(111), chevilleB: sol(108), brasA: [2, 0], brasB: [-1, -2] });
  return creer([
    { pose: pose({ x: 108, y: HAUT_DEBOUT }, 180), texte: 'Pousse les fesses en arrière, dos plat', duree: 1600, pause: 300 },
    { pose: pose({ x: 90, y: 84 }, 106), texte: 'Remonte en serrant les fesses', duree: 1300, pause: 300 },
  ], { objets: avecBarre ? barre : deuxHalteres });
}

// --- Allongé au sol

function pontFessier(): Animation {
  const epaule = { x: 48, y: 143 };
  const pose = (angle: number) => {
    const hanche = plus(epaule, dir(angle, L.tronc));
    return P({ hanche, tronc: angle - 180, tete: -92, chevilleA: sol(126), chevilleB: sol(124), brasA: [92, 90], brasB: [94, 92] });
  };
  return creer([
    { pose: pose(92), texte: 'Pousse dans les talons, monte les fesses', duree: 1100, pause: 200 },
    { pose: pose(126), texte: 'Serre les fesses 1 s, redescends', duree: 1300, pause: 800 },
  ]);
}

function superman(): Animation {
  const hanche = { x: 96, y: 142 };
  const pose = (lever: number) =>
    P({
      hanche, tronc: 88 + lever, tete: 90 + lever * 1.3,
      chevilleA: plus(hanche, dir(-91 - lever, L.cuisse + L.tibia - 0.5)), chevilleB: plus(hanche, dir(-91 - lever * 0.9, L.cuisse + L.tibia - 0.5)),
      piedA: -20, brasA: [88 + lever * 1.6, 88 + lever * 1.6], brasB: [86 + lever * 1.5, 86 + lever * 1.5],
    });
  return creer([
    { pose: pose(0), texte: 'Lève bras et jambes ensemble', duree: 900, pause: 300 },
    { pose: pose(13), texte: 'Tiens 2 s, regarde le sol', duree: 900, pause: 1500 },
  ]);
}

function russianTwist(): Animation {
  // Vu de face (de profil, la rotation ne se voit pas) : assis au sol, genoux pliés écartés,
  // les deux mains jointes tiennent un poids qui va toucher le sol à droite puis à gauche.
  const hanche = { x: 110, y: SOL - 8 };
  // Chaque genou pointe vers le haut, de son côté (droite pour A, gauche pour B).
  const [cuisseA, tibiaA] = jambe(hanche, sol(134), 1);
  const [cuisseB, tibiaB] = jambe(hanche, sol(86), -1);
  const pose = (incl: number, main: Point, tete: number): Pose => ({
    ...P({ hanche, tronc: 180 + incl, tete, chevilleA: sol(134), chevilleB: sol(86), piedA: 90, piedB: -90, mainA: main, mainB: main, coudes: incl >= 0 ? 1 : -1 }),
    cuisseA, tibiaA, cuisseB, tibiaB,
  });
  const e = epauleDe(hanche, 180);
  const centre = { x: e.x, y: e.y + 26 };
  const droite = { x: hanche.x + 34, y: SOL - 6 };
  const gauche = { x: hanche.x - 34, y: SOL - 6 };
  return creer([
    { pose: pose(0, centre, 180), texte: 'Assis, buste un peu en arrière', duree: 600, pause: 200 },
    { pose: pose(-14, droite, 160), texte: 'Tourne-toi, le poids touche le sol', duree: 600, pause: 200 },
    { pose: pose(0, centre, 180), texte: 'Reviens au centre…', duree: 600, pause: 200 },
    { pose: pose(14, gauche, 200), texte: '…puis de l’autre côté', duree: 600, pause: 200 },
  ], { coudes: 1, jambesParAngles: true, objets: [{ sur: 'mainA', forme: 'haltere' }] });
}

// --- Tirages et développés

function rowingTable(): Animation {
  const talon = { x: 26, y: CHEVILLE };
  const plateau = 74;
  // Corps gainé qui pivote autour des talons, mains accrochées au bord de la table.
  const corps = (inclinaison: number) => {
    const axe = 90 + inclinaison;
    const hanche = plus(talon, dir(axe, L.tibia + L.cuisse));
    return { axe, hanche, epaule: epauleDe(hanche, axe) };
  };
  const bas = corps(12);
  const main = { x: bas.epaule.x + 2, y: plateau + 4 };
  const pose = (i: number) => {
    const c = corps(i);
    return P({ hanche: c.hanche, tronc: c.axe, tete: c.axe, chevilleA: talon, chevilleB: talon, piedA: 175, mainA: main, coudes: -1 });
  };
  return creer([
    { pose: pose(12), texte: 'Corps gainé, tire la poitrine vers la table', duree: 1000, pause: 250 },
    { pose: pose(22), texte: 'Serre les omoplates, redescends', duree: 1300, pause: 300 },
  ], {
    coudes: -1,
    decor: [
      { type: 'rect', x: main.x - 30, y: plateau - 5, l: 100, h: 5 },
      { type: 'ligne', de: { x: main.x + 62, y: plateau }, a: { x: main.x + 62, y: SOL } },
    ],
  });
}

function rowingHaltere(): Animation {
  const hanche = { x: 100, y: 85 };
  const tronc = 104.5;
  const e = epauleDe(hanche, tronc);
  const dessus = e.y + L.bras + L.avantBras; // le dessus du banc, sous la main d'appui
  const pose = (brasA: [number, number]) =>
    P({ hanche, tronc, tete: 100, chevilleA: sol(84), chevilleB: { x: hanche.x - 33, y: dessus - 4 }, piedB: -100, brasA, brasB: [0, 0] });
  return creer([
    { pose: pose([0, 0]), texte: 'Dos plat, tire l’haltère vers la hanche', duree: 900, pause: 250 },
    { pose: pose([-105, -2]), texte: 'Serre l’omoplate, redescends lentement', duree: 1300, pause: 300 },
  ], { genoux: 1, objets: [{ sur: 'mainA', forme: 'haltere' }], decor: banc(52, 100, dessus) });
}

function developpeEpaules(): Animation {
  // Assis sur un banc (debout, les haltères sortiraient du cadre).
  const genouY = CHEVILLE - L.tibia;
  const hanche = { x: 90, y: genouY };
  const e = epauleDe(hanche, 180);
  const pose = (haut: boolean) => {
    const main = haut ? { x: e.x + 3, y: e.y - L.bras - L.avantBras + 0.5 } : { x: e.x + 15, y: e.y - 9 };
    return P({ hanche, tronc: 180, chevilleA: sol(hanche.x + 36), chevilleB: sol(hanche.x + 33), mainA: main, coudes: -1 });
  };
  return creer([
    { pose: pose(false), texte: 'Haltères à hauteur d’oreilles, pousse', duree: 1000, pause: 250 },
    { pose: pose(true), texte: 'Sans cambrer, redescends contrôlé', duree: 1400, pause: 250 },
  ], { coudes: -1, objets: deuxHalteres, decor: banc(64, 50, genouY + 4) });
}

function developpeCouche(): Animation {
  const dessus = 112;
  const hanche = { x: 86, y: dessus - 5 };
  const tronc = 90;
  const e = epauleDe(hanche, tronc);
  const pose = (haut: boolean) =>
    P({
      hanche, tronc, tete: 94, chevilleA: sol(62), chevilleB: sol(60), genoux: 1,
      mainA: haut ? { x: e.x - 2, y: e.y - L.bras - L.avantBras + 0.5 } : { x: e.x - 4, y: e.y - 9 }, coudes: -1,
    });
  return creer([
    { pose: pose(true), texte: 'Omoplates serrées, descends la barre', duree: 1400, pause: 250 },
    { pose: pose(false), texte: 'Pousse vers le haut', duree: 1000, pause: 200 },
  ], { coudes: -1, objets: barre, decor: banc(48, 112, dessus) });
}

function tirageVertical(): Animation {
  const genouY = CHEVILLE - L.tibia;
  const hanche = { x: 92, y: genouY };
  const tronc = -172;
  const e = epauleDe(hanche, tronc);
  const poulie = { x: e.x + 8, y: 6 };
  const pose = (haut: boolean) =>
    P({ hanche, tronc, tete: 176, chevilleA: sol(126), chevilleB: sol(123), mainA: haut ? { x: e.x + 8, y: e.y - L.bras - L.avantBras + 1 } : { x: e.x + 10, y: e.y + 5 }, coudes: -1 });
  return creer([
    { pose: pose(true), texte: 'Tire la barre vers le haut de la poitrine', duree: 1000, pause: 200 },
    { pose: pose(false), texte: 'Coudes vers le bas, remonte contrôlé', duree: 1400, pause: 250 },
  ], {
    coudes: -1,
    cables: [{ de: poulie, vers: 'mainA' }],
    objets: [{ sur: 'mainA', forme: 'rouleau' }],
    decor: [
      { type: 'rect', x: 74, y: genouY + 4, l: 40, h: 5 },
      { type: 'ligne', de: { x: 94, y: genouY + 9 }, a: { x: 94, y: SOL } },
      { type: 'rect', x: 116, y: genouY - 16, l: 18, h: 6 },
      { type: 'ligne', de: { x: 196, y: 4 }, a: { x: 196, y: SOL } },
      { type: 'ligne', de: { x: poulie.x, y: 4 }, a: { x: 196, y: 4 } },
    ],
  });
}

function rowingAssis(): Animation {
  const dessus = 128;
  const hanche = { x: 70, y: dessus - 4 };
  const plateforme = 158;
  const poulie = { x: 196, y: 112 };
  const pose = (tire: boolean) => {
    const tronc = tire ? 182 : 168;
    const e = epauleDe(hanche, tronc);
    const main = tire ? { x: e.x + 12, y: e.y + 26 } : { x: e.x + L.bras + L.avantBras - 2, y: e.y + 8 };
    return P({ hanche, tronc, chevilleA: { x: plateforme - 8, y: 126 }, chevilleB: { x: plateforme - 10, y: 126 }, piedA: 160, mainA: main, coudes: -1 });
  };
  return creer([
    { pose: pose(false), texte: 'Dos droit, tire vers le ventre', duree: 1000, pause: 200 },
    { pose: pose(true), texte: 'Serre les omoplates, relâche lentement', duree: 1400, pause: 250 },
  ], {
    coudes: -1,
    cables: [{ de: poulie, vers: 'mainA' }],
    objets: [{ sur: 'mainA', forme: 'rouleau' }],
    decor: [
      ...banc(40, 70, dessus),
      { type: 'ligne', de: { x: plateforme, y: 104 }, a: { x: plateforme, y: 142 }, epaisseur: 5 },
      { type: 'ligne', de: { x: poulie.x, y: 60 }, a: { x: poulie.x, y: SOL } },
    ],
  });
}

function legCurl(): Animation {
  const dessus = 112;
  const hanche = { x: 112, y: dessus - 5 };
  const genou = { x: hanche.x - L.cuisse, y: hanche.y };
  const pose = (angleTibia: number): Pose => ({
    ...P({ hanche, tronc: 90, tete: 92, chevilleA: plus(genou, { x: -L.tibia, y: 0 }), mainA: { x: hanche.x + 66, y: dessus + 12 }, coudes: -1 }),
    cuisseA: -90, cuisseB: -90, tibiaA: angleTibia, tibiaB: angleTibia, piedA: angleTibia + 90, piedB: angleTibia + 90,
  });
  return creer([
    { pose: pose(-90), texte: 'Ramène les talons vers les fesses', duree: 1000, pause: 200 },
    { pose: pose(165), texte: 'Redescends lentement (2-3 s)', duree: 2200, pause: 200 },
  ], { jambesParAngles: true, objets: [{ sur: 'chevilleA', forme: 'rouleau' }], decor: banc(40, 130, dessus) });
}

function relevesGenoux(): Animation {
  const barreY = 3;
  const main = { x: 108, y: barreY + 2 };
  const epaule = { x: main.x - 1, y: main.y + L.bras + L.avantBras - 0.5 };
  const hanche = { x: epaule.x, y: epaule.y + L.tronc };
  const pose = (monte: boolean): Pose => {
    // En bas, genoux un peu pliés pour ne pas toucher le sol.
    const [cuisse, tibia, pied] = monte ? [100, 8, 100] : [28, -38, -95];
    return {
      ...P({ hanche, tronc: 180, chevilleA: { x: hanche.x, y: hanche.y + 60 }, mainA: main, coudes: -1 }),
      cuisseA: cuisse, tibiaA: tibia, cuisseB: cuisse - 3, tibiaB: tibia - 3, piedA: pied, piedB: pied - 3,
    };
  };
  return creer([
    { pose: pose(false), texte: 'Monte les genoux vers la poitrine', duree: 1000, pause: 200 },
    { pose: pose(true), texte: 'Sans balancer, redescends lentement', duree: 1500, pause: 250 },
  ], { coudes: -1, jambesParAngles: true, decor: [{ type: 'ligne', de: { x: 50, y: barreY }, a: { x: 170, y: barreY }, epaisseur: 4 }] });
}

// --- Exercices ajoutés pour les remplacements, l'échauffement et les séances bonus

function mollets(): Animation {
  const pose = (haut: boolean) =>
    P(
      haut
        ? { hanche: { x: 103, y: HAUT_DEBOUT - 7 }, tronc: 180, chevilleA: { x: 103.5, y: CHEVILLE - 7 }, chevilleB: { x: 100.5, y: CHEVILLE - 7 }, piedA: 50.5, brasA: [4, 6] }
        : { hanche: { x: 100, y: HAUT_DEBOUT }, tronc: 180, chevilleA: sol(101), chevilleB: sol(98), brasA: [4, 6] },
    );
  return creer([
    { pose: pose(false), texte: 'Monte sur la pointe des pieds', duree: 800, pause: 200 },
    { pose: pose(true), texte: 'Tiens 1 s en haut, redescends lentement', duree: 1300, pause: 700 },
  ]);
}

function chaiseMur(): Animation {
  const pose = (b: number) => P({ hanche: { x: 90, y: CHEVILLE - L.tibia }, tronc: 180, chevilleA: sol(124), chevilleB: sol(121), brasA: [20 + b, 62 + b] });
  return creer([
    { pose: pose(0), texte: 'Dos plaqué au mur, cuisses à plat', duree: 1500, pause: 600 },
    { pose: pose(4), texte: 'Respire normalement, tiens', duree: 1500, pause: 600 },
  ], { decor: [{ type: 'rect', x: 78, y: 20, l: 6, h: SOL - 20 }] });
}

function dipsChaise(): Animation {
  const main = { x: 82, y: 104 };
  const pose = (bas: boolean) =>
    P({ hanche: bas ? { x: 94, y: 122 } : { x: 90, y: 98 }, tronc: 183, chevilleA: sol(138), chevilleB: sol(135), mainA: main, coudes: -1 });
  return creer([
    { pose: pose(false), texte: 'Plie les coudes vers l’arrière, descends', duree: 1200, pause: 200 },
    { pose: pose(true), texte: 'Pousse dans les mains, remonte', duree: 1000, pause: 200 },
  ], { coudes: -1, decor: banc(38, 48, 105) });
}

function crunch(): Animation {
  const hanche = { x: 100, y: 143 };
  const pose = (tronc: number) => {
    const e = epauleDe(hanche, tronc);
    return P({ hanche, tronc, tete: tronc - 8, chevilleA: sol(138), chevilleB: sol(135), mainA: plus(e, plus(dir(tronc + 180, 16), dir(tronc - 90, 9))), coudes: 1 });
  };
  return creer([
    { pose: pose(-92), texte: 'Souffle, décolle les épaules du sol', duree: 900, pause: 250 },
    { pose: pose(-122), texte: 'Sans tirer sur la nuque, redescends', duree: 1300, pause: 350 },
  ], { coudes: 1 });
}

/** Sur place, un genou monte puis l'autre : marche (genou bas, lent) ou montées de genoux (haut, vite). */
function genouxAlternes(haut: boolean): Animation {
  const hanche = { x: 100, y: HAUT_DEBOUT };
  const leve = haut ? { x: 130, y: 110 } : { x: 116, y: 130 };
  const ampleur = haut ? 38 : 24;
  const pose = (a: boolean) =>
    P({
      hanche, tronc: 180, chevilleA: a ? leve : sol(101), chevilleB: a ? sol(98) : leve, piedA: a ? 75 : 90, piedB: a ? 90 : 75,
      brasA: a ? [-ampleur, 45] : [ampleur, 125], brasB: a ? [ampleur, 125] : [-ampleur, 45],
    });
  const duree = haut ? 260 : 520;
  const pause = haut ? 60 : 80;
  return creer([
    { pose: pose(true), texte: haut ? 'Genou à hauteur de hanche' : 'Marche sur place', duree, pause },
    { pose: pose(false), texte: haut ? 'Buste droit, change vite' : 'Balance bien les bras', duree, pause },
  ]);
}

function burpee(): Animation {
  const orteil = { x: 22, y: SOL };
  const c = corpsGaine(orteil, 18.5);
  const main = { x: c.epaule.x + 2, y: SOL - 1 };
  const pied = main.x - 22;
  const debutant = P({ hanche: { x: pied, y: HAUT_DEBOUT }, tronc: 180, chevilleA: sol(pied + 1), chevilleB: sol(pied - 2), mainA: { x: pied + 4, y: HAUT_DEBOUT + 6 }, coudes: -1 });
  const accroupi = P({ hanche: { x: main.x - 36, y: 118 }, tronc: 110, tete: 118, chevilleA: sol(pied), chevilleB: sol(pied - 3), mainA: main, coudes: -1 });
  // Au milieu du recul, le bassin reste haut pour que les genoux passent au-dessus du sol.
  const recul = P({ hanche: { x: main.x - 40, y: 104 }, tronc: 94, tete: 100, chevilleA: { x: pied - 50, y: CHEVILLE - 6 }, piedA: 60, mainA: main, coudes: -1 });
  const planche = P({ hanche: c.hanche, tronc: c.axe, tete: c.axe - 4, chevilleA: c.cheville, chevilleB: c.cheville, piedA: c.pied, mainA: main, coudes: -1 });
  return creer([
    { pose: debutant, texte: 'Accroupis-toi, mains au sol', duree: 800, pause: 200 },
    { pose: accroupi, texte: 'Recule les pieds en planche', duree: 350, pause: 100 },
    { pose: recul, texte: 'Recule les pieds en planche', duree: 300 },
    { pose: planche, texte: 'Corps droit, ramène les pieds', duree: 300, pause: 250 },
    { pose: recul, texte: 'Corps droit, ramène les pieds', duree: 350 },
    { pose: accroupi, texte: 'Relève-toi, sans sauter', duree: 800, pause: 100 },
  ], { coudes: -1 });
}

function birdDog(): Animation {
  const hanche = { x: 88, y: 112 };
  const pose = (cote: 0 | 1 | -1): Pose => {
    const base = P({ hanche, tronc: 97, tete: 96, chevilleA: { x: 54, y: CHEVILLE }, mainA: { x: 129, y: SOL - 1 }, coudes: -1 });
    const appui = { cuisse: 0, tibia: -90, pied: -90 };
    const tendu = { cuisse: -94, tibia: -94, pied: -40 };
    const a = cote === 1 ? tendu : appui;
    const b = cote === -1 ? tendu : appui;
    return {
      ...base,
      cuisseA: a.cuisse, tibiaA: a.tibia, piedA: a.pied, cuisseB: b.cuisse, tibiaB: b.tibia, piedB: b.pied,
      ...(cote === 1 ? { brasB: 98, avantBrasB: 98 } : {}),
      ...(cote === -1 ? { brasA: 98, avantBrasA: 98 } : {}),
    };
  };
  return creer([
    { pose: pose(0), texte: 'À quatre pattes, dos plat', duree: 900, pause: 200 },
    { pose: pose(1), texte: 'Tends le bras et la jambe opposés', duree: 900, pause: 900 },
    { pose: pose(0), texte: 'Reviens, puis l’autre côté', duree: 900, pause: 200 },
    { pose: pose(-1), texte: 'Ventre serré, sans creuser le dos', duree: 900, pause: 900 },
  ], { jambesParAngles: true });
}

function curlBiceps(): Animation {
  const pose = (haut: boolean) =>
    P({ hanche: { x: 105, y: HAUT_DEBOUT }, tronc: 180, chevilleA: sol(106), chevilleB: sol(103), brasA: haut ? [6, 148] : [2, 8], brasB: haut ? [2, 144] : [-2, 4] });
  return creer([
    { pose: pose(false), texte: 'Coudes collés au corps, monte', duree: 1000, pause: 200 },
    { pose: pose(true), texte: 'Sans balancer, redescends lentement', duree: 1500, pause: 250 },
  ], { objets: deuxHalteres });
}

function cerclesBras(): Animation {
  // Genoux un peu souples, pour que les mains restent dans le cadre en haut.
  const pose = (angle: number) =>
    P({ hanche: { x: 105, y: 90 }, tronc: 180, chevilleA: sol(108), chevilleB: sol(105), brasA: [angle, angle], brasB: [angle + 14, angle + 14] });
  return creer([0, 90, 180, -90].map((a, i) => ({ pose: pose(a), texte: i < 2 ? 'Grands cercles, bras tendus' : 'Lentement, épaules basses', duree: 550 })));
}

// --- Étirements

function etirementIschios(): Animation {
  const pose = (hanche: Point, tronc: number, tete: number) => P({ hanche, tronc, tete, chevilleA: sol(107), chevilleB: sol(104), brasA: [2, 2], brasB: [-1, -1] });
  return creer([
    { pose: pose({ x: 105, y: HAUT_DEBOUT }, 180, 180), texte: 'Penche-toi doucement, genoux souples', duree: 2200, pause: 300 },
    { pose: pose({ x: 96, y: HAUT_DEBOUT + 1 }, 62, 48), texte: 'Relâche la tête, respire', duree: 2200, pause: 2600 },
  ]);
}

function etirementQuadriceps(): Animation {
  const hanche = { x: 100, y: HAUT_DEBOUT };
  const pose = (pli: number): Pose => {
    const tibia = -pli;
    const genou = plus(hanche, dir(0, L.cuisse));
    const main = plus(genou, dir(tibia, L.tibia));
    return { ...P({ hanche, tronc: 180, chevilleA: sol(100), chevilleB: sol(99), mainA: main, mainB: { x: 145, y: 44 }, coudes: -1 }), cuisseA: 0, tibiaA: tibia, piedA: tibia - 60 };
  };
  return creer([
    { pose: pose(152), texte: 'Attrape ta cheville, une main au mur', duree: 1500, pause: 800 },
    { pose: pose(164), texte: 'Talon vers la fesse, genoux serrés', duree: 1500, pause: 1800 },
  ], { jambesParAngles: true, decor: [{ type: 'rect', x: 148, y: 14, l: 6, h: SOL - 14 }] });
}

function etirementHanches(): Animation {
  const pose = (hanche: Point): Pose => {
    const genou = { x: hanche.x - Math.sqrt(L.cuisse ** 2 - (CHEVILLE - hanche.y) ** 2), y: CHEVILLE };
    return { ...P({ hanche, tronc: 180, chevilleA: sol(140), chevilleB: sol(60), brasA: [30, 60], brasB: [26, 56] }), cuisseB: angleVers(hanche, genou), tibiaB: -90, piedB: -90 };
  };
  return creer([
    { pose: pose({ x: 100, y: 113.5 }), texte: 'Un genou au sol, buste droit', duree: 1700, pause: 500 },
    { pose: pose({ x: 108, y: 119 }), texte: 'Avance le bassin, respire', duree: 1700, pause: 2000 },
  ], { jambesParAngles: true });
}

function postureEnfant(): Animation {
  const pose = (tronc: number, avance: number): Pose => ({
    ...P({ hanche: { x: 70, y: 128 }, tronc, tete: tronc - 4, chevilleA: { x: 66, y: 143 }, brasA: [82 + avance, 91], brasB: [80 + avance, 89] }),
    cuisseA: 63, tibiaA: -90, piedA: -90, cuisseB: 63, tibiaB: -90, piedB: -90,
  });
  return creer([
    { pose: pose(84, 0), texte: 'Fesses sur les talons, bras loin devant', duree: 2000, pause: 900 },
    { pose: pose(80, 3), texte: 'Relâche le dos, souffle longtemps', duree: 2000, pause: 1500 },
  ], { jambesParAngles: true });
}

function postureCobra(): Animation {
  const hanche = { x: 96, y: 142 };
  const cheville = plus(hanche, dir(-91, L.cuisse + L.tibia - 0.5));
  const pose = (tronc: number) => P({ hanche, tronc, tete: tronc + 12, chevilleA: cheville, chevilleB: cheville, piedA: -80, mainA: { x: 130, y: SOL - 1 }, coudes: -1 });
  return creer([
    { pose: pose(98), texte: 'Mains sous les épaules', duree: 1800, pause: 400 },
    { pose: pose(134), texte: 'Ouvre la poitrine, sans forcer', duree: 1800, pause: 2000 },
  ], { coudes: -1 });
}

const ANIMATIONS: Record<string, () => Animation> = {
  'Squat au poids du corps': squat,
  'Fentes alternées': () => fentes(false),
  'Pont fessier': pontFessier,
  'Pompes (genoux si besoin)': pompes,
  'Rowing avec une serviette ou sous une table': rowingTable,
  'Superman au sol': superman,
  'Gainage planche': gainage,
  'Mountain climbers': mountainClimbers,
  'Goblet squat': gobletSquat,
  'Fentes avec haltères': () => fentes(true),
  'Soulevé de terre roumain haltères': () => souleveRoumain(false),
  Pompes: pompes,
  'Rowing haltère un bras': rowingHaltere,
  'Développé épaules haltères': developpeEpaules,
  'Russian twist': russianTwist,
  'Squat barre ou presse': squatBarre,
  'Soulevé de terre roumain': () => souleveRoumain(true),
  'Leg curl': legCurl,
  'Développé couché': developpeCouche,
  'Tirage vertical': tirageVertical,
  'Rowing assis': rowingAssis,
  'Relevés de genoux': relevesGenoux,
  'Montées sur pointes': mollets,
  'Chaise contre le mur': chaiseMur,
  'Dips sur chaise': dipsChaise,
  Crunch: crunch,
  'Montées de genoux': () => genouxAlternes(true),
  'Marche sur place': () => genouxAlternes(false),
  'Burpees sans saut': burpee,
  'Bird dog': birdDog,
  'Curl biceps haltères': curlBiceps,
  'Cercles de bras': cerclesBras,
  'Étirement arrière des cuisses': etirementIschios,
  'Étirement avant des cuisses': etirementQuadriceps,
  'Étirement des hanches': etirementHanches,
  'Posture de l’enfant': postureEnfant,
  'Posture du cobra': postureCobra,
};

const cache = new Map<string, Animation>();

/** Animation maison de l'exercice, ou `null` s'il n'en a pas encore. */
export function animationExercice(nom: string): Animation | null {
  const fabrique = ANIMATIONS[nom];
  if (!fabrique) return null;
  if (!cache.has(nom)) cache.set(nom, fabrique());
  return cache.get(nom)!;
}

export const EXERCICES_ANIMES = Object.keys(ANIMATIONS);
