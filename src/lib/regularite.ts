// Régularité : série de jours notés avec joker, record, calendrier du mois et trophées.
// Pas de React ici pour pouvoir tester avec `npm test`.
import { decalerJour, ecartJours } from './suivi.ts';

/** Un jour oublié tous les 7 jours au plus ne casse pas la série. */
export const JOURS_ENTRE_JOKERS = 7;

export interface Serie {
  /** Jours notés de la série en cours (un jour sauvé par un joker ne compte pas). */
  jours: number;
  record: number;
  /** Jours oubliés, sauvés par un joker. */
  jokers: string[];
  /** Jour où un nouveau joker sera prêt ; null = un joker est prêt. */
  prochainJoker: string | null;
}

export function calculerSerie(joursNotes: Iterable<string>, aujourdhui: string): Serie {
  const notes = new Set([...joursNotes].filter((d) => d <= aujourdhui));
  const res: Serie = { jours: 0, record: 0, jokers: [], prochainJoker: null };
  if (!notes.size) return res;
  let dernier: string | null = null;
  const debut = [...notes].reduce((a, b) => (a < b ? a : b));
  for (let d = debut; d <= aujourdhui; d = decalerJour(d, 1)) {
    if (notes.has(d)) {
      res.jours++;
      res.record = Math.max(res.record, res.jours);
    } else if (d === aujourdhui) {
      // La journée n'est pas finie : la série attend.
    } else if (res.jours > 0 && (dernier === null || ecartJours(dernier, d) >= JOURS_ENTRE_JOKERS)) {
      res.jokers.push(d);
      dernier = d;
    } else {
      res.jours = 0;
    }
  }
  const pret = dernier ? decalerJour(dernier, JOURS_ENTRE_JOKERS) : null;
  res.prochainJoker = pret && pret > aujourdhui ? pret : null;
  return res;
}

const PALIERS_SERIE = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 300, 365];

export function prochainPalier(jours: number): number {
  return PALIERS_SERIE.find((p) => p > jours) ?? (Math.floor(jours / 100) + 1) * 100;
}

/** Semaines (lundi → dimanche) d'un mois « YYYY-MM » ; null = case vide. */
export function grilleMois(mois: string): (string | null)[][] {
  const [a, m] = mois.split('-').map(Number);
  const nb = new Date(a, m, 0).getDate();
  const vides = (new Date(a, m - 1, 1).getDay() + 6) % 7;
  const cases: (string | null)[] = [...Array<null>(vides).fill(null), ...Array.from({ length: nb }, (_, i) => `${mois}-${String(i + 1).padStart(2, '0')}`)];
  while (cases.length % 7) cases.push(null);
  return Array.from({ length: cases.length / 7 }, (_, i) => cases.slice(i * 7, i * 7 + 7));
}

export function decalerMois(mois: string, n: number): string {
  const [a, m] = mois.split('-').map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export interface Trophee {
  cle: string;
  icone: string;
  titre: string;
  fait: number;
  but: number;
}

export interface Exploits {
  joursNotes: number;
  record: number;
  or: number;
  diamant: number;
  reussies: number;
  parfaites: number;
  eau: number;
  proteines: number;
  victoires: number;
  duosDeChoc: number;
}

export function tropheesRegularite(e: Exploits): Trophee[] {
  return [
    { cle: 'premier', icone: '🌱', titre: 'Premier jour noté', fait: e.joursNotes, but: 1 },
    { cle: 'serie7', icone: '🔥', titre: 'Série de 7 jours', fait: e.record, but: 7 },
    { cle: 'serie30', icone: '🌋', titre: 'Série de 30 jours', fait: e.record, but: 30 },
    { cle: 'jours100', icone: '💯', titre: '100 jours notés', fait: e.joursNotes, but: 100 },
    { cle: 'reussie', icone: '⭐', titre: '10 journées réussies', fait: e.reussies, but: 10 },
    { cle: 'parfaite', icone: '🌟', titre: 'Une journée 4 sur 4', fait: e.parfaites, but: 1 },
    { cle: 'or', icone: '🥇', titre: '10 médailles d’or ou mieux', fait: e.or, but: 10 },
    { cle: 'diamant', icone: '💎', titre: '5 diamants', fait: e.diamant, but: 5 },
    { cle: 'eau', icone: '💧', titre: '7 jours d’eau réussis', fait: e.eau, but: 7 },
    { cle: 'proteines', icone: '🥩', titre: '10 jours de protéines', fait: e.proteines, but: 10 },
    { cle: 'victoires', icone: '🏆', titre: '5 victoires en défi', fait: e.victoires, but: 5 },
    { cle: 'duos', icone: '🤝', titre: '3 duos de choc', fait: e.duosDeChoc, but: 3 },
  ];
}
