// Aliments courants, sans IA ni internet : kcal et macros pour 100 g, avec des unités du quotidien.
// Valeurs moyennes arrondies (ordre de grandeur des tables CIQUAL / étiquettes), pas des mesures exactes.
import type { RepasFavori } from './repas-rapides.ts';
import type { AlimentEstime } from './photo-logic.ts';

export type Rayon = 'fruits' | 'legumes' | 'feculents' | 'proteines' | 'laitiers' | 'plats' | 'boulangerie' | 'sucre' | 'gras';

export const RAYONS: { valeur: Rayon; texte: string }[] = [
  { valeur: 'proteines', texte: '🍗 Viande, poisson, œufs' },
  { valeur: 'feculents', texte: '🍚 Féculents' },
  { valeur: 'legumes', texte: '🥦 Légumes' },
  { valeur: 'fruits', texte: '🍎 Fruits' },
  { valeur: 'laitiers', texte: '🧀 Laitages' },
  { valeur: 'boulangerie', texte: '🥖 Pain' },
  { valeur: 'gras', texte: '🫒 Sauces, matières grasses' },
  { valeur: 'plats', texte: '🍕 Plats tout faits' },
  { valeur: 'sucre', texte: '🍫 Sucré, salé' },
];

export interface Aliment {
  nom: string;
  rayon: Rayon;
  kcal: number;
  p: number;
  g: number;
  l: number;
  /** Unité habituelle et son poids, ex. « tranche » de 30 g. */
  unite: string;
  poids: number;
}

type Ligne = [nom: string, kcal: number, p: number, g: number, l: number, unite: string, poids: number];

