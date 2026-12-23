// Moments de la journée où l'on range un repas (journal, coach).
import type { Repas } from './donnees.ts';

export const MOMENTS: { valeur: Repas['moment']; texte: string }[] = [
  { valeur: 'petit-dej', texte: 'Petit-déj' },
  { valeur: 'dejeuner', texte: 'Déjeuner' },
  { valeur: 'diner', texte: 'Dîner' },
  { valeur: 'collation', texte: 'Collation' },
  { valeur: 'boisson', texte: 'Boisson' },
];

export function momentParDefaut(heure: number = new Date().getHours()): Repas['moment'] {
  if (heure < 11) return 'petit-dej';
  if (heure < 15) return 'dejeuner';
  if (heure < 18) return 'collation';
  return 'diner';
}

/** « au déjeuner », « en collation »… */
export function libelleMoment(moment: Repas['moment']): string {
  if (moment === 'collation') return 'en collation';
  if (moment === 'boisson') return 'en boisson';
  return `au ${MOMENTS.find((m) => m.valeur === moment)?.texte.toLowerCase()}`;
}
