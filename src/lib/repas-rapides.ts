// Ajout rapide : repas favoris, repas récents, copie de la veille. Pas de React ici pour pouvoir tester.
import type { Repas } from './donnees.ts';

/** Un repas sans sa date : ce qu'on garde en favori. */
export type RepasFavori = Pick<Repas, 'nom' | 'kcal' | 'proteinesG' | 'glucidesG' | 'lipidesG'>;

const cle = (nom: string) => nom.trim().toLowerCase();

export const estFavori = (favoris: RepasFavori[], nom: string) => favoris.some((f) => cle(f.nom) === cle(nom));

/** Ajoute en tête ou retire (même nom = même repas). */
export function basculerFavori(favoris: RepasFavori[], r: RepasFavori): RepasFavori[] {
  if (estFavori(favoris, r.nom)) return favoris.filter((f) => cle(f.nom) !== cle(r.nom));
  const { nom, kcal, proteinesG, glucidesG, lipidesG } = r;
  return [{ nom, kcal, proteinesG, glucidesG, lipidesG }, ...favoris];
}

/** Même repas en plus ou moins grande quantité ; le nom le dit : « Pâtes (×1,5) ». */
export function multiplierRepas(r: RepasFavori, quantite: number): RepasFavori {
  const deja = r.nom.match(/^(.*) \(×(\d+(?:,\d+)?)\)$/);
  const total = Math.round(quantite * (deja ? Number(deja[2].replace(',', '.')) : 1) * 100) / 100;
  const base = deja ? deja[1] : r.nom;
  return {
    nom: total === 1 ? base : `${base} (×${String(total).replace('.', ',')})`,
    kcal: Math.round(r.kcal * quantite),
    proteinesG: Math.round(r.proteinesG * quantite),
    glucidesG: Math.round(r.glucidesG * quantite),
    lipidesG: Math.round(r.lipidesG * quantite),
  };
}

/** Met un restaurant en tête de la liste, sans doublon. */
export function garderResto(restos: string[], lieu: string, max = 6): string[] {
  const l = lieu.trim();
  return l ? [l, ...restos.filter((r) => cle(r) !== cle(l))].slice(0, max) : restos;
}

/** Derniers repas différents, du plus récent au plus ancien, sans les favoris (déjà montrés avant). */
export function repasRecents(repas: Repas[], favoris: RepasFavori[], max = 10): Repas[] {
  const vus = new Set(favoris.map((f) => cle(f.nom)));
  const liste: Repas[] = [];
  for (let i = repas.length - 1; i >= 0 && liste.length < max; i--) {
    if (vus.has(cle(repas[i].nom))) continue;
    vus.add(cle(repas[i].nom));
    liste.push(repas[i]);
  }
  return liste;
}

/** Repas d'un jour prêts à être ajoutés à un autre (tous, ou un seul moment). */
export function copierRepas(repas: Repas[], source: string, cible: string, moment?: Repas['moment']): Omit<Repas, 'id'>[] {
  return repas.filter((r) => r.date === source && (!moment || r.moment === moment)).map(({ id: _id, ...r }) => ({ ...r, date: cible }));
}