const TABLE: Record<Rayon, Ligne[]> = {
  proteines: [
    ['Blanc de poulet cuit', 160, 30, 0, 4, 'filet', 130],
    ['Cuisse de poulet rôtie', 215, 26, 0, 12, 'cuisse', 120],
    ['Escalope de dinde cuite', 145, 29, 0, 3, 'escalope', 120],
    ['Steak haché 5 % cuit', 155, 26, 0, 5.5, 'steak', 100],
    ['Steak haché 15 % cuit', 235, 25, 0, 15, 'steak', 100],
    ['Steak de bœuf grillé', 180, 28, 0, 7, 'steak', 130],
    ['Côte de porc cuite', 220, 28, 0, 12, 'côte', 130],
    ['Rôti de porc cuit', 180, 28, 0, 7, 'tranche', 60],
    ['Magret de canard cuit', 205, 27, 0, 11, 'demi-magret', 150],
    ['Agneau, gigot cuit', 215, 28, 0, 11, 'tranche', 80],
    ['Jambon blanc', 115, 21, 1, 3, 'tranche', 40],
    ['Jambon cru', 235, 27, 0.5, 14, 'tranche', 20],
    ['Lardons cuits', 290, 20, 0.5, 23, 'poignée', 50],
    ['Saucisse type chipolata cuite', 290, 17, 1, 24, 'saucisse', 55],
    ['Merguez cuite', 300, 16, 1.5, 25, 'merguez', 50],
    ['Knack', 285, 13, 1.5, 25, 'saucisse', 35],
    ['Saucisson sec', 420, 26, 2, 34, 'tranche', 8],
    ['Saumon cuit', 210, 23, 0, 13, 'pavé', 120],
    ['Saumon fumé', 180, 22, 0.5, 10, 'tranche', 35],
    ['Cabillaud cuit', 95, 22, 0, 0.8, 'dos', 130],
    ['Thon au naturel', 115, 26, 0, 1, 'boîte', 100],
    ['Sardines à l’huile, égouttées', 210, 24, 0, 12, 'boîte', 90],
    ['Maquereau en boîte', 200, 16, 2, 14, 'boîte', 110],
    ['Crevettes cuites', 95, 21, 0.5, 1, 'poignée', 80],
    ['Moules cuites', 115, 18, 5, 2.5, 'assiette', 150],
    ['Surimi', 105, 8, 13, 2.5, 'bâtonnet', 17],
    ['Poisson pané', 215, 12, 18, 10, 'bâton', 30],
    ['Œuf (dur ou au plat)', 150, 12.5, 0.8, 10.5, 'œuf', 55],
    ['Omelette nature', 170, 11, 1, 13.5, 'omelette de 2 œufs', 120],
    ['Tofu nature', 130, 14, 2, 7.5, 'tranche', 100],
    ['Steak végétal', 200, 16, 10, 10, 'steak', 85],
    ['Nuggets de poulet', 260, 14, 17, 15, 'nugget', 18],
  ],
  feculents: [
    ['Riz blanc cuit', 135, 2.8, 29, 0.3, 'portion', 150],
    ['Riz complet cuit', 150, 3.2, 31, 1.1, 'portion', 150],
    ['Pâtes cuites', 140, 4.8, 27.5, 0.9, 'assiette', 200],
    ['Pâtes complètes cuites', 135, 5.5, 25, 1, 'assiette', 200],
    ['Semoule cuite', 130, 4.3, 26, 0.7, 'portion', 150],
    ['Boulgour cuit', 110, 3.8, 21, 0.5, 'portion', 150],
    ['Quinoa cuit', 130, 4.5, 23, 2, 'portion', 150],
    ['Pommes de terre à l’eau', 80, 1.8, 17, 0.1, 'moyenne', 100],
    ['Purée maison', 105, 2, 14, 4.5, 'portion', 200],
    ['Pommes de terre sautées', 170, 2.7, 24, 7, 'portion', 150],
    ['Frites', 290, 3.5, 36, 14, 'portion', 130],
    ['Patate douce cuite', 80, 1.5, 17.5, 0.2, 'moyenne', 150],
    ['Lentilles cuites', 115, 9, 16.5, 0.6, 'portion', 150],
    ['Pois chiches cuits', 145, 8.5, 20, 2.7, 'portion', 120],
    ['Haricots rouges cuits', 115, 8.5, 16, 0.6, 'portion', 120],
    ['Maïs doux en boîte', 95, 3, 17, 1.5, 'petite boîte', 140],
    ['Flocons d’avoine', 370, 13, 59, 7, 'cuillère à soupe', 10],
    ['Muesli', 380, 10, 62, 9, 'bol', 50],
    ['Céréales chocolatées', 390, 7, 78, 4.5, 'bol', 40],
    ['Gnocchis cuits', 165, 4, 34, 1, 'portion', 180],
  ],
  legumes: [
    ['Haricots verts cuits', 30, 2, 4, 0.2, 'portion', 150],
    ['Brocoli cuit', 30, 2.5, 3, 0.5, 'portion', 150],
    ['Courgette cuite', 18, 1, 2, 0.3, 'portion', 150],
    ['Carottes cuites', 33, 0.7, 6, 0.2, 'portion', 150],
    ['Carottes râpées avec sauce', 95, 0.8, 7, 7, 'portion', 100],
    ['Tomate', 19, 0.8, 3, 0.2, 'tomate', 120],
    ['Tomates cerises', 27, 1, 4, 0.4, 'tomate', 12],
    ['Concombre', 14, 0.7, 2, 0.1, 'demi', 150],
    ['Salade verte sans sauce', 14, 1.3, 1.4, 0.2, 'bol', 50],
    ['Épinards cuits', 25, 3, 1.5, 0.4, 'portion', 150],
    ['Chou-fleur cuit', 25, 1.9, 2.5, 0.4, 'portion', 150],
    ['Champignons cuits', 28, 3, 2, 0.6, 'portion', 100],
    ['Poivron', 27, 1, 4.5, 0.3, 'poivron', 150],
    ['Petits pois cuits', 75, 5.5, 9, 0.6, 'portion', 130],
    ['Ratatouille', 60, 1.2, 5, 3.5, 'portion', 200],
    ['Avocat', 170, 1.6, 2, 17, 'demi', 75],
    ['Betterave cuite', 43, 1.6, 8, 0.2, 'portion', 100],
    ['Soupe de légumes', 38, 0.9, 5, 1.4, 'bol', 250],
    ['Poêlée de légumes', 60, 2, 6, 2.5, 'portion', 200],
  ],
  fruits: [
    ['Pomme', 54, 0.3, 12, 0.2, 'pomme', 150],
    ['Banane', 90, 1.1, 20, 0.3, 'banane', 120],
    ['Orange', 47, 0.9, 9, 0.2, 'orange', 160],
    ['Clémentine', 48, 0.8, 10, 0.2, 'clémentine', 60],
    ['Poire', 57, 0.4, 12, 0.2, 'poire', 160],
    ['Kiwi', 60, 1.1, 11, 0.6, 'kiwi', 80],
    ['Fraises', 35, 0.7, 6, 0.3, 'bol', 150],
    ['Framboises', 45, 1.2, 5, 0.6, 'poignée', 60],
    ['Raisin', 70, 0.6, 16, 0.2, 'petite grappe', 120],
    ['Pêche ou nectarine', 43, 0.9, 9, 0.2, 'fruit', 140],
    ['Abricot', 46, 0.9, 9, 0.2, 'abricot', 45],
    ['Melon', 35, 0.8, 7, 0.2, 'demi', 250],
    ['Pastèque', 34, 0.6, 7.5, 0.2, 'tranche', 250],
    ['Mangue', 65, 0.7, 14, 0.3, 'demi', 130],
    ['Ananas', 52, 0.5, 11, 0.2, 'tranche', 85],
    ['Compote sans sucre ajouté', 52, 0.3, 11.5, 0.2, 'pot', 100],
    ['Dattes', 290, 2, 67, 0.3, 'datte', 8],
    ['Amandes', 620, 22, 8, 53, 'poignée', 25],
    ['Noix', 690, 15, 7, 66, 'noix', 5],
    ['Cacahuètes', 610, 25, 13, 50, 'poignée', 30],
  ],
  laitiers: [
    ['Yaourt nature', 60, 4, 5, 2.8, 'pot', 125],
    ['Yaourt aux fruits sucré', 90, 3.2, 13.5, 2.5, 'pot', 125],
    ['Yaourt à la grecque', 115, 4, 4.5, 9, 'pot', 150],
    ['Skyr nature', 60, 10.5, 4, 0.2, 'pot', 150],
    ['Fromage blanc 3 %', 75, 7.5, 4, 3, 'portion', 100],
    ['Fromage blanc 0 %', 47, 7.5, 4, 0.1, 'portion', 100],
    ['Petit-suisse nature', 115, 9, 4, 7, 'pot', 60],
    ['Emmental', 375, 28, 0.5, 29, 'tranche', 30],
    ['Fromage râpé', 370, 27, 1, 29, 'poignée', 25],
    ['Comté', 415, 27, 0.5, 34, 'tranche', 30],
    ['Camembert', 280, 20, 0.5, 22, 'part', 30],
    ['Mozzarella', 245, 18, 1.5, 18.5, 'demi-boule', 62],
    ['Feta', 270, 15, 1.5, 23, 'morceau', 30],
    ['Fromage de chèvre', 290, 18, 1.5, 23, 'tranche', 25],
    ['Parmesan', 400, 35, 0, 29, 'cuillère à soupe', 8],
    ['Fromage à tartiner', 235, 6, 4, 22, 'cuillère à soupe', 20],
    ['Lait demi-écrémé', 46, 3.3, 4.8, 1.5, 'verre', 200],
    ['Crème dessert', 130, 3.5, 21, 3.5, 'pot', 115],
  ],
  boulangerie: [
    ['Baguette', 285, 9, 57, 1.4, 'morceau', 50],
    ['Pain complet', 245, 9, 43, 2.5, 'tranche', 35],
    ['Pain de mie', 270, 8, 48, 4, 'tranche', 25],
    ['Pain burger', 280, 9, 48, 5, 'pain', 60],
    ['Biscotte', 400, 11, 74, 6, 'biscotte', 9],
    ['Wrap, tortilla de blé', 305, 8, 50, 7.5, 'tortilla', 60],
    ['Croissant', 420, 8, 45, 22, 'croissant', 55],
    ['Pain au chocolat', 425, 7.5, 46, 23, 'pièce', 65],
    ['Brioche', 375, 8.5, 51, 14.5, 'tranche', 35],
    ['Crêpe nature', 200, 6.5, 28, 6.5, 'crêpe', 50],
  ],
  gras: [
    ['Huile (olive, tournesol…)', 900, 0, 0, 100, 'cuillère à soupe', 10],
    ['Beurre', 745, 0.7, 0.7, 82, 'noisette', 10],
    ['Mayonnaise', 700, 1.2, 2, 76, 'cuillère à soupe', 15],
    ['Ketchup', 105, 1.2, 24, 0.2, 'cuillère à soupe', 17],
    ['Moutarde', 155, 7.5, 5, 11, 'cuillère à café', 5],
    ['Vinaigrette', 450, 0.5, 4, 48, 'cuillère à soupe', 12],
    ['Crème fraîche 30 %', 295, 2.3, 2.8, 30, 'cuillère à soupe', 20],
    ['Crème légère 15 %', 160, 2.8, 4, 15, 'cuillère à soupe', 20],
    ['Sauce tomate', 55, 1.5, 7, 2, 'louche', 80],
    ['Sauce bolognaise', 100, 6, 6, 5.5, 'louche', 100],
    ['Pesto', 480, 5, 5, 48, 'cuillère à soupe', 15],
    ['Sauce soja', 65, 8, 7, 0.1, 'cuillère à soupe', 15],
    ['Houmous', 300, 7, 11, 24, 'cuillère à soupe', 20],
    ['Beurre de cacahuète', 620, 25, 14, 51, 'cuillère à soupe', 15],
  ],
  plats: [
    ['Pizza margherita', 235, 10, 31, 7.5, 'part', 110],
    ['Pizza 4 fromages', 265, 12, 28, 11.5, 'part', 110],
    ['Burger avec fromage', 260, 13, 24, 12.5, 'burger', 200],
    ['Kebab avec pain et sauce', 235, 12, 20, 12, 'kebab', 350],
    ['Sandwich jambon-beurre', 270, 11, 34, 10, 'sandwich', 180],
    ['Croque-monsieur', 270, 14, 23, 13.5, 'croque', 130],
    ['Quiche lorraine', 285, 9.5, 19, 19, 'part', 150],
    ['Lasagnes bolognaise', 140, 7.5, 12, 6.5, 'part', 300],
    ['Hachis parmentier', 120, 6.5, 10.5, 5.5, 'part', 300],
    ['Gratin dauphinois', 140, 3.5, 13, 8, 'part', 200],
    ['Couscous viande et légumes', 130, 8, 13, 4.5, 'assiette', 400],
    ['Paella', 140, 8, 16, 4.5, 'assiette', 350],
    ['Tacos français', 230, 11, 22, 11, 'tacos', 400],
    ['Sushi', 155, 6, 26, 2.8, 'pièce', 30],
    ['Nem', 220, 8, 21, 11, 'nem', 60],
    ['Taboulé', 150, 3.5, 21, 5.5, 'portion', 150],
    ['Raviolis en boîte', 90, 3.5, 13, 2.5, 'assiette', 300],
    ['Salade César', 165, 10, 7, 11, 'assiette', 300],
  ],
  sucre: [
    ['Sucre', 400, 0, 100, 0, 'morceau', 5],
    ['Miel', 325, 0.4, 81, 0, 'cuillère à café', 8],
    ['Confiture', 250, 0.4, 61, 0.1, 'cuillère à soupe', 20],
    ['Pâte à tartiner chocolat-noisette', 540, 6, 57, 31, 'cuillère à soupe', 15],
    ['Chocolat noir 70 %', 570, 8, 34, 42, 'carré', 10],
    ['Chocolat au lait', 545, 7.5, 57, 31.5, 'carré', 10],
    ['Biscuit au chocolat', 490, 6.5, 64, 23, 'biscuit', 15],
    ['Barre chocolatée', 480, 5, 62, 23, 'barre', 45],
    ['Gâteau au chocolat', 410, 6, 46, 22, 'part', 80],
    ['Tarte aux pommes', 245, 2.8, 35, 10, 'part', 120],
    ['Glace', 205, 3.5, 25, 10, 'boule', 50],
    ['Sorbet', 120, 0.5, 29, 0.2, 'boule', 50],
    ['Bonbons', 345, 5, 78, 0.2, 'bonbon', 6],
    ['Chips', 535, 6, 50, 34, 'poignée', 25],
    ['Biscuits apéritif', 495, 9, 62, 23, 'poignée', 25],
    ['Pop-corn sucré', 420, 6, 73, 11, 'bol', 30],
  ],
};

