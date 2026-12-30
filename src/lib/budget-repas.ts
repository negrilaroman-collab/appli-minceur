// Budget kcal de la page Repas : combien viser pour le repas choisi, semaine affichée, kcal d'une étiquette.
import type { MomentRepas, Repas } from './donnees.ts';
import { decalerJour, ecartJours } from './suivi.ts';

const JOURNEE: { moment: MomentRepas; part: number }[] = [
  { moment: 'petit-dej', part: 25 },
  { moment: 'dejeuner', part: 35 },
  { moment: 'collation', part: 10 },
  { moment: 'diner', part: 30 },
];
/** En dessous, on ne donne pas de chiffre : on rappelle de ne pas sauter le repas. */
const MINIMUM_REPAS = 250;
/** Un seul repas ne dépasse pas cette part de l'objectif, même si les autres n'ont pas été notés. */
const PART_MAX = 0.45;

/** Nombre conseillé, `'leger'` s'il ne reste presque rien, `null` si rien à conseiller. */
export type ViseKcal = number | 'leger' | null;

/**
 * kcal à viser pour ce repas : le reste du jour partagé entre ce repas et les repas habituels qui suivent.
 * null si ce repas est déjà noté (ou une boisson) ; 'leger' s'il ne reste presque rien.
 */
export function viserKcal(duJour: Pick<Repas, 'moment'>[], moment: Repas['moment'], reste: number, objectif: number, habituels: MomentRepas[] = JOURNEE.map((j) => j.moment)): ViseKcal {
  const rang = JOURNEE.findIndex((j) => j.moment === moment);
  if (rang < 0 || duJour.some((r) => r.moment === moment)) return null;
  const aVenir = JOURNEE.slice(rang).filter((j) => (j.moment === moment || habituels.includes(j.moment)) && !duJour.some((r) => r.moment === j.moment));
  const total = aVenir.reduce((s, j) => s + j.part, 0);
  // Deux repas par jour : chacun peut dépasser 45 %. Sa part normale parmi les repas habituels est toujours permise.
  const jour = JOURNEE.filter((j) => j.moment === moment || habituels.includes(j.moment)).reduce((s, j) => s + j.part, 0);
  const partMax = Math.max(PART_MAX, JOURNEE[rang].part / jour);
  const vise = Math.round(Math.min((reste * JOURNEE[rang].part) / total, objectif * partMax) / 10) * 10;
  if (moment === 'collation') return vise >= 50 ? vise : null;
  return vise >= MINIMUM_REPAS ? vise : 'leger';
}

/** Dernier jour de la semaine affichée : on recule de 7 jours en 7 jours pour garder le jour choisi visible. */
export function finSemaineAffichee(jour: string, aujourdhuiISO: string): string {
  return decalerJour(aujourdhuiISO, -7 * Math.max(0, Math.floor(ecartJours(jour, aujourdhuiISO) / 7)));
}

/** kcal calculées depuis les macros (4 kcal/g pour protéines et glucides, 9 pour les lipides). */
export const kcalDesMacros = (p: number, g: number, l: number) => Math.round(4 * p + 4 * g + 9 * l);
