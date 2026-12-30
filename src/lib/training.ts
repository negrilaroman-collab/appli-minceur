// Génération du programme de sport sur 12 semaines (3 blocs + 2 semaines d'allègement).
import { alternatives, CATALOGUE, faisable } from './catalogue.ts';
import { aEviter, type Gene } from './genes.ts';

export type Niveau = 'debutant' | 'intermediaire' | 'avance';
export type Lieu = 'maison' | 'halteres' | 'salle';

export type ReglageRepos = 'court' | 'normal' | 'long';

export interface Exercice {
  nom: string;
  series: number;
  reps: string;
  reposS: number;
  /** Exercice prévu au départ, si l'utilisateur l'a remplacé par celui-ci. */
  original?: string;
  /** Remplacé par l'appli à cause d'une gêne. */
  adapte?: boolean;
}

/** Déroulé d'une séance de cardio, pour pouvoir la guider au minuteur. */
export type PlanCardio = { type: 'continu'; minutes: number } | { type: 'intervalles'; tours: number; rapideS: number; lentS: number };

export interface Seance {
  titre: string;
  exercices: Exercice[];
  cardio?: string;
  planCardio?: PlanCardio;
}

export interface Semaine {
  numero: number;
  bloc: 'Fondations' | 'Allègement' | 'Développement' | 'Intensification';
  seances: Seance[];
}

const EXOS: Record<Lieu, { bas: string[]; haut: string[]; tronc: string[] }> = {
  maison: {
    bas: ['Squat au poids du corps', 'Fentes alternées', 'Pont fessier'],
    haut: ['Pompes (genoux si besoin)', 'Rowing avec une serviette ou sous une table', 'Superman au sol'],
    tronc: ['Gainage planche', 'Mountain climbers'],
  },
  halteres: {
    bas: ['Goblet squat', 'Fentes avec haltères', 'Soulevé de terre roumain haltères'],
    haut: ['Pompes', 'Rowing haltère un bras', 'Développé épaules haltères'],
    tronc: ['Gainage planche', 'Russian twist'],
  },
  salle: {
    bas: ['Squat barre ou presse', 'Soulevé de terre roumain', 'Leg curl'],
    haut: ['Développé couché', 'Tirage vertical', 'Rowing assis'],
    tronc: ['Gainage planche', 'Relevés de genoux'],
  },
};

function blocDeSemaine(n: number): Semaine['bloc'] {
  if (n <= 4) return 'Fondations';
  if (n === 5 || n === 9) return 'Allègement';
  if (n <= 8) return 'Développement';
  return 'Intensification';
}

function parametres(bloc: Semaine['bloc'], n: number, niveau: Niveau, lieu: Lieu) {
  // Intermédiaire : +1 série après les 4 premières semaines ; avancé : +1 série partout et repos plus courts.
  const bonus = niveau === 'avance' ? 1 : niveau === 'intermediaire' && bloc !== 'Fondations' && bloc !== 'Allègement' ? 1 : 0;
  const moinsRepos = niveau === 'avance' ? 15 : 0;
  // Au poids du corps, on progresse en ajoutant des répétitions (moins de reps rendrait l'effort plus facile).
  const poidsDuCorps = lieu === 'maison';
  switch (bloc) {
    case 'Fondations':
      // +1 série en semaine 3-4 (progression de volume ≤ 10 %/sem en moyenne).
      return { series: 2 + (n >= 3 ? 1 : 0) + bonus, reps: '10-15', secondes: '20-30 s', reposS: 60 - moinsRepos };
    case 'Allègement':
      return { series: 2, reps: '10-12', secondes: '20-30 s', reposS: 60 };
    case 'Développement':
      return { series: 3 + (n === 8 ? 1 : 0) + bonus, reps: poidsDuCorps ? '12-20' : '8-12', secondes: '30-45 s', reposS: 75 - moinsRepos };
    case 'Intensification':
      return {
        series: 3 + (n >= 11 ? 1 : 0) + bonus,
        reps: poidsDuCorps ? '15-25, descente lente (3 s)' : '6-10',
        secondes: '40-60 s',
        reposS: 90 - moinsRepos,
      };
  }
}

