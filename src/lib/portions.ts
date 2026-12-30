// Ajuste les portions des menus pour que chaque jour atteigne l'objectif, sans redemander à l'IA.
import { totalJour, type JourPlanifie, type RepasPlanifie } from './planning.ts';

/** En dessous de cet écart, on ne touche à rien. */
export const TOLERANCE = 0.03;
/** Au-delà, une recette n'aurait plus de sens : mieux vaut en demander une autre. */
export const FACTEUR_MIN = 0.65;
export const FACTEUR_MAX = 1.5;

const fr = (n: number) => String(n).replace('.', ',');
/** « 1,5 » → 1.5, « 1 500 » → 1500. */
const lire = (n: string) => Number(n.replace(/\s/g, '').replace(',', '.'));

function arrondir(n: number, unite: string): number {
  if (/^(kg|l|litres?)$/i.test(unite)) return Math.max(0.05, Math.round(n * 20) / 20);
  if (/^(g|grammes?|ml|cl)$/i.test(unite)) return n >= 50 ? Math.round(n / 5) * 5 : Math.max(1, Math.round(n));
  return Math.max(0.5, Math.round(n * 2) / 2); // œufs, tranches, cuillères : à la moitié près
}

/** « 120 g de poulet » × 1,25 → « 150 g de poulet ». Les textes sans quantité restent tels quels. */
export function ajusterQuantite(texte: string, facteur: number): string {
  return texte.replace(/^(\s*)(\d{1,3}\s\d{3}(?=\s*(?:g|ml)(?!\p{L}))|\d+(?:[.,]\d+)?)(?![.,]?\d|\s*(?:[%/\d]|à\s*\d|-))(\s*)(\p{L}+)?/u, (_t, debut: string, n: string, espace: string, unite = '') =>
    `${debut}${fr(arrondir(lire(n) * facteur, unite))}${espace}${unite}`,
  );
}

export function ajusterRepas(r: RepasPlanifie, facteur: number): RepasPlanifie {
  const x = (n: number) => Math.round(n * facteur);
  return { ...r, kcal: x(r.kcal), proteinesG: x(r.proteinesG), lipidesG: x(r.lipidesG), glucidesG: x(r.glucidesG), ingredients: r.ingredients.map((i) => ajusterQuantite(i, facteur)) };
}

/** « Poulet 1,2 kg » : agrandit la première quantité pesée d'un article de courses. */
export function ajusterArticle(texte: string, facteur: number): string {
  return texte.replace(/((?<![\p{L}\d.,])\d{1,3}\s\d{3}(?=\s*(?:g|ml)(?!\p{L}))|\d+(?:[.,]\d+)?)(\s*)(kg|g|ml|cl|l)(?![\p{L}\d])/iu, (_t, n: string, espace: string, unite: string) => `${fr(arrondir(lire(n) * facteur, unite))}${espace}${unite}`);
}

const borner = (f: number) => Math.min(FACTEUR_MAX, Math.max(FACTEUR_MIN, f));

/**
 * Agrandit ou réduit les portions du jour pour atteindre l'objectif.
 * `fixe` : repas à ne pas toucher (déjà mangés). Les autres absorbent l'écart.
 */
export function ajusterJour(jour: JourPlanifie, objectif: number, fixe: (r: RepasPlanifie) => boolean = () => false): JourPlanifie {
  const total = totalJour(jour).kcal;
  const libres = jour.repas.filter((r) => !fixe(r) && r.kcal > 0);
  if (!libres.length || Math.abs(total - objectif) <= objectif * TOLERANCE) return jour;
  const kcalLibres = libres.reduce((s, r) => s + r.kcal, 0);
  const facteur = borner((objectif - (total - kcalLibres)) / kcalLibres);
  return { ...jour, repas: jour.repas.map((r) => (libres.includes(r) ? ajusterRepas(r, facteur) : r)) };
}

/** Règle la portion d'un nouveau plat pour qu'il apporte autant que celui qu'il remplace. */
export function ajusterA(r: RepasPlanifie, kcal: number): RepasPlanifie {
  if (r.kcal <= 0 || kcal <= 0 || Math.abs(r.kcal - kcal) <= kcal * TOLERANCE) return r;
  return ajusterRepas(r, borner(kcal / r.kcal));
}
