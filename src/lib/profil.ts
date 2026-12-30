// Vérification du profil saisi (page Profil et premier lancement). Pas de React ici pour pouvoir tester.
import { imc, type Profil } from './nutrition.ts';

export interface Probleme {
  titre: string;
  message: string;
}

const entre = (v: number, min: number, max: number) => v >= min && v <= max;

/** Poids le plus bas conseillé pour une taille (IMC 18,5). */
export const poidsMinimum = (tailleCm: number) => Math.ceil(18.5 * (tailleCm / 100) ** 2);

export const mesuresValides = (p: Pick<Profil, 'age' | 'tailleCm' | 'poidsKg'>) => entre(p.age, 16, 100) && entre(p.tailleCm, 120, 230) && entre(p.poidsKg, 35, 300);

/**
 * Problème de poids à signaler, ou `null` si tout va bien.
 * `ciblePrecedente` : cible déjà enregistrée. Si elle vient d'être atteinte ou dépassée, on peut encore changer le reste du profil.
 */
export function problemePoids(p: Pick<Profil, 'tailleCm' | 'poidsKg' | 'poidsCibleKg'>, ciblePrecedente?: number): Probleme | null {
  if (imc(p) < 18.5) {
    return {
      titre: 'Poids déjà bas',
      message: "Ton poids est déjà sous le seuil de santé (IMC 18,5). L'appli n'est pas faite pour maigrir davantage : parles-en à un médecin.",
    };
  }
  const mini = poidsMinimum(p.tailleCm);
  if (p.poidsCibleKg < mini) {
    return { titre: 'Poids visé trop bas', message: `Pour ta taille, vise au moins ${mini} kg (IMC 18,5). En dessous, c'est mauvais pour la santé.` };
  }
  if (p.poidsCibleKg > p.poidsKg && p.poidsCibleKg !== ciblePrecedente) {
    return { titre: 'Poids visé', message: "Le poids visé est plus haut que ton poids actuel : l'appli est faite pour perdre du poids." };
  }
  return null;
}