export function genererProgramme(opts: {
  niveau: Niveau;
  lieu: Lieu;
  joursParSemaine: number; // 2 à 6
  /** Exercices changés par l'utilisateur : nom prévu → nom choisi. */
  remplacements?: Record<string, string>;
  /** Zones qui font mal : exercices remplacés, ou retirés s'il n'y a rien de plus doux. */
  genes?: Gene[];
}): Semaine[] {
  const jours = Math.min(6, Math.max(2, opts.joursParSemaine));
  const muscu = Math.min(jours, 4);
  const e = EXOS[opts.lieu];
  const semaines: Semaine[] = [];

  for (let n = 1; n <= 12; n++) {
    const bloc = blocDeSemaine(n);
    const p = parametres(bloc, n, opts.niveau, opts.lieu);
    // Un remplacement par un exercice sans matériel garde des répétitions de poids du corps.
    const pPoidsDuCorps = parametres(bloc, n, opts.niveau, 'maison');
    const ex = (noms: string[]): Exercice[] => {
      const seance = selonChoix(noms);
      return seance.flatMap((x, i) => {
        if (!aEviter(x.nom, opts.genes)) return [x];
        const pris = seance.map((y) => y.nom);
        const plusDoux = alternatives(x.nom, opts.lieu, pris).find((nom) => !aEviter(nom, opts.genes));
        if (!plusDoux) return [];
        // Réserve ce choix, pour ne pas le proposer deux fois dans la même séance.
        const reps = CATALOGUE[plusDoux].enSecondes ? p.secondes : CATALOGUE[plusDoux].materiel === 'rien' ? pPoidsDuCorps.reps : p.reps;
        seance[i] = { ...x, nom: plusDoux, reps, original: x.original ?? x.nom, adapte: true };
        return [seance[i]];
      });
    };
    const selonChoix = (noms: string[]): Exercice[] => {
      const voulus = noms.map((prevu) => {
        const choix = opts.remplacements?.[prevu];
        return choix && faisable(choix, opts.lieu) ? choix : prevu;
      });
      // Jamais deux fois le même exercice dans une séance : en cas de doublon, on revient à celui prévu.
      for (let k = 0; k < noms.length; k++) {
        voulus.forEach((v, i) => {
          if (v !== noms[i] && voulus.indexOf(v) !== voulus.lastIndexOf(v)) voulus[i] = noms[i];
        });
      }
      return noms.map((prevu, i) => {
        const nom = voulus[i];
        const remplace = nom !== prevu;
        const reps = remplace && CATALOGUE[nom].materiel === 'rien' ? pPoidsDuCorps.reps : p.reps;
        return {
          nom,
          series: p.series,
          reps: CATALOGUE[nom]?.enSecondes ? p.secondes : reps,
          reposS: p.reposS,
          ...(remplace ? { original: prevu } : {}),
        };
      });
    };
    const seances: Seance[] = [];

    const splitHautBas = bloc !== 'Fondations' && bloc !== 'Allègement' && muscu >= 3;
    // Semaine allégée : on garde au moins une marche, sans dépasser le nombre de jours choisi.
    const nbMuscu = bloc === 'Allègement' ? Math.min(2, muscu, jours - 1) : bloc === 'Fondations' ? Math.min(3, muscu) : muscu;
    const corpsEntier = (): Seance => ({ titre: 'Corps entier', exercices: ex([e.bas[0], e.haut[0], e.bas[1], e.haut[1], e.tronc[0]]) });
    const haut = (): Seance => ({ titre: 'Haut du corps', exercices: ex([...e.haut, e.tronc[0]]) });
    const bas = (): Seance => ({ titre: 'Bas du corps', exercices: ex([...e.bas, e.tronc[1]]) });

    for (let i = 0; i < nbMuscu; i++) {
      if (!splitHautBas) seances.push(corpsEntier());
      // 3 jours : bas / haut / corps entier, pour équilibrer jambes et haut du corps.
      else if (nbMuscu === 3) seances.push([bas, haut, corpsEntier][i]());
      else seances.push(i % 2 === 0 ? haut() : bas());
    }

    const cardioRestant = jours - nbMuscu;
    for (let i = 0; i < cardioRestant; i++) {
      const intervalles = (bloc === 'Développement' && i === 1) || (bloc === 'Intensification' && i >= 1);
      const minutes = bloc === 'Allègement' ? 30 : bloc === 'Fondations' ? 25 : bloc === 'Développement' ? 30 : 35;
      seances.push({
        planCardio: intervalles ? { type: 'intervalles', tours: 8, rapideS: 30, lentS: 90 } : { type: 'continu', minutes },
        titre: intervalles ? 'Cardio intervalles' : 'Cardio zone 2',
        exercices: [],
        cardio: bloc === 'Allègement'
          ? '30 min de marche'
          : intervalles
            ? '8 × (30 s rapide / 90 s lent), 5 min échauffement'
            : `${minutes} min à allure où tu peux parler`,
      });
    }

    semaines.push({ numero: n, bloc, seances });
  }
  return semaines;
}

