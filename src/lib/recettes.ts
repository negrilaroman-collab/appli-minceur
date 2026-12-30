// Recettes maison : les ingrédients une fois, puis une part (ou un poids) notée en deux gestes. Sans IA ni internet.
// Pas de React ici pour pouvoir tester avec `npm test`.
import type { Aliment, Ingredient, Rayon } from './aliments.ts';
import type { AlimentEstime } from './photo-logic.ts';
import type { ProduitGarde } from './produit.ts';
import type { RepasFavori } from './repas-rapides.ts';

export interface Recette {
  id: string;
  nom: string;
  /** En combien de parts le plat se partage. */
  parts: number;
  /** Poids du plat une fois cuit, si la personne l'a pesé ; sinon on additionne les ingrédients. */
  poidsCuitG?: number;
  /** Copie complète des aliments : la recette ne change pas si la liste des aliments change. */
  ingredients: Ingredient[];
}

const somme = (r: Recette, cle: 'kcal' | 'p' | 'g' | 'l') => r.ingredients.reduce((s, i) => s + (i.aliment[cle] * i.grammes) / 100, 0);

/** Poids du plat entier, en grammes. */
export const poidsRecette = (r: Recette): number => r.poidsCuitG || r.ingredients.reduce((s, i) => s + i.grammes, 0);

/** Ce qu'on mange de la recette, prêt pour le journal. */
export function partRecette(r: Recette, quantite: { parts: number } | { grammes: number }): RepasFavori {
  const fraction = 'parts' in quantite ? quantite.parts / r.parts : quantite.grammes / poidsRecette(r);
  const suffixe = 'grammes' in quantite ? ` ${quantite.grammes} g` : quantite.parts === 1 ? '' : ` (×${String(quantite.parts).replace('.', ',')})`;
  const n = (cle: 'kcal' | 'p' | 'g' | 'l') => Math.round(somme(r, cle) * fraction);
  return { nom: `${r.nom}${suffixe}`, kcal: n('kcal'), proteinesG: n('p'), glucidesG: n('g'), lipidesG: n('l') };
}

/** Ce qu'il reste à remplir avant d'enregistrer, vide si tout est bon. */
export function manqueRecette(r: Omit<Recette, 'id'>): string {
  if (!r.nom.trim()) return 'Donne un nom à ta recette.';
  if (!r.ingredients.some((i) => i.grammes > 0)) return 'Ajoute au moins un ingrédient, avec son poids.';
  if (!(r.parts > 0)) return 'Indique en combien de parts le plat se partage.';
  return '';
}

/** Une nouvelle recette passe en tête ; une recette modifiée garde sa place. */
export function enregistrerRecette(recettes: Recette[], r: Recette): Recette[] {
  const propre = { ...r, nom: r.nom.trim(), ingredients: r.ingredients.filter((i) => i.grammes > 0) };
  return recettes.some((x) => x.id === r.id) ? recettes.map((x) => (x.id === r.id ? propre : x)) : [propre, ...recettes];
}

/** Un produit déjà scanné, utilisable comme ingrédient. */
export function alimentProduit({ produit: p, grammes }: ProduitGarde): Aliment {
  return { nom: p.marque ? `${p.nom} (${p.marque})` : p.nom, rayon: 'plats', kcal: p.kcal100g, p: p.proteines100g, g: p.glucides100g, l: p.lipides100g, unite: 'portion', poids: grammes || 100 };
}

/** Un aliment estimé par l'IA, utilisable comme ingrédient. */
export function alimentEstime(a: AlimentEstime): Aliment {
  return { nom: a.nom, rayon: 'plats', kcal: a.kcal100g, p: a.proteines100g, g: a.glucides100g, l: a.lipides100g, unite: 'portion', poids: Math.round(a.grammes) || 100 };
}

const nb = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;

/** Relit les recettes d'une sauvegarde : on ne garde que les fiches complètes. */
export function lireRecettes(v: unknown): Recette[] {
  if (!Array.isArray(v)) return [];
  const ingredientOk = (i: Ingredient | null) => {
    const a = i?.aliment;
    return !!a && nb(i.grammes) && typeof a.nom === 'string' && typeof a.unite === 'string' && [a.kcal, a.p, a.g, a.l].every(nb) && nb(a.poids) && a.poids > 0;
  };
  return v.filter(
    (r): r is Recette =>
      !!r && typeof r.id === 'string' && typeof r.nom === 'string' && nb(r.parts) && r.parts > 0 && (r.poidsCuitG === undefined || nb(r.poidsCuitG)) && Array.isArray(r.ingredients) && r.ingredients.length > 0 && r.ingredients.every(ingredientOk),
  );
}

