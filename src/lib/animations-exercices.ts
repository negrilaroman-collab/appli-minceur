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

/** `brasAuSol` : les mains restent posées (pompes…), le coude part vers l'arrière. */
export type Animation = { etapes: Etape[]; dureeTotale: number; brasAuSol?: boolean };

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
export function melangePoses(a: Pose, b: Pose, t: number, brasAuSol = false): Pose {
  const r = {} as Pose;
  for (const cle of Object.keys(a) as (keyof Pose)[]) {
    if (cle === 'hanche') continue;
    (r[cle] as number) = melangeAngle(a[cle] as number, b[cle] as number, t);
  }
  r.hanche = melangePoint(a.hanche, b.hanche, t);
  const sa = squelette(a);
  const sb = squelette(b);
  [r.cuisseA, r.tibiaA] = jambe(r.hanche, melangePoint(sa.chevilleA, sb.chevilleA, t));
  [r.cuisseB, r.tibiaB] = jambe(r.hanche, melangePoint(sa.chevilleB, sb.chevilleB, t));
  if (brasAuSol) {
    const epaule = epauleDe(r.hanche, r.tronc);
    [r.brasA, r.avantBrasA] = bras(epaule, melangePoint(sa.mainA, sb.mainA, t), -1);
    [r.brasB, r.avantBrasB] = bras(epaule, melangePoint(sa.mainB, sb.mainB, t), -1);
  }
  return r;
}

const douceur = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;

function creer(etapes: Etape[], brasAuSol = false): Animation {
  return { etapes, brasAuSol, dureeTotale: etapes.reduce((s, e) => s + e.duree + (e.pause ?? 0), 0) };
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
    if (t < e.duree) return { pose: melangePoses(e.pose, suivante.pose, douceur(t / e.duree), anim.brasAuSol), texte: e.texte };
    t -= e.duree;
  }
  return { pose: anim.etapes[0].pose, texte: anim.etapes[0].texte };
}

// ---------------------------------------------------------------- les exercices

/** Debout, pieds à plat sous la hanche, à la position x. */
function debout(x: number, brasA = 6, brasB = -6): Pose {
  const hanche = { x, y: CHEVILLE - L.cuisse - L.tibia + 0.02 };
  const [cA, tA] = jambe(hanche, { x: x + 1, y: CHEVILLE });
  const [cB, tB] = jambe(hanche, { x: x - 2, y: CHEVILLE });
  return {
    hanche, tronc: 180, tete: 180,
    cuisseA: cA, tibiaA: tA, piedA: 90, cuisseB: cB, tibiaB: tB, piedB: 90,
    brasA, avantBrasA: brasA + 4, brasB, avantBrasB: brasB + 4,
  };
}

function squat(): Animation {
  const haut = { ...debout(105), brasA: 80, avantBrasA: 88, brasB: 76, avantBrasB: 84 };
  const hanche = { x: 84, y: CHEVILLE - 38 };
  const [cA, tA] = jambe(hanche, { x: 106, y: CHEVILLE });
  const [cB, tB] = jambe(hanche, { x: 103, y: CHEVILLE });
  const bas: Pose = {
    hanche, tronc: 142, tete: 150,
    cuisseA: cA, tibiaA: tA, piedA: 90, cuisseB: cB, tibiaB: tB, piedB: 90,
    brasA: 96, avantBrasA: 96, brasB: 92, avantBrasB: 92,
  };
  return creer([
    { pose: haut, texte: 'Descends comme pour t’asseoir', duree: 1400, pause: 300 },
    { pose: bas, texte: 'Pousse dans les talons, remonte', duree: 1100, pause: 250 },
  ]);
}

function pompes(): Animation {
  const orteil = { x: 22, y: SOL };
  let main = { x: 0, y: SOL - 1 };
  // Corps gainé : jambes et tronc dans le même axe, on pivote autour des orteils.
  const pose = (inclinaison: number): Pose => {
    const axe = 90 + inclinaison; // direction pieds → tête
    const piedAngle = axe - 100; // de la cheville vers l'orteil : presque perpendiculaire au tibia
    const cheville = plus(orteil, dir(piedAngle + 180, L.pied));
    const hanche = plus(cheville, dir(axe, L.tibia + L.cuisse));
    const epaule = epauleDe(hanche, axe);
    const [bA, aA] = bras(epaule, main, -1);
    const [bB, aB] = bras(epaule, { x: main.x - 3, y: main.y }, -1);
    const versCheville = axe - 180;
    return {
      hanche, tronc: axe, tete: axe - 4,
      cuisseA: versCheville, tibiaA: versCheville, piedA: piedAngle, cuisseB: versCheville, tibiaB: versCheville, piedB: piedAngle,
      brasA: bA, avantBrasA: aA, brasB: bB, avantBrasB: aB,
    };
  };
  // Mains sous les épaules (position du milieu du mouvement).
  const milieu = squelette(pose(12));
  main = { x: milieu.epaule.x + 4, y: SOL - 1 };
  return creer([
    { pose: pose(18.5), texte: 'Corps bien droit, descends la poitrine', duree: 1300, pause: 250 },
    { pose: pose(5), texte: 'Pousse le sol, remonte', duree: 1000, pause: 200 },
  ], true);
}

