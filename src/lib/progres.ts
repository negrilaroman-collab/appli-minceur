// Écran « Mon suivi » : chemin parcouru, semaines comparées, habitudes, mensurations, trophées.
// Pas de React ici pour pouvoir tester avec `npm test`.
import type { BilanEnregistre, Pesee, Repas } from './donnees.ts';
import { avecGrosRepas, depenseTotale, enPause, moyenne7Jours, objectifKcal, type Profil } from './nutrition.ts';
import type { TourTaille } from './seance-guidee.ts';
import { decalerJour, ecartJours } from './suivi.ts';

export const virgule = (n: number, d = 1) => n.toFixed(d).replace('.', ',');
/** « −1,2 » / « +0,4 » / « 0 ». */
export const signe = (n: number, d = 1) => (Math.abs(n) < 0.5 / 10 ** d ? '0' : `${n < 0 ? '−' : '+'}${virgule(Math.abs(n), d)}`);

// --- Chemin parcouru

export interface Chemin {
  departKg: number;
  actuelKg: number; // moyenne des 7 derniers jours, sinon dernière pesée
  cibleKg: number;
  perduKg: number; // positif = perte
  pct: number; // 0 à 100
  /** Prochain quart du chemin, `null` si l'objectif est atteint. */
  palier: { kg: number; resteKg: number; pct: number } | null;
}

export function cheminParcouru(pesees: Pesee[], cibleKg: number, jour: string): Chemin | null {
  const derniere = pesees[pesees.length - 1];
  if (!derniere) return null;
  const departKg = pesees[0].poidsKg;
  const actuelKg = moyenne7Jours(pesees, jour) ?? derniere.poidsKg;
  const total = departKg - cibleKg;
  const perduKg = departKg - actuelKg;
  const pct = actuelKg <= cibleKg ? 100 : total > 0 ? Math.min(99, Math.max(0, Math.floor((perduKg / total) * 100))) : 0;
  const quart = [25, 50, 75, 100].find((q) => pct < q);
  if (!quart || total <= 0) return { departKg, actuelKg, cibleKg, perduKg, pct, palier: null };
  const kg = Math.round((departKg - (total * quart) / 100) * 10) / 10;
  return { departKg, actuelKg, cibleKg, perduKg, pct, palier: { kg, resteKg: Math.max(0.1, actuelKg - kg), pct: quart } };
}

// --- Jours

export interface JourNote {
  kcal: number;
  proteinesG: number;
}

/** Totaux des jours notés. Une boisson seule ne suffit pas pour dire que la journée a été notée. */
export function joursNotes(repas: Repas[]): Map<string, JourNote> {
  const jours = new Map<string, JourNote>();
  const valides = new Set(repas.filter((r) => r.moment !== 'boisson').map((r) => r.date));
  for (const r of repas) {
    if (!valides.has(r.date)) continue;
    const j = jours.get(r.date) ?? { kcal: 0, proteinesG: 0 };
    jours.set(r.date, { kcal: j.kcal + r.kcal, proteinesG: j.proteinesG + (r.proteinesG || 0) });
  }
  return jours;
}

/** Objectif actuel, ou maintien si la date tombe pendant la pause : mettre en pause ne change pas les jours passés. */
export function objectifSelonPause(profil: Profil, date: string): number {
  return enPause(profil, date) && profil.poidsCibleKg < profil.poidsKg ? Math.round(depenseTotale(profil) / 10) * 10 : objectifKcal({ ...profil, pause: undefined }, date);
}

/** Objectif kcal qui valait ce jour-là, d'après les bilans enregistrés et la pause en cours. */
export function objectifDuJour(profil: Profil, bilans: BilanEnregistre[], date: string): number {
  if (enPause(profil, date)) return objectifSelonPause(profil, date);
  const suivant = bilans.filter((b) => b.date > date).sort((a, b) => a.date.localeCompare(b.date))[0];
  return suivant ? avecGrosRepas(profil, suivant.kcalAvant, date) : objectifSelonPause(profil, date);
}

export type EtatJour = 'vide' | 'bien' | 'dessus' | 'peu';

/** « bien » = de 75 % à 105 % de l'objectif. En dessous, il manque souvent un repas. */
export function etatJour(kcal: number | undefined, objectif: number): EtatJour {
  if (kcal === undefined || objectif <= 0) return 'vide';
  const r = kcal / objectif;
  return r > 1.05 ? 'dessus' : r < 0.75 ? 'peu' : 'bien';
}

