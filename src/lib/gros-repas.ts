// « Gros repas prévu » : on annonce une soirée ou un restaurant, l'objectif de ce jour monte,
// et quelques jours autour sont un peu allégés. Pas de React ici pour pouvoir tester avec `npm test`.
import { viserKcal, type ViseKcal } from './budget-repas.ts';
import type { MomentRepas, Repas } from './donnees.ts';
import { correctionGrosRepas, enPause, objectifKcal, plancherKcal, sansGrosRepas, type GrosRepas, type Profil } from './nutrition.ts';
import { decalerJour } from './suivi.ts';

export const TAILLES = [
  { valeur: '300', texte: 'Un peu plus', detail: 'dessert, apéro' },
  { valeur: '600', texte: 'Resto', detail: 'entrée, plat, dessert' },
  { valeur: '900', texte: 'Fête', detail: 'réveillon, mariage' },
] as const;

/** On prévoit au plus 6 jours à l'avance, et on allège au plus 6 jours. */
export const JOURS_MAX = 6;
/** Un jour allégé perd au plus 150 kcal, et au plus 10 % de l'objectif. */
const ALLEGEMENT_MAX_KCAL = 150;
const ALLEGEMENT_MAX_PART = 0.1;

const dizaine = (n: number) => Math.floor(n / 10) * 10;
const parDate = (a: GrosRepas, b: GrosRepas) => a.date.localeCompare(b.date);

/** Gros repas à venir, ou passés avec encore des jours allégés à venir (aujourd'hui compris). */
export function grosRepasEnCours(p: Pick<Profil, 'grosRepas'>, jour: string): GrosRepas[] {
  return (p.grosRepas ?? []).filter((g) => g.extraKcal > 0 && (g.date >= jour || g.joursLegers.some((d) => d >= jour))).sort(parDate);
}

/**
 * Calcule les jours allégés, à partir de demain : ceux d'avant le gros repas, puis ceux d'après.
 * Ce qui ne rentre pas dans les limites n'est pas rattrapé : manger trop peu ferait plus de mal que de bien.
 */
export function preparerGrosRepas(p: Profil, voulu: Pick<GrosRepas, 'date' | 'moment' | 'extraKcal'>, jour: string): GrosRepas {
  const autres = (p.grosRepas ?? []).filter((g) => g.date !== voulu.date);
  const libre = (d: string) => d !== voulu.date && !enPause(p, d) && correctionGrosRepas({ grosRepas: autres }, d) === 0;
  const joursLegers: string[] = [];
  for (let i = 1; i <= JOURS_MAX + 1; i++) {
    const d = decalerJour(jour, i);
    if (libre(d) && joursLegers.length < JOURS_MAX) joursLegers.push(d);
  }
  const base = objectifKcal({ ...sansGrosRepas(p), pause: undefined }, jour);
  const limite = dizaine(Math.min(ALLEGEMENT_MAX_KCAL, base * ALLEGEMENT_MAX_PART, base - plancherKcal(p)));
  if (limite <= 0 || !joursLegers.length) return { ...voulu, parJourKcal: 0, joursLegers: [] };
  return { ...voulu, parJourKcal: Math.min(limite, Math.ceil(voulu.extraKcal / joursLegers.length / 10) * 10), joursLegers };
}

/** kcal du gros repas compensées par les jours allégés. */
export const kcalCompensees = (g: GrosRepas) => Math.min(g.extraKcal, g.parJourKcal * g.joursLegers.length);

/** Annule un gros repas, ou l'allègement qui le suit. Les jours déjà passés gardent leur objectif. */
export function annulerGrosRepas(liste: GrosRepas[], date: string, jour: string): GrosRepas[] {
  return liste.flatMap((g) => {
    if (g.date !== date) return [g];
    const reste = { ...g, extraKcal: g.date < jour ? g.extraKcal : 0, joursLegers: g.joursLegers.filter((d) => d < jour) };
    return reste.extraKcal || reste.joursLegers.length ? [reste] : [];
  });
}

/** Ajoute un gros repas ; il remplace celui du même jour. */
export const ajouterGrosRepas = (liste: GrosRepas[], g: GrosRepas, jour: string): GrosRepas[] => [...annulerGrosRepas(liste, g.date, jour), g].sort(parDate);

/** « ce midi », « demain soir », « samedi soir », « hier soir ». */
export function quandGrosRepas(g: Pick<GrosRepas, 'date' | 'moment'>, jour: string): string {
  const midi = g.moment === 'dejeuner';
  if (g.date === jour) return midi ? 'ce midi' : 'ce soir';
  const nom = g.date === decalerJour(jour, 1) ? 'demain' : g.date === decalerJour(jour, -1) ? 'hier' : new Date(`${g.date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long' });
  return `${nom} ${midi ? 'midi' : 'soir'}`;
}

/** Ce que ça change aujourd'hui, en une phrase. `null` si rien n'est prévu. */
export function phraseGrosRepas(p: Profil, jour: string): string | null {
  const liste = grosRepasEnCours(p, jour);
  const g = liste.find((x) => x.date === jour) ?? liste.find((x) => x.joursLegers.includes(jour)) ?? liste[0];
  if (!g) return null;
  const quand = quandGrosRepas(g, jour);
  if (enPause(p, jour)) return `Gros repas ${quand}. Tu es en pause : ton objectif du jour ne change pas.`;
  if (g.date === jour) return `Gros repas ${quand} : ${g.extraKcal} kcal en plus aujourd’hui, c’est prévu.`;
  const moins = -correctionGrosRepas(p, jour);
  return `Gros repas ${quand} : ${moins > 0 ? `${moins} kcal de moins aujourd’hui.` : `${g.extraKcal} kcal en plus ce jour-là.`}`;
}

/** Comme `viserKcal`, mais les kcal en plus vont au gros repas, pas aux autres repas du jour. */
export function viserAvecGrosRepas(p: Pick<Profil, 'grosRepas'> | null, jour: string, duJour: Pick<Repas, 'moment'>[], moment: Repas['moment'], reste: number, objectif: number, habituels?: MomentRepas[]): ViseKcal {
  const g = p?.grosRepas?.find((x) => x.date === jour && x.extraKcal > 0);
  if (!g) return viserKcal(duJour, moment, reste, objectif, habituels);
  const aVenir = !duJour.some((r) => r.moment === g.moment);
  // Un dîner de fête reste prévu même pour quelqu'un qui ne dîne pas d'habitude.
  const repas = habituels && aVenir && !habituels.includes(g.moment) ? [...habituels, g.moment] : habituels;
  const vise = viserKcal(duJour, moment, aVenir ? reste - g.extraKcal : reste, objectif - g.extraKcal, repas);
  if (moment !== g.moment || !aVenir) return vise;
  return typeof vise === 'number' ? vise + g.extraKcal : reste >= 250 ? dizaine(reste) : vise;
}

const estDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const estKcal = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;

/** Relit les gros repas d'une sauvegarde, en ignorant ce qui est abîmé. */
export function lireGrosRepas(v: unknown): GrosRepas[] {
  return (Array.isArray(v) ? v : []).filter(
    (g): g is GrosRepas =>
      typeof g === 'object' && g !== null && estDate(g.date) && (g.moment === 'dejeuner' || g.moment === 'diner') && estKcal(g.extraKcal, 2000) &&
      estKcal(g.parJourKcal, ALLEGEMENT_MAX_KCAL) && Array.isArray(g.joursLegers) && g.joursLegers.every(estDate),
  );
}
