// Lecture des données au démarrage. Règle : une lecture ratée ne doit jamais passer pour « pas de données »,
// sinon l'appli réenregistre du vide par-dessus tout l'historique.
import { DONNEES_VIDES, type Donnees } from './donnees.ts';

interface Stockage {
  getItem: (cle: string) => Promise<string | null>;
  setItem: (cle: string, valeur: string) => Promise<void>;
}

/** « illisible » : le téléphone ne répond pas. « abime » : le contenu est cassé (copie gardée sous `<cle>/abime`). */
export type Chargement = { etat: 'ok'; donnees: Donnees } | { etat: 'illisible' } | { etat: 'abime' };

const ATTENTES_MS = [200, 600, 1500];
const dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function chargerDonnees(stockage: Stockage, cle: string, attendre: (ms: number) => Promise<void> = dormir): Promise<Chargement> {
  let brut: string | null = null;
  for (let essai = 0; ; essai++) {
    try {
      brut = await stockage.getItem(cle);
      break;
    } catch {
      if (essai >= ATTENTES_MS.length) return { etat: 'illisible' };
      await attendre(ATTENTES_MS[essai]);
    }
  }
  if (!brut) return { etat: 'ok', donnees: DONNEES_VIDES };
  try {
    const lu: unknown = JSON.parse(brut);
    if (typeof lu === 'object' && lu !== null && !Array.isArray(lu)) return { etat: 'ok', donnees: { ...DONNEES_VIDES, ...lu } };
  } catch {
    // contenu coupé ou cassé : traité juste après
  }
  try {
    await stockage.setItem(`${cle}/abime`, brut);
  } catch {
    return { etat: 'illisible' }; // sans copie de secours, on ne propose pas de repartir de zéro
  }
  return { etat: 'abime' };
}
