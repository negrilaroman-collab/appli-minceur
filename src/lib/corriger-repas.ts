// « Modifier un repas » : quand une valeur change, les autres suivent. Une case tapée à la main n'est plus jamais recalculée.
import { ALIMENTS, simplifier, totalAssiette, type Ingredient } from './aliments.ts';
import type { RepasFavori } from './repas-rapides.ts';

export type Valeur = 'kcal' | 'proteinesG' | 'glucidesG' | 'lipidesG';
const MACROS: Exclude<Valeur, 'kcal'>[] = ['proteinesG', 'glucidesG', 'lipidesG'];
const KCAL_PAR_G = { proteinesG: 4, glucidesG: 4, lipidesG: 9 };

/**
 * Change une valeur et fait suivre les autres, sauf celles déjà tapées à la main (`fixees`).
 * `depart` : le repas avant correction, pour garder ses proportions même si la case a été vidée en tapant.
 */
export function faireSuivre(r: RepasFavori, cle: Valeur, valeur: number, depart: RepasFavori, fixees: Valeur[]): RepasFavori {
  const n = { ...r, [cle]: valeur };
  const libre = (v: Valeur) => v !== cle && !fixees.includes(v);
  if (cle === 'kcal') {
    if (depart.kcal > 0) for (const m of MACROS) if (libre(m)) n[m] = (depart[m] * valeur) / depart.kcal;
  } else if (libre('kcal')) {
    // On part de l'écart, pour ne pas perdre l'alcool et les fibres, qui ne sont pas dans les macros.
    n.kcal = Math.max(0, depart.kcal + MACROS.reduce((s, m) => s + (n[m] - depart[m]) * KCAL_PAR_G[m], 0));
  }
  return n;
}

const POIDS = /(\d+(?:[.,]\d+)?)\s*(g|ml)(?![\p{L}])/giu;

/** Le nom a-t-il vraiment changé (hors majuscules, accents et « (×2) ») ? */
export function memeNom(a: string, b: string): boolean {
  const net = (t: string) => simplifier(t.replace(/ \(×[\d,]+\)$/, ''));
  return net(a) === net(b);
}

/**
 * Recalcule sur le téléphone, sans IA, quand le nom suffit : poids changé (« Granola · 50 g » → « 80 g »)
 * ou liste d'aliments connus avec leur poids. null sinon.
 */
export function recalculerSansIA(avant: RepasFavori, nom: string): RepasFavori | null {
  const morceaux = nom.split(/, (?=\D)/).map((t): Ingredient | null => {
    const m = t.trim().match(/^(.*?) (\d+) g$/);
    const aliment = m && ALIMENTS.find((a) => simplifier(a.nom) === simplifier(m[1]));
    return aliment ? { aliment, grammes: Number(m[2]) } : null;
  });
  if (morceaux.every((x) => x !== null)) return { ...totalAssiette(morceaux), nom };

  const [a, b] = [[...avant.nom.matchAll(POIDS)], [...nom.matchAll(POIDS)]];
  if (a.length !== 1 || b.length !== 1 || simplifier(avant.nom.replace(POIDS, '')) !== simplifier(nom.replace(POIDS, ''))) return null;
  const [x, y] = [a[0], b[0]].map((m) => Number(m[1].replace(',', '.')));
  if (!x || !y) return null;
  const k = y / x;
  return { nom, kcal: Math.round(avant.kcal * k), proteinesG: Math.round(avant.proteinesG * k), glucidesG: Math.round(avant.glucidesG * k), lipidesG: Math.round(avant.lipidesG * k) };
}
