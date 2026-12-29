// Chiffres du jour affichés par le widget Android.
import type { Donnees } from './donnees.ts';
import { objectifEauMl } from './eau.ts';
import { objectifMacros } from './nutrition.ts';

export interface ResumeWidget {
  kcal: number;
  objectifKcal: number;
  resteKcal: number; // négatif si l'objectif est dépassé
  proteinesG: number;
  objectifProteinesG: number;
  eauL: string;
  objectifEauL: string;
}

const litres = (ml: number) => (ml / 1000).toFixed(1).replace('.', ',');

/** `null` tant qu'il n'y a pas de profil. */
export function resumeWidget(d: Pick<Donnees, 'profil' | 'repas' | 'eauMl'>, jour: string): ResumeWidget | null {
  if (!d.profil) return null;
  const objectif = objectifMacros(d.profil, jour);
  const duJour = d.repas.filter((r) => r.date === jour);
  const kcal = Math.round(duJour.reduce((s, r) => s + r.kcal, 0));
  return {
    kcal,
    objectifKcal: objectif.kcal,
    resteKcal: objectif.kcal - kcal,
    proteinesG: Math.round(duJour.reduce((s, r) => s + (r.proteinesG || 0), 0)),
    objectifProteinesG: objectif.proteinesG,
    eauL: litres(d.eauMl[jour] ?? 0),
    objectifEauL: litres(objectifEauMl(d.profil.poidsKg)),
  };
}
