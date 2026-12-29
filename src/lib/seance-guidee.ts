// Séance guidée pas à pas : suite des séries, charge conseillée pour la prochaine fois, tour de taille.
// Pas de React ici pour pouvoir tester avec `npm test`.
import { CATALOGUE } from './catalogue.ts';
import { chargeSuivante, type Exercice, type Lieu } from './training.ts';

export interface EtapeSeance {
  exo: number; // indice de l'exercice dans la séance
  serie: number; // 1, 2, 3…
  totalSeries: number;
  derniere: boolean; // dernière série de toute la séance
  derniereDeLExo: boolean;
}

/** Toutes les séries de la séance, dans l'ordre : exercice 1 série 1, série 2…, puis exercice 2… */
export function etapesSeance(exos: Exercice[]): EtapeSeance[] {
  const etapes: EtapeSeance[] = [];
  exos.forEach((e, exo) => {
    for (let serie = 1; serie <= e.series; serie++) {
      etapes.push({ exo, serie, totalSeries: e.series, derniere: false, derniereDeLExo: serie === e.series });
    }
  });
  if (etapes.length) etapes[etapes.length - 1].derniere = true;
  return etapes;
}

/** Vrai si on peut noter une charge (kg) pour cet exercice. */
export function avecCharge(nom: string, lieu: Lieu): boolean {
  if (lieu === 'maison') return false;
  // Le russian twist se fait avec un poids ; les relevés de genoux sont au poids du corps, même en salle.
  if (nom === 'Russian twist') return true;
  return nom !== 'Relevés de genoux' && CATALOGUE[nom]?.materiel !== 'rien';
}

/** Haut de la fourchette de répétitions (« 8-12 » → 12). null pour un exercice tenu en secondes. */
export function hautFourchette(reps: string): number | null {
  if (/\bs\b/.test(reps.split(',')[0])) return null;
  const nombres = reps.match(/\d+/g);
  return nombres ? Number(nombres[Math.min(1, nombres.length - 1)]) : null;
}

export type Ressenti = 'facile' | 'bien' | 'dur';

/**
 * Charge à mettre la prochaine fois, d'après la charge du jour et le ressenti
 * (facile = toutes les reps hautes sans forcer, dur = à fond ou reps ratées).
 */
export function prochaineCharge(chargeKg: number, ressenti: Ressenti, reps: string, series: number): number {
  const haut = hautFourchette(reps) ?? 12;
  if (ressenti === 'facile') return chargeSuivante(chargeKg, Array(series).fill(haut), haut, 7);
  if (ressenti === 'dur') return chargeSuivante(chargeKg, Array(series).fill(haut - 2), haut, 10);
  return chargeKg;
}

/** « 12,5 » pour 12.5, « 12 » pour 12. */
export const kgTexte = (kg: number) => String(Math.round(kg * 100) / 100).replace('.', ',');

// --- Tour de taille

export interface TourTaille {
  date: string; // YYYY-MM-DD
  cm: number;
}

/** Ajoute (ou remplace) la mesure du jour, liste triée par date. */
export function ajouterMesure(liste: TourTaille[], m: TourTaille): TourTaille[] {
  return [...liste.filter((x) => x.date !== m.date), m].sort((a, b) => a.date.localeCompare(b.date));
}

/** Dernière mesure et écart depuis la première (négatif = tour de taille qui baisse). */
export function bilanTourTaille(liste: TourTaille[]): { dernier: TourTaille; ecartCm: number; depuis: string } | null {
  if (!liste.length) return null;
  const dernier = liste[liste.length - 1];
  return { dernier, ecartCm: Math.round((dernier.cm - liste[0].cm) * 10) / 10, depuis: liste[0].date };
}

/** Vrai si la valeur ressemble à un tour de taille en cm. */
export const tourTailleValide = (cm: number) => Number.isFinite(cm) && cm >= 40 && cm <= 250;