/**
 * Semaine en cours, au rythme de l'utilisateur : on passe à la suivante quand toutes les séances sont cochées,
 * pas quand le calendrier avance. `minimum` = semaine choisie avec « Passer à la semaine… ».
 * Une séance cochée dans une semaine plus loin y place aussi l'utilisateur.
 */
export function semaineRythme(programme: Semaine[], estFaite: (semaine: number, seance: number) => boolean, minimum = 1): number {
  let n = Math.min(programme.length, Math.max(1, minimum));
  for (const s of programme) if (s.seances.some((_, i) => estFaite(s.numero, i))) n = Math.max(n, s.numero);
  while (n < programme.length && programme[n - 1].seances.every((_, i) => estFaite(n, i))) n++;
  return n;
}

/** Version courte pour les jours pressés : 4 exercices, 2 séries, repos de 45 s au plus. */
export function versionExpress(s: Seance): Seance {
  return { ...s, exercices: s.exercices.slice(0, 4).map((e) => ({ ...e, series: Math.min(2, e.series), reposS: Math.min(45, e.reposS) })) };
}

const FACTEUR_REPOS: Record<ReglageRepos, number> = { court: 0.7, normal: 1, long: 1.5 };

/** Applique le réglage de repos, arrondi à 5 s, 20 s au moins. */
export function avecRepos(s: Seance, reglage: ReglageRepos = 'normal'): Seance {
  if (reglage === 'normal') return s;
  return { ...s, exercices: s.exercices.map((e) => ({ ...e, reposS: Math.max(20, Math.round((e.reposS * FACTEUR_REPOS[reglage]) / 5) * 5) })) };
}

/** Durée estimée en minutes (environ 40 s par série, plus le repos et l'installation). */
export function dureeEstimee(s: Seance): number {
  if (s.planCardio) {
    const p = s.planCardio;
    return p.type === 'continu' ? p.minutes : Math.round((p.tours * (p.rapideS + p.lentS)) / 60) + 8;
  }
  const secondes = s.exercices.reduce((t, e) => t + e.series * (40 + e.reposS) + 30, 0);
  return Math.max(5, Math.round(secondes / 60 / 5) * 5);
}

/** Double progression : augmente la charge si toutes les séries atteignent le haut de la fourchette avec RPE ≤ 8. */
export function chargeSuivante(chargeKg: number, repsFaites: number[], fourchetteHaute: number, rpe: number): number {
  const reussi = repsFaites.length > 0 && repsFaites.every((r) => r >= fourchetteHaute) && rpe <= 8;
  // Au moins 0,5 kg de moins : l'arrondi laissait 2, 4 ou 5 kg inchangés.
  if (rpe >= 10) return Math.max(0.5, Math.min(chargeKg - 0.5, Math.round(chargeKg * 0.95 * 2) / 2));
  if (!reussi) return chargeKg;
  const hausse = Math.max(chargeKg * 0.025, 1);
  return Math.round((chargeKg + hausse) * 2) / 2;
}