export const ALIMENTS: Aliment[] = RAYONS.flatMap(({ valeur }) => TABLE[valeur].map(([nom, kcal, p, g, l, unite, poids]) => ({ nom, rayon: valeur, kcal, p, g, l, unite, poids })));

/** Minuscules, sans accents ni apostrophes : « Œuf à l’huile » → « oeuf a l huile ». */
export function simplifier(t: string): string {
  return t.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
}

/** Tous les mots tapés doivent commencer un mot du nom ; ceux dont le nom commence pareil passent devant. */
export function chercher<T extends { nom: string }>(liste: T[], recherche: string, max = 12): T[] {
  // « bananes » doit trouver « banane ».
  const mots = simplifier(recherche).split(' ').filter(Boolean).map((m) => (m.length > 3 ? m.replace(/[sx]$/, '') : m));
  if (!mots.length) return [];
  return liste
    .map((a) => ({ a, nom: simplifier(a.nom) }))
    .filter(({ nom }) => mots.every((m) => ` ${nom}`.includes(` ${m}`)))
    .sort((x, y) => Number(y.nom.startsWith(mots[0])) - Number(x.nom.startsWith(mots[0])))
    .slice(0, max)
    .map(({ a }) => a);
}

/** Un aliment posé dans l'assiette, avec son poids. */
export interface Ingredient {
  aliment: Aliment;
  grammes: number;
}