// Ingrédients crus ou de placard, utiles seulement pour cuisiner (l'assiette montre les aliments prêts à manger).
// Mêmes règles que ALIMENTS : moyennes arrondies pour 100 g.
type Ligne = [nom: string, rayon: Rayon, kcal: number, p: number, g: number, l: number, unite: string, poids: number];
const LIGNES: Ligne[] = [
  ['Bœuf haché 5 % cru', 'proteines', 125, 21, 0, 5, 'steak', 125],
  ['Bœuf haché 15 % cru', 'proteines', 210, 19, 0, 15, 'steak', 125],
  ['Bœuf à mijoter cru', 'proteines', 150, 21, 0, 7, 'portion', 150],
  ['Blanc de poulet cru', 'proteines', 110, 23, 0, 1.5, 'filet', 150],
  ['Lardons crus', 'proteines', 270, 16, 0.5, 23, 'barquette', 200],
  ['Chair à saucisse crue', 'proteines', 290, 15, 1, 25, 'portion', 100],
  ['Saumon cru', 'proteines', 200, 20, 0, 13.5, 'pavé', 130],
  ['Riz cru', 'feculents', 350, 7, 78, 0.8, 'verre', 150],
  ['Pâtes crues', 'feculents', 355, 12, 71, 1.7, 'portion', 100],
  ['Semoule crue', 'feculents', 355, 12, 71, 1.5, 'portion', 70],
  ['Lentilles sèches', 'feculents', 325, 25, 50, 1.5, 'portion', 60],
  ['Pommes de terre crues', 'feculents', 80, 2, 17, 0.1, 'moyenne', 120],
  ['Farine de blé', 'feculents', 350, 10, 73, 1.2, 'cuillère à soupe', 10],
  ['Fécule de maïs', 'feculents', 355, 0.4, 87, 0.2, 'cuillère à soupe', 10],
  ['Chapelure', 'feculents', 370, 12, 72, 3.5, 'cuillère à soupe', 10],
  ['Oignon cru', 'legumes', 40, 1.2, 7.5, 0.2, 'oignon', 100],
  ['Ail', 'legumes', 130, 6, 24, 0.4, 'gousse', 5],
  ['Carotte crue', 'legumes', 38, 0.8, 7, 0.3, 'carotte', 100],
  ['Courgette crue', 'legumes', 17, 1.3, 2, 0.3, 'courgette', 250],
  ['Poireau cru', 'legumes', 30, 1.5, 4, 0.3, 'poireau', 150],
  ['Aubergine crue', 'legumes', 23, 1, 3, 0.2, 'aubergine', 250],
  ['Champignons crus', 'legumes', 25, 3, 2, 0.4, 'barquette', 250],
  ['Tomates concassées en boîte', 'legumes', 25, 1.2, 4, 0.2, 'boîte', 400],
  ['Concentré de tomate', 'legumes', 90, 4.5, 15, 0.5, 'cuillère à soupe', 20],
  ['Lait entier', 'laitiers', 65, 3.3, 4.8, 3.6, 'verre', 200],
  ['Mascarpone', 'laitiers', 390, 4, 4, 40, 'pot', 250],
  ['Ricotta', 'laitiers', 150, 9, 3, 11, 'pot', 250],
  ['Pâte feuilletée crue', 'boulangerie', 390, 5.5, 37, 24, 'pâte', 230],
  ['Pâte brisée crue', 'boulangerie', 400, 6, 45, 21.5, 'pâte', 230],
  ['Pâte à pizza crue', 'boulangerie', 265, 8, 48, 4, 'pâte', 260],
  ['Lait de coco', 'gras', 190, 1.8, 3, 19, 'boîte', 400],
  ['Bouillon cube', 'gras', 230, 10, 20, 12, 'cube', 10],
  ['Cacao en poudre non sucré', 'sucre', 370, 22, 16, 21, 'cuillère à soupe', 8],
  ['Poudre d’amandes', 'sucre', 620, 22, 8, 53, 'cuillère à soupe', 10],
  ['Pépites de chocolat', 'sucre', 510, 5, 60, 27, 'poignée', 30],
];
export const INGREDIENTS_CUISINE: Aliment[] = LIGNES.map(([nom, rayon, kcal, p, g, l, unite, poids]) => ({ nom, rayon, kcal, p, g, l, unite, poids }));
