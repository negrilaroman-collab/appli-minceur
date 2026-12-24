// Objectifs du jour (repas notés, protéines, eau, bouger) et conseil adapté au moment de la journée.
// Pas de React ici pour pouvoir tester avec `npm test`.
import { ideesPour, momentDe } from './coach-hors-ligne.ts';
import { scoreJour } from './defi.ts';
import { datesSeances, type SeanceNotee } from './journal-sport.ts';

export interface JourMange {
  kcal: number;
  proteinesG: number;
  /** Moments différents notés (petit-déj, déjeuner, dîner, collation), sans les boissons. */
  moments: number;
}

/** Repas regroupés par jour, en une seule passe (l'historique peut être long). */
export function mangeParJour(repas: { date: string; moment?: string; kcal: number; proteinesG: number }[]): Map<string, JourMange> {
  const moments = new Map<string, Set<string>>();
  const jours = new Map<string, JourMange>();
  for (const r of repas) {
    const j = jours.get(r.date) ?? { kcal: 0, proteinesG: 0, moments: 0 };
    j.kcal += r.kcal;
    j.proteinesG += r.proteinesG;
    if (r.moment !== 'boisson') {
      const vus = moments.get(r.date) ?? new Set<string>();
      vus.add(r.moment ?? '');
      moments.set(r.date, vus);
      j.moments = vus.size;
    }
    jours.set(r.date, j);
  }
  return jours;
}

export type CleObjectif = 'repas' | 'proteines' | 'eau' | 'bouger';

export interface ObjectifJour {
  cle: CleObjectif;
  icone: string;
  titre: string;
  /** De 0 à 1. */
  avance: number;
  fait: boolean;
  detail: string;
}

/** Tant que la personne n'a pas choisi ses repas habituels : déjeuner et dîner. */
export const REPAS_PAR_DEFAUT = 2;
/** Une journée est réussie avec 3 objectifs sur 4 : un jour de repos ne la fait pas perdre. */
export const POUR_REUSSIR = 3;

export interface Cibles {
  /** Nombre de repas habituels de la personne : l'appli n'en impose pas. Le moment choisi ne compte pas. */
  repas: number;
  proteinesG: number;
  eauMl: number;
  pas: number;
}

export interface SuiviJours {
  mange: Map<string, JourMange>;
  eauMl: Record<string, number>;
  pas: Record<string, number>;
  /** Jours avec une séance ou une activité. */
  sport: Set<string>;
}

export function suiviJours(d: {
  repas: Parameters<typeof mangeParJour>[0];
  eauMl: Record<string, number>;
  pas: Record<string, number>;
  journalSport?: SeanceNotee[];
  seancesFaites: string[];
}, jour: string): SuiviJours {
  return { mange: mangeParJour(d.repas), eauMl: d.eauMl, pas: d.pas, sport: new Set(datesSeances(d.journalSport ?? [], d.seancesFaites, jour)) };
}

const litres = (ml: number) => String(Math.round(ml / 10) / 100).replace('.', ',');

export function objectifsJour(s: SuiviJours, cibles: Cibles, date: string): ObjectifJour[] {
  const m = s.mange.get(date) ?? { kcal: 0, proteinesG: 0, moments: 0 };
  const eau = s.eauMl[date] ?? 0;
  const pas = s.pas[date] ?? 0;
  const sport = s.sport.has(date);
  const objectif = (cle: CleObjectif, icone: string, titre: string, ratio: number, detail: string): ObjectifJour => {
    const avance = Math.max(0, Math.min(1, ratio));
    return { cle, icone, titre, avance, fait: avance >= 1, detail };
  };
  return [
    objectif('repas', '🍽️', 'Repas', m.moments / cibles.repas, `${Math.min(m.moments, cibles.repas)}/${cibles.repas}`),
    // 90 % suffit : les grammes de protéines sont des estimations.
    objectif('proteines', '🥩', 'Protéines', cibles.proteinesG > 0 ? m.proteinesG / (cibles.proteinesG * 0.9) : 0, `${Math.round(m.proteinesG)} g`),
    objectif('eau', '💧', 'Eau', cibles.eauMl > 0 ? eau / cibles.eauMl : 0, `${litres(eau)} L`),
    objectif('bouger', '👟', 'Bouger', sport ? 1 : pas / cibles.pas, sport ? 'sport' : pas ? `${Math.floor(pas / 100) / 10}k`.replace('.', ',') : 'à faire'),
  ];
}