function fentes(): Animation {
  const fente = (x: number, avantA: boolean): Pose => {
    const hanche = { x, y: CHEVILLE - 34 };
    const devant = { x: x + 33, y: CHEVILLE };
    const derriere = { x: x - 30, y: SOL - 6 };
    const [cD, tD] = jambe(hanche, devant);
    const [cR, tR] = jambe(hanche, derriere);
    const a = avantA ? { c: cD, t: tD, p: 90 } : { c: cR, t: tR, p: 62 };
    const b = avantA ? { c: cR, t: tR, p: 62 } : { c: cD, t: tD, p: 90 };
    return {
      hanche, tronc: 180, tete: 180,
      cuisseA: a.c, tibiaA: a.t, piedA: a.p, cuisseB: b.c, tibiaB: b.t, piedB: b.p,
      brasA: avantA ? -14 : 14, avantBrasA: avantA ? -6 : 22, brasB: avantA ? 14 : -14, avantBrasB: avantA ? 22 : -6,
    };
  };
  return creer([
    { pose: debout(100), texte: 'Grand pas en avant', duree: 1000, pause: 200 },
    { pose: fente(102, true), texte: 'Descends, genoux à angle droit', duree: 1000, pause: 300 },
    { pose: debout(100), texte: 'Change de jambe', duree: 1000, pause: 200 },
    { pose: fente(102, false), texte: 'Descends, buste droit', duree: 1000, pause: 300 },
  ]);
}

function mountainClimbers(): Animation {
  const hanche = { x: 100, y: 110.6 };
  const tronc = 102;
  const epaule = epauleDe(hanche, tronc);
  const main = { x: epaule.x + 2, y: SOL - 1 };
  const [bA, aA] = bras(epaule, main, -1);
  const [bB, aB] = bras(epaule, { x: main.x - 3, y: main.y }, -1);
  const tendue = { x: hanche.x - 60, y: SOL - 9 };
  const ramenee = { x: hanche.x + 8, y: SOL - 8 };
  const [cT, tT] = jambe(hanche, tendue);
  const [cR, tR] = jambe(hanche, ramenee);
  const [cM, tM] = jambe(hanche, { x: hanche.x - 28, y: SOL - 8 });
  // Pose de passage : les deux pieds se croisent au milieu, sans traverser le sol.
  const croisement: Pose = {
    hanche, tronc, tete: tronc + 4,
    cuisseA: cM, tibiaA: tM, piedA: 50, cuisseB: cM, tibiaB: tM, piedB: 50,
    brasA: bA, avantBrasA: aA, brasB: bB, avantBrasB: aB,
  };
  const pose = (genouA: boolean): Pose => ({
    hanche, tronc, tete: tronc + 4,
    cuisseA: genouA ? cR : cT, tibiaA: genouA ? tR : tT, piedA: genouA ? 80 : 30,
    cuisseB: genouA ? cT : cR, tibiaB: genouA ? tT : tR, piedB: genouA ? 30 : 80,
    brasA: bA, avantBrasA: aA, brasB: bB, avantBrasB: aB,
  });
  return creer([
    { pose: pose(true), texte: 'Genou vers la poitrine', duree: 210, pause: 90 },
    { pose: croisement, texte: 'Change vite, hanches basses', duree: 210 },
    { pose: pose(false), texte: 'Change vite, hanches basses', duree: 210, pause: 90 },
    { pose: croisement, texte: 'Genou vers la poitrine', duree: 210 },
  ], true);
}

const ANIMATIONS: Record<string, () => Animation> = {
  'Squat au poids du corps': squat,
  'Pompes (genoux si besoin)': pompes,
  Pompes: pompes,
  'Fentes alternées': fentes,
  'Mountain climbers': mountainClimbers,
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