// --- Semaines

export interface StatsSemaine {
  lundi: string;
  joursNotes: number;
  joursBien: number;
  moyenneKcal: number | null;
  moyenneProteines: number | null;
  poidsMoyen: number | null;
  seances: number;
  pasMoyens: number | null;
  /** kcal des 7 jours, du lundi au dimanche (`null` = pas noté). */
  parJour: (number | null)[];
}

const moyenne = (l: number[]) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : null);

/** Résumé d'une semaine. Aujourd'hui, pas encore fini, ne compte pas dans les moyennes. */
export function statsSemaine(
  d: { jours: Map<string, JourNote>; pesees: Pesee[]; pas: Record<string, number>; datesSeances: string[] },
  lundi: string,
  jour: string,
  objectif: (date: string) => number,
): StatsSemaine {
  const dates = Array.from({ length: 7 }, (_, i) => decalerJour(lundi, i));
  const finis = dates.filter((x) => x < jour);
  const notes = finis.flatMap((x) => (d.jours.has(x) ? [{ date: x, ...d.jours.get(x)! }] : []));
  const arrondi = (n: number | null) => (n === null ? null : Math.round(n));
  return {
    lundi,
    joursNotes: notes.length,
    joursBien: notes.filter((n) => etatJour(n.kcal, objectif(n.date)) === 'bien').length,
    moyenneKcal: arrondi(moyenne(notes.map((n) => n.kcal))),
    moyenneProteines: arrondi(moyenne(notes.map((n) => n.proteinesG))),
    poidsMoyen: moyenne(d.pesees.filter((p) => dates.includes(p.date)).map((p) => p.poidsKg)),
    seances: d.datesSeances.filter((x) => dates.includes(x)).length,
    pasMoyens: arrondi(moyenne(finis.map((x) => d.pas[x]).filter((n) => n > 0))),
    parJour: dates.map((x) => (d.jours.has(x) ? Math.round(d.jours.get(x)!.kcal) : null)),
  };
}

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const numeroJour = (iso: string) => (new Date(`${iso}T12:00:00`).getDay() + 6) % 7;

/**
 * Jour de la semaine où l'on mange nettement plus que les autres jours (8 dernières semaines).
 * `null` sans assez de recul (3 fois ce jour, 14 jours en tout) ou si l'écart est petit (< 150 kcal).
 */
export function jourDifficile(jours: Map<string, JourNote>, jour: string): { nom: string; ecartKcal: number } | null {
  const debut = decalerJour(jour, -56);
  const liste = [...jours].filter(([d]) => d >= debut && d < jour).map(([d, j]) => ({ n: numeroJour(d), kcal: j.kcal }));
  if (liste.length < 14) return null;
  let pire: { nom: string; ecartKcal: number } | null = null;
  for (let n = 0; n < 7; n++) {
    const ceux = liste.filter((x) => x.n === n).map((x) => x.kcal);
    const autres = moyenne(liste.filter((x) => x.n !== n).map((x) => x.kcal));
    if (ceux.length < 3 || autres === null) continue;
    const ecartKcal = Math.round((moyenne(ceux)! - autres) / 10) * 10;
    if (ecartKcal >= 150 && (!pire || ecartKcal > pire.ecartKcal)) pire = { nom: JOURS[n], ecartKcal };
  }
  return pire;
}

// --- Mensurations

export type Zone = 'poitrine' | 'hanches' | 'cuisse' | 'bras';
export type Mensurations = Partial<Record<Zone, TourTaille[]>>;

export const ZONES: { valeur: Zone; texte: string; min: number; max: number; aide: string }[] = [
  { valeur: 'poitrine', texte: 'Poitrine', min: 50, max: 220, aide: 'À hauteur des mamelons, bras le long du corps, après avoir soufflé.' },
  { valeur: 'hanches', texte: 'Hanches', min: 50, max: 250, aide: 'À l’endroit le plus large des fesses, pieds joints.' },
  { valeur: 'cuisse', texte: 'Cuisse', min: 25, max: 130, aide: 'Au milieu de la cuisse, debout, toujours la même jambe.' },
  { valeur: 'bras', texte: 'Bras', min: 15, max: 80, aide: 'Au milieu du bras, relâché, toujours le même bras.' },
];