/** Mots de la fête : `niveau` = objectifs remplis aujourd'hui, `nouveaux` = ceux qui viennent de l'être. */
export function texteFete(niveau: number, nouveaux: Pick<ObjectifJour, 'icone' | 'titre'>[]): { emoji: string; titre: string; detail: string } {
  if (niveau >= 4) return { emoji: '🏆', titre: 'Journée parfaite !', detail: 'Les 4 objectifs sont remplis. Chapeau !' };
  if (niveau === POUR_REUSSIR) return { emoji: '⭐', titre: 'Journée réussie !', detail: '3 objectifs sur 4. Encore un pour la journée parfaite.' };
  const noms = nouveaux.map((o) => o.titre).join(' et ');
  return {
    emoji: nouveaux.map((o) => o.icone).join(' ') || '🎯',
    titre: nouveaux.length > 1 ? `${noms} : c’est fait !` : `Objectif ${noms} rempli !`,
    detail: niveau === 1 ? 'Premier objectif de la journée, continue !' : '2 sur 4. Encore un et ta journée est réussie.',
  };
}

export const nbFaits = (o: ObjectifJour[]) => o.filter((x) => x.fait).length;

/** Score kcal d'un jour (même calcul que le défi), null si aucun repas noté. */
export function scoreDuJour(s: SuiviJours, objectifKcal: number, date: string): number | null {
  const m = s.mange.get(date);
  return m && m.moments > 0 ? scoreJour(m.kcal, objectifKcal) : null;
}

const CONSEILS = [
  'Une source de protéines à chaque repas : elles calent et protègent tes muscles.',
  'La moitié de l’assiette en légumes : beaucoup de volume pour peu de kcal.',
  'Une cuillère d’huile, c’est 90 kcal. Mesure-la au lieu de verser à l’œil.',
  'Bois un grand verre d’eau avant chaque repas : la soif se confond souvent avec la faim.',
  'Vise 8 000 pas par jour : c’est le moyen le plus simple de brûler plus.',
  'Les boissons sucrées et l’alcool font vite grimper les kcal sans caler.',
  'Dors 7 à 8 h : le manque de sommeil augmente la faim le lendemain.',
];

/** Conseil de l'accueil : ce qui manque vraiment maintenant, sinon un conseil général qui change chaque jour. */
export function conseilDuMoment(c: {
  heure: number;
  jourDuMois: number;
  repasNotes: number;
  restantKcal: number;
  restantProteinesG: number;
  eauMl: number;
  objectifEauMl: number;
  regime?: string;
}): string {
  if (c.heure >= 14 && c.repasNotes === 0) return 'Rien de noté aujourd’hui. Prends ton prochain repas en photo, ça relance la journée.';
  if (c.heure >= 17 && c.heure < 23 && c.repasNotes > 0 && c.restantProteinesG >= 20 && c.restantKcal >= 200) {
    const idee = ideesPour(c.restantKcal, momentDe(18), c.regime).find((i) => i.kcal <= c.restantKcal);
    if (idee) return `Il te manque ${Math.round(c.restantProteinesG)} g de protéines. Idée pour ce soir : ${idee.nom} (${idee.kcal} kcal, ${idee.proteinesG} g).`;
  }
  if (c.heure >= 15 && c.heure < 22 && c.eauMl < c.objectifEauMl / 2) {
    const verres = Math.ceil((c.objectifEauMl / 2 - c.eauMl) / 250);
    return `Tu as peu bu aujourd’hui : ${verres > 1 ? `${verres} verres` : 'un verre'} d’eau et tu passes la moitié de ton objectif.`;
  }
  return CONSEILS[c.jourDuMois % CONSEILS.length];
}
