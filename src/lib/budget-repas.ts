// Budget kcal de la page Repas : combien viser pour le repas choisi, semaine affichée, kcal d'une étiquette.
import type { Repas } from './donnees.ts';
import { decalerJour, ecartJours } from './suivi.ts';

type MomentRepas = Exclude<Repas['moment'], 'boisson'>;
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

/**
 * kcal à viser pour ce repas : le reste du jour partagé entre ce repas et ceux qui suivent.
 * null si ce repas est déjà noté (ou une boisson) ; 'leger' s'il ne reste presque rien.
 */
export function viserKcal(duJour: Pick<Repas, 'moment'>[], moment: Repas['moment'], reste: number, objectif: number): number | 'leger' | null {
  const rang = JOURNEE.findIndex((j) => j.moment === moment);
  if (rang < 0 || duJour.some((r) => r.moment === moment)) return null;
  const aVenir = JOURNEE.slice(rang).filter((j) => !duJour.some((r) => r.moment === j.moment));
  const total = aVenir.reduce((s, j) => s + j.part, 0);
  const vise = Math.round(Math.min((reste * JOURNEE[rang].part) / total, objectif * PART_MAX) / 10) * 10;
  if (moment === 'collation') return vise >= 50 ? vise : null;
  return vise >= MINIMUM_REPAS ? vise : 'leger';
}

/** Dernier jour de la semaine affichée : on recule de 7 jours en 7 jours pour garder le jour choisi visible. */
export function finSemaineAffichee(jour: string, aujourdhuiISO: string): string {
  return decalerJour(aujourdhuiISO, -7 * Math.max(0, Math.floor(ecartJours(jour, aujourdhuiISO) / 7)));
}

/** kcal calculées depuis les macros (4 kcal/g pour protéines et glucides, 9 pour les lipides). */
export const kcalDesMacros = (p: number, g: number, l: number) => Math.round(4 * p + 4 * g + 9 * l);