/** Ajoute ou enlève une demi-unité (une unité entière pour les petites choses comme un carré de chocolat). */
export function changerQuantite(i: Ingredient, sens: 1 | -1): Ingredient {
  const pas = i.aliment.poids < 40 ? i.aliment.poids : i.aliment.poids / 2;
  // On compte en pas entiers, pour ne pas cumuler les arrondis (2 œufs = 110 g, pas 111).
  return { ...i, grammes: Math.round(Math.max(1, Math.round(i.grammes / pas) + sens) * pas) };
}

/** « 2 × tranche », « ½ × pavé »… ou rien si le poids ne tombe pas sur une unité. */
export function texteUnites(i: Ingredient): string {
  const n = Math.round((i.grammes / i.aliment.poids) * 2) / 2;
  if (!n || Math.abs(n * i.aliment.poids - i.grammes) > 1) return '';
  return `${n === 0.5 ? '½' : String(n).replace('.5', ',5')} × ${i.aliment.unite}`;
}

/** Total de l'assiette, prêt pour le journal. */
export function totalAssiette(assiette: Ingredient[]): RepasFavori {
  const somme = (cle: 'kcal' | 'p' | 'g' | 'l') => Math.round(assiette.reduce((s, i) => s + (i.aliment[cle] * i.grammes) / 100, 0));
  return {
    nom: assiette.map((i) => `${i.aliment.nom} ${i.grammes} g`).join(', '),
    kcal: somme('kcal'),
    proteinesG: somme('p'),
    glucidesG: somme('g'),
    lipidesG: somme('l'),
  };
}

/** Pour compléter une estimation photo avec un aliment oublié. */
export function versEstime(a: Aliment): AlimentEstime {
  return { nom: a.nom, grammes: a.poids, grammesMin: a.poids, grammesMax: a.poids, cuisson: 'ajouté par toi', kcal100g: a.kcal, proteines100g: a.p, glucides100g: a.g, lipides100g: a.l, confiance: 1 };
}
