// Moments de la journée où l'on range un repas (journal, coach).
import type { MomentRepas, Repas } from './donnees.ts';

export type { MomentRepas } from './donnees.ts';

export const MOMENTS: { valeur: Repas['moment']; texte: string }[] = [
  { valeur: 'petit-dej', texte: 'Petit-déj' },
  { valeur: 'dejeuner', texte: 'Déjeuner' },
  { valeur: 'diner', texte: 'Dîner' },
  { valeur: 'collation', texte: 'Collation' },
  { valeur: 'boisson', texte: 'Boisson' },
];

/** Les repas dans l'ordre de la journée. */
const JOURNEE: MomentRepas[] = ['petit-dej', 'dejeuner', 'collation', 'diner'];

/**
 * Repas pris d'habitude, dans l'ordre de la journée, jamais vide. Lu par l'accueil, Repas et les menus.
 * Rien choisi dans le Profil : déjeuner et dîner, pour ne pas imposer de petit-déj ni de collation.
 */
export function repasHabituels(profil: { repasHabituels?: MomentRepas[] } | null | undefined): MomentRepas[] {
  const choisis = JOURNEE.filter((m) => Array.isArray(profil?.repasHabituels) && profil.repasHabituels.includes(m));
  return choisis.length ? choisis : ['dejeuner', 'diner'];
}

/** Moment proposé selon l'heure. Avec des repas habituels choisis, on prend le prochain de la liste. */
export function momentParDefaut(heure: number = new Date().getHours(), habituels?: MomentRepas[]): Repas['moment'] {
  const rang = heure < 11 ? 0 : heure < 15 ? 1 : heure < 18 ? 2 : 3;
  if (!habituels?.length) return JOURNEE[rang];
  return JOURNEE.slice(rang).find((m) => habituels.includes(m)) ?? JOURNEE[rang];
}

/** « au déjeuner », « en collation »… */
export function libelleMoment(moment: Repas['moment']): string {
  if (moment === 'collation') return 'en collation';
  if (moment === 'boisson') return 'en boisson';
  return `au ${MOMENTS.find((m) => m.valeur === moment)?.texte.toLowerCase()}`;
}
