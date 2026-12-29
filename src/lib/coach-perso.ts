// Ce que le coach garde sur la personne : ton choisi, choses à retenir, réponses et recettes gardées.
// Pas de React ici pour pouvoir tester avec `npm test`.
import { nettoyerRepas, type ReglagesMenus, type RepasPlanifie } from './planning.ts';

export type TonCoach = 'doux' | 'direct' | 'drole';

export interface ReponseGardee {
  id: string;
  date: string; // YYYY-MM-DD
  texte: string;
}

export interface CoachPerso {
  ton?: TonCoach;
  /** Phrases courtes retenues d'une conversation à l'autre (« n'aime pas le poisson »). */
  souvenirs?: string[];
  gardees?: ReponseGardee[];
  recettes?: RepasPlanifie[];
  /** Réglages des menus, gardés dès qu'on y touche. */
  menus?: PreferencesMenus;
}

export interface PreferencesMenus {
  reglages?: ReglagesMenus;
  envies?: string;
  frigo?: string;
}

export const TONS: { valeur: TonCoach; texte: string; detail: string }[] = [
  { valeur: 'doux', texte: '🤗 Doux', detail: 'Il encourage et rassure.' },
  { valeur: 'direct', texte: '🎯 Direct', detail: 'Il va droit au but, sans détour.' },
  { valeur: 'drole', texte: '😄 Drôle', detail: 'Il glisse une touche d’humour.' },
];

export const MAX_SOUVENIRS = 30;
export const MAX_GARDEES = 50;
export const MAX_RECETTES = 60;
const LONGUEUR_SOUVENIR = 120;

const simple = (t: string) => t.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[’]/g, "'").replace(/[.!\s]+$/, '');

/** Ajoute des souvenirs sans doublon ; les plus anciens partent quand la liste est pleine. */
export function ajouterSouvenirs(actuels: string[], nouveaux: string[]): string[] {
  const res = [...actuels];
  for (const n of nouveaux) {
    const propre = n.replace(/\s+/g, ' ').trim().slice(0, LONGUEUR_SOUVENIR);
    if (propre && !res.some((s) => simple(s) === simple(propre))) res.push(propre);
  }
  // Liste pleine : le plus ancien part, mais jamais une allergie ou un refus tant qu'il reste autre chose.
  while (res.length > MAX_SOUVENIRS) res.splice(Math.max(0, res.findIndex((s) => !REFUS.test(s))), 1);
  return res;
}

/** Souvenirs vraiment nouveaux par rapport à ceux déjà connus (pour l'afficher sous la réponse). */
export function souvenirsNouveaux(actuels: string[], proposes: string[]): string[] {
  return ajouterSouvenirs([], proposes).filter((p) => !actuels.some((s) => simple(s) === simple(p)));
}

const REFUS = /allergi|c(?:œ|oe|é|e)liaque|r[ée]acti|r[ée]agi|interdi|musulman|jamais|\bni\b|\baucune?\b|ne (?:peut|peux|tol[èe]re) pas|intol[ée]ran|(n['’]aime|n['’]adore|ne mange|ne boit|ne supporte|ne veut|ne digère) (pas|plus|jamais)|n['’]aime (ni|aucun)|d[ée]teste|[ée]vite|\bsans\b|\bpas de\b|v[ée]g[ée]t|v[ée]gan|halal|casher|kasher|pesc/i;

/** Régime du Profil, complété par les refus et allergies dits au coach. Sert aux consignes et au filtre d'aliments. */
export function regimeComplet(regime?: string, souvenirs: string[] = []): string | undefined {
  const morceaux = [regime?.trim() ?? '', ...souvenirs.filter((s) => REFUS.test(s))].filter(Boolean);
  return morceaux.length ? morceaux.join(' ; ') : undefined;
}

/** Garde une réponse, ou la retire si elle l'était déjà. */
export function basculerGardee(liste: ReponseGardee[], r: ReponseGardee): ReponseGardee[] {
  return liste.some((x) => x.id === r.id) ? liste.filter((x) => x.id !== r.id) : [r, ...liste].slice(0, MAX_GARDEES);
}

export const estPreferee = (recettes: RepasPlanifie[] | undefined, r: Pick<RepasPlanifie, 'nom'>) => !!recettes?.some((x) => simple(x.nom) === simple(r.nom));

/** Met une recette dans les préférées, ou l'en retire. */
export function basculerRecette(liste: RepasPlanifie[], r: RepasPlanifie): RepasPlanifie[] {
  if (estPreferee(liste, r)) return liste.filter((x) => simple(x.nom) !== simple(r.nom));
  // Les avertissements dépendent du régime du moment : ils sont recalculés à chaque utilisation.
  return [{ ...r, alertes: undefined, remplace: undefined }, ...liste].slice(0, MAX_RECETTES);
}

function lirePreferences(v: unknown): PreferencesMenus | undefined {
  if (typeof v !== 'object' || v === null) return undefined;
  const { reglages, envies, frigo } = v as { reglages?: Partial<ReglagesMenus>; envies?: unknown; frigo?: unknown };
  const res: PreferencesMenus = {};
  const personnes = Number(reglages?.personnes);
  if (reglages && personnes >= 1 && personnes <= 6 && ['normal', 'rapide', 'avance'].includes(reglages.cuisine as string)) {
    res.reglages = { personnes: Math.round(personnes), cuisine: reglages.cuisine!, petitBudget: reglages.petitBudget === true };
  }
  if (typeof envies === 'string' && envies) res.envies = envies;
  if (typeof frigo === 'string' && frigo) res.frigo = frigo;
  return Object.keys(res).length ? res : undefined;
}

/** Relit ces données depuis une sauvegarde, en écartant tout ce qui est abîmé. */
export function lireCoachPerso(v: unknown): CoachPerso | undefined {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return undefined;
  const d = v as Record<string, unknown>;
  const res: CoachPerso = {};
  if (TONS.some((t) => t.valeur === d.ton)) res.ton = d.ton as TonCoach;
  const souvenirs = ajouterSouvenirs([], (Array.isArray(d.souvenirs) ? d.souvenirs : []).filter((s): s is string => typeof s === 'string'));
  if (souvenirs.length) res.souvenirs = souvenirs;
  const gardees = (Array.isArray(d.gardees) ? d.gardees : []).filter(
    (g): g is ReponseGardee => !!g && typeof g.id === 'string' && typeof g.texte === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g.date),
  );
  if (gardees.length) res.gardees = gardees.slice(0, MAX_GARDEES);
  const recettes = (Array.isArray(d.recettes) ? d.recettes : []).map((r) => nettoyerRepas(r)).filter((r): r is RepasPlanifie => !!r && r.kcal > 0);
  if (recettes.length) res.recettes = recettes.slice(0, MAX_RECETTES);
  const menus = lirePreferences(d.menus);
  if (menus) res.menus = menus;
  return Object.keys(res).length ? res : undefined;
}
