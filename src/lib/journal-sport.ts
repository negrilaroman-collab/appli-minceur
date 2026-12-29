// Journal de sport : séances et activités faites, kcal estimées, régularité, records et trophées.
// Pas de React ici pour pouvoir tester avec `npm test`.
import type { ChargeExo } from './donnees.ts';
import type { Categorie } from './circuits.ts';
import { decalerJour } from './suivi.ts';

export interface SeanceNotee {
  id: string;
  date: string; // YYYY-MM-DD
  titre: string;
  type: 'muscu' | 'cardio' | 'souplesse' | 'activite';
  dureeMin: number;
  kcal: number;
  /** Clé de la séance du programme cochée en même temps (voir `cleSeance`). */
  cle?: string;
}

/** Intensité (MET) : 1 = repos. Valeurs arrondies du « Compendium of Physical Activities ». */
export const MET_MUSCU = 3.5;
export const MET_CARDIO = 5;
export const MET_CIRCUIT: Record<Categorie, number> = { echauffement: 3, renfo: 4, cardio: 7, souplesse: 2.3 };

export const ACTIVITES: { valeur: string; icone: string; met: number }[] = [
  { valeur: 'Marche', icone: '🚶', met: 3.5 },
  { valeur: 'Course', icone: '🏃', met: 8.5 },
  { valeur: 'Vélo', icone: '🚴', met: 6 },
  { valeur: 'Natation', icone: '🏊', met: 6 },
  { valeur: 'Foot', icone: '⚽', met: 7 },
  { valeur: 'Basket', icone: '🏀', met: 6.5 },
  { valeur: 'Tennis / padel', icone: '🎾', met: 6 },
  { valeur: 'Randonnée', icone: '🥾', met: 5.5 },
  { valeur: 'Danse', icone: '💃', met: 5 },
  { valeur: 'Boxe', icone: '🥊', met: 6 },
  { valeur: 'Yoga', icone: '🧘', met: 2.5 },
  { valeur: 'Autre', icone: '✨', met: 4 },
];

/** kcal dépensées, arrondies à 5 près (c'est une estimation). */
export function kcalEffort(met: number, poidsKg: number, minutes: number): number {
  return Math.round((met * poidsKg * minutes) / 60 / 5) * 5;
}

/** Durée saisie valable (1 min à 10 h). */
export const dureeValide = (min: number) => Number.isFinite(min) && min >= 1 && min <= 600;

/** Lundi de la semaine d'une date. */
export function lundiDe(date: string): string {
  const [a, m, j] = date.split('-').map(Number);
  const jour = new Date(Date.UTC(a, m - 1, j)).getUTCDay();
  return decalerJour(date, -((jour + 6) % 7));
}

/**
 * Dates des séances faites. Celles cochées avant l'arrivée du journal n'ont pas de date :
 * on les place dans leur semaine de programme.
 */
export function datesSeances(journal: SeanceNotee[], seancesFaites: string[], jour: string): string[] {
  const notees = new Set(journal.map((s) => s.cle).filter(Boolean));
  const anciennes = seancesFaites
    .filter((cle) => !notees.has(cle))
    .flatMap((cle) => {
      const m = /^(\d{4}-\d\d-\d\d).*:(\d+):(\d+)$/.exec(cle);
      if (!m) return [];
      const date = decalerJour(m[1], (Number(m[2]) - 1) * 7 + Math.min(6, Number(m[3])));
      return [date > jour ? jour : date];
    });
  return [...journal.filter((s) => s.type !== 'souplesse').map((s) => s.date), ...anciennes].sort();
}

export interface SemaineSport {
  lundi: string;
  seances: number;
  minutes: number;
  kcal: number;
}

/** Les `n` dernières semaines, de la plus ancienne à la semaine en cours. */
export function semainesSport(journal: SeanceNotee[], seancesFaites: string[], jour: string, n = 8): SemaineSport[] {
  const dates = datesSeances(journal, seancesFaites, jour);
  const lundi = lundiDe(jour);
  return Array.from({ length: n }, (_, i) => {
    const debut = decalerJour(lundi, -7 * (n - 1 - i));
    const fin = decalerJour(debut, 6);
    const dedans = (d: string) => d >= debut && d <= fin;
    const notees = journal.filter((s) => dedans(s.date));
    return {
      lundi: debut,
      seances: dates.filter(dedans).length,
      minutes: notees.reduce((t, s) => t + s.dureeMin, 0),
      kcal: notees.reduce((t, s) => t + s.kcal, 0),
    };
  });
}

/** Semaines de suite avec au moins 2 séances. La semaine en cours ne casse pas la série tant qu'elle n'est pas finie. */
export function serieSemaines(dates: string[], jour: string, minimum = 2): number {
  const parSemaine = new Map<string, number>();
  for (const d of dates) parSemaine.set(lundiDe(d), (parSemaine.get(lundiDe(d)) ?? 0) + 1);
  const bonne = (l: string) => (parSemaine.get(l) ?? 0) >= minimum;
  let lundi = lundiDe(jour);
  if (!bonne(lundi)) lundi = decalerJour(lundi, -7);
  let serie = 0;
  while (bonne(lundi)) {
    serie++;
    lundi = decalerJour(lundi, -7);
  }
  return serie;
}

export interface PointCharge {
  date: string;
  kg: number;
}

/** Ajoute la charge du jour à l'historique (une par jour, 60 au plus). */
export function ajouterPointCharge(liste: PointCharge[], p: PointCharge): PointCharge[] {
  return [...liste.filter((x) => x.date !== p.date), p].sort((a, b) => a.date.localeCompare(b.date)).slice(-60);
}

export interface RecordCharge {
  nom: string;
  record: PointCharge;
  progresKg: number; // record − première charge notée
}

/** Meilleure charge par exercice, la plus récente en premier. */
export function records(historique: Record<string, PointCharge[]>, charges: Record<string, ChargeExo>): RecordCharge[] {
  return [...new Set([...Object.keys(historique), ...Object.keys(charges)])]
    .map((nom) => {
      const liste = historique[nom]?.length ? historique[nom] : [{ date: charges[nom].date, kg: charges[nom].kg }];
      const record = liste.reduce((m, p) => (p.kg > m.kg ? p : m));
      return { nom, record, progresKg: Math.round((record.kg - liste[0].kg) * 10) / 10 };
    })
    .sort((a, b) => b.record.date.localeCompare(a.record.date));
}

export interface Trophee {
  icone: string;
  titre: string;
  fait: number;
  but: number;
}

export function trophees(nbSeances: number, serie: number, minutes: number, recordsBattus: number, titreRecord = 'Une charge en hausse'): Trophee[] {
  return [
    { icone: '🌱', titre: 'Première séance', fait: nbSeances, but: 1 },
    { icone: '💪', titre: '10 séances', fait: nbSeances, but: 10 },
    { icone: '🏅', titre: '25 séances', fait: nbSeances, but: 25 },
    { icone: '🏆', titre: '50 séances', fait: nbSeances, but: 50 },
    { icone: '🔥', titre: '4 semaines de suite', fait: serie, but: 4 },
    { icone: '⏱', titre: '10 heures de sport', fait: Math.floor(minutes / 60), but: 10 },
    { icone: '📈', titre: titreRecord, fait: recordsBattus, but: 1 },
  ];
}
