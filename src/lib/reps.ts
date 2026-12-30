// Exercices sans charge : meilleure série notée (répétitions ou secondes), objectif suivant, records.
// Pas de React ici pour pouvoir tester avec `npm test`.
import { CATALOGUE } from './catalogue.ts';
import type { Ressenti } from './seance-guidee.ts';

export interface PointReps {
  date: string; // YYYY-MM-DD
  /** Répétitions, ou secondes pour un exercice tenu. */
  n: number;
  ressenti: Ressenti;
}
export type HistoriqueReps = Record<string, PointReps[]>;

export const enSecondes = (nom: string) => !!CATALOGUE[nom]?.enSecondes;
/** « 14 reps » ou « 30 s ». */
export const texteReps = (nom: string, n: number) => (enSecondes(nom) ? `${n} s` : `${n} rep${n > 1 ? 's' : ''}`);
/** Valeur possible : 1 à 200 répétitions, ou 5 s à 10 min. */
export const repsValides = (nom: string, n: number) => Number.isInteger(n) && (enSecondes(nom) ? n >= 5 && n <= 600 : n >= 1 && n <= 200);

/** Ajoute la série du jour (une par jour : la meilleure ; 60 au plus). */
export function ajouterReps(liste: PointReps[], p: PointReps): PointReps[] {
  const deja = liste.find((x) => x.date === p.date);
  const garde = deja && deja.n > p.n ? deja : p;
  return [...liste.filter((x) => x.date !== p.date), garde].sort((a, b) => a.date.localeCompare(b.date)).slice(-60);
}

/** « 10-15 » → [10, 15] ; « 15-25, descente lente (3 s) » → [15, 25] ; « 20-30 s » → [20, 30]. */
export function fourchette(reps: string): [number, number] {
  const [bas = 10, haut = bas] = (reps.split(',')[0].match(/\d+/g) ?? []).map(Number);
  return [bas, haut];
}

export interface ObjectifReps {
  derniere: number;
  vise: number;
  /** Le haut de ce que prévoit la semaine est déjà atteint : on soigne le mouvement au lieu d'en rajouter. */
  auMax: boolean;
}

/**
 * Objectif de la prochaine fois : un peu plus que la dernière, selon le ressenti,
 * sans sortir de ce que prévoit le programme (la semaine d'allègement reste donc légère).
 */
export function objectifReps(nom: string, liste: PointReps[] | undefined, reps: string): ObjectifReps | null {
  const p = liste?.[liste.length - 1];
  if (!p) return null;
  const pas = { facile: enSecondes(nom) ? 10 : Math.max(2, Math.round(p.n * 0.1)), bien: enSecondes(nom) ? 5 : 1, dur: 0 }[p.ressenti];
  const [bas, haut] = fourchette(reps);
  return { derniere: p.n, vise: Math.min(haut, Math.max(bas, p.n + pas)), auMax: p.n >= haut };
}

/** Phrase affichée pendant la série. */
export function texteObjectif(nom: string, o: ObjectifReps): string {
  const fait = `Dernière fois : ${texteReps(nom, o.derniere)}`;
  if (!o.auMax) return `${fait} · vise ${texteReps(nom, o.vise)}`;
  return `${fait}. ${texteReps(nom, o.vise)} suffisent cette semaine${enSecondes(nom) ? ' : soigne la position' : ' : descends lentement (3 s)'}`;
}

export interface RecordReps {
  nom: string;
  record: PointReps;
  progres: number; // record − première série notée
}

/** Meilleure série par exercice, la plus récente en premier. */
export function recordsReps(historique: HistoriqueReps): RecordReps[] {
  return Object.entries(historique)
    .filter(([, liste]) => liste.length > 0)
    .map(([nom, liste]) => {
      const record = liste.reduce((m, p) => (p.n > m.n ? p : m));
      return { nom, record, progres: record.n - liste[0].n };
    })
    .sort((a, b) => b.record.date.localeCompare(a.record.date));
}

/** Relit l'historique d'une sauvegarde, sans ce qui est abîmé ou inconnu. */
export function lireReps(v: unknown): HistoriqueReps {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return {};
  const propre: HistoriqueReps = {};
  for (const [nom, liste] of Object.entries(v)) {
    if (!(nom in CATALOGUE) || !Array.isArray(liste)) continue;
    const points = (liste as Partial<PointReps>[]).filter(
      (p): p is PointReps => !!p && typeof p.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.date) && typeof p.n === 'number' && repsValides(nom, p.n) && ['facile', 'bien', 'dur'].includes(p.ressenti as string),
    );
    if (points.length) propre[nom] = points.sort((a, b) => a.date.localeCompare(b.date));
  }
  return propre;
}