export function mensurationValide(zone: Zone, cm: number): boolean {
  const z = ZONES.find((x) => x.valeur === zone);
  return !!z && Number.isFinite(cm) && cm >= z.min && cm <= z.max;
}

/** Relit les mensurations d'une sauvegarde, en ignorant ce qui est abîmé. */
export function lireMensurations(v: unknown): Mensurations | undefined {
  if (typeof v !== 'object' || v === null) return undefined;
  const propres: Mensurations = {};
  for (const { valeur } of ZONES) {
    const liste = (v as Record<string, unknown>)[valeur];
    if (!Array.isArray(liste)) continue;
    const bonnes = liste
      .filter((m): m is TourTaille => !!m && typeof m.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.date) && typeof m.cm === 'number' && mensurationValide(valeur, m.cm))
      .sort((a, b) => a.date.localeCompare(b.date));
    if (bonnes.length) propres[valeur] = bonnes;
  }
  return Object.keys(propres).length ? propres : undefined;
}

/** Mesure la plus proche d'une date, à 10 jours près (pour l'afficher à côté d'une photo). */
export function mesureProche(liste: TourTaille[], date: string): number | null {
  let meilleure: TourTaille | null = null;
  for (const m of liste) {
    const ecart = Math.abs(ecartJours(m.date, date));
    if (ecart <= 10 && (!meilleure || ecart < Math.abs(ecartJours(meilleure.date, date)))) meilleure = m;
  }
  return meilleure?.cm ?? null;
}

// --- Trophées et partage

export interface TropheeSuivi {
  icone: string;
  titre: string;
  gagne: boolean;
  avancement: string;
}

export function tropheesSuivi(chemin: Chemin | null, nbPesees: number, cmPerdus: number): TropheeSuivi[] {
  const perdu = Math.max(0, chemin?.perduKg ?? 0);
  const compte = (icone: string, titre: string, fait: number, but: number, unite = '', d = 0): TropheeSuivi => ({
    icone,
    titre,
    // 0,95 kg s'affiche « 1,0 » : on compare la valeur affichée.
    gagne: Number(fait.toFixed(d)) >= but,
    avancement: `${virgule(fait, d)} / ${but}${unite}`,
  });
  const part = (icone: string, titre: string, but: number): TropheeSuivi => ({ icone, titre, gagne: (chemin?.pct ?? 0) >= but, avancement: `${chemin?.pct ?? 0} / ${but} %` });
  return [
    compte('⚖️', '10 pesées notées', nbPesees, 10),
    compte('🥇', 'Premier kilo perdu', perdu, 1, ' kg', 1),
    compte('🎖️', '5 kilos perdus', perdu, 5, ' kg', 1),
    compte('📏', '5 cm de tour de taille en moins', Math.max(0, cmPerdus), 5, ' cm', 1),
    part('⛰️', 'La moitié du chemin', 50),
    part('🏁', 'Objectif atteint', 100),
  ];
}

/** Message à partager. `avecPoids` = faux : seulement ce qui a été perdu, jamais le poids. */
export function textePartage(d: { chemin: Chemin | null; depuis: string | null; jour: string; cmPerdus: number; joursNotes: number; seances: number }, avecPoids: boolean): string {
  const lignes: string[] = [];
  const c = d.chemin;
  if (c && c.perduKg >= 0.05 && d.depuis) {
    const semaines = Math.round(ecartJours(d.depuis, d.jour) / 7);
    const duree = semaines >= 1 ? ` en ${semaines} semaine${semaines > 1 ? 's' : ''}` : '';
    lignes.push(`⚖️ −${virgule(c.perduKg)} kg${duree}${avecPoids ? ` (${virgule(c.departKg)} → ${virgule(c.actuelKg)} kg)` : ''}`);
    if (c.pct > 0) lignes.push(`🎯 ${c.pct} % du chemin vers mon objectif`);
  }
  if (d.cmPerdus >= 0.05) lignes.push(`📏 −${virgule(d.cmPerdus)} cm de tour de taille`);
  if (d.joursNotes) lignes.push(`📅 ${d.joursNotes} jour${d.joursNotes > 1 ? 's' : ''} de repas notés`);
  if (d.seances) lignes.push(`💪 ${d.seances} séance${d.seances > 1 ? 's' : ''} de sport`);
  return lignes.length ? ['Mes progrès avec Appli Minceur :', ...lignes].join('\n') : '';
}
