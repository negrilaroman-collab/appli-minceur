// Compare un produit scanné avec « régime ou allergies » du Profil.
// Ce n'est qu'une aide : la base est remplie par des bénévoles, l'emballage fait foi.
import { alertesRepas, famillesInterdites } from './planning.ts';
import type { Produit } from './produit.ts';

/** Familles suivies par Open Food Facts avec une étiquette d'allergène. */
const ETIQUETTES: Record<string, string[]> = {
  noix: ['nuts'],
  arachide: ['peanuts'],
  lait: ['milk'],
  'protéines de lait': ['milk'],
  gluten: ['gluten'],
  oeuf: ['eggs'],
  poisson: ['fish'],
  'fruits de mer': ['crustaceans', 'molluscs'],
  soja: ['soybeans'],
  sésame: ['sesame-seeds'],
  moutarde: ['mustard'],
  céleri: ['celery'],
  lupin: ['lupin'],
  sulfites: ['sulphur-dioxide-and-sulphites'],
};
const NOMS: Record<string, string> = { 'protéines de lait': 'lait', oeuf: 'œuf', boeuf: 'bœuf', noix: 'fruits à coque' };
const nom = (f: string) => NOMS[f] ?? f;

export interface AvisAllergies {
  contient: string[];
  traces: string[];
  /** Vérifié, rien trouvé. */
  absent: string[];
  /** La fiche ne permet pas de savoir. */
  inconnu: string[];
}

/** null si le Profil ne contient aucun régime. Toutes les listes vides = régime non reconnu. */
export function verifierAllergies(p: Pick<Produit, 'nom' | 'allergenes' | 'traces' | 'ingredients' | 'vegetarien'>, regime?: string): AvisAllergies | null {
  const texte = (regime ?? '').toLowerCase().replace(/œ/g, 'oe');
  if (!texte.trim()) return null;
  const familles = famillesInterdites(texte);
  const avis: AvisAllergies = { contient: [], traces: [], absent: [], inconnu: [] };
  // « beurre de cacao » n'est pas du lait, « vinaigre de vin » ou « d'alcool » n'est pas de l'alcool.
  const morceaux = p.ingredients.toLowerCase().replace(/vinaigre (de vin|d['’]alcool)( rouge| blanc)?/g, 'vinaigre').replace(/beurre de (cacao|karité)/g, 'cacao').split(/[,;()[\]]/);
  for (const f of familles) {
    const etiquettes = ETIQUETTES[f];
    const dansLeTexte = alertesRepas({ nom: p.nom, ingredients: morceaux }, [f]).length > 0;
    let resultat: keyof AvisAllergies;
    if (etiquettes?.some((e) => p.allergenes.includes(e))) resultat = 'contient';
    else if (etiquettes?.some((e) => p.traces.includes(e))) resultat = 'traces';
    else if (etiquettes) resultat = p.ingredients && !dansLeTexte ? 'absent' : 'inconnu'; // un mot suspect sans étiquette : à vérifier
    else if (p.vegetarien === true && ['porc', 'viande', 'boeuf', 'agneau', 'poulet', 'volaille', 'dinde', 'canard', 'jambon'].includes(f)) resultat = 'absent';
    else if (dansLeTexte || (f === 'viande' && p.vegetarien === false && !p.allergenes.includes('fish'))) resultat = 'contient';
    // Aliment surveillé seul (« saumon ») : la liste peut n'écrire que « poisson », on ne dit jamais « pas trouvé ».
    else resultat = p.ingredients && ['porc', 'viande', 'boeuf', 'alcool'].includes(f) ? 'absent' : 'inconnu';
    if (!avis[resultat].includes(nom(f))) avis[resultat].push(nom(f));
  }
  return avis;
}
