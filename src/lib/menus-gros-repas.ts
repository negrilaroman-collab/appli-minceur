// Menus de la semaine et « Gros repas prévu » : l'objectif suit le jour, et le gros repas remplace le plat prévu.
import { estMange } from './courses.ts';
import { quandGrosRepas } from './gros-repas.ts';
import { avecGrosRepas, enPause, type Profil } from './nutrition.ts';
import { kcalParRepas, MOMENTS_PLANNING, type JourPlanifie, type JourPourIA, type MomentPlanning, type Planning } from './planning.ts';

export interface CibleJour {
  /** Objectif de la journée entière, gros repas compris. */
  objectif: number;
  /** Ce que les plats des menus doivent apporter. */
  menus: number;
  /** Repas laissé libre, et les kcal gardées pour lui. */
  gros?: { moment: MomentPlanning; kcal: number };
}

/** `base` : objectif habituel (celui des menus). `moments` : les repas que la personne prend. */
export function cibleJour(p: Profil | null | undefined, base: number, date: string, moments: MomentPlanning[]): CibleJour {
  // En pause, l'objectif ne bouge pas (comme `objectifKcal`).
  if (!p || (enPause(p, date) && p.poidsCibleKg < p.poidsKg)) return { objectif: base, menus: base };
  const objectif = avecGrosRepas(p, base, date);
  const g = p.grosRepas?.find((x) => x.date === date && x.extraKcal > 0);
  if (!g) return { objectif, menus: objectif };
  const tous = MOMENTS_PLANNING.filter((m) => m === g.moment || moments.includes(m));
  const kcal = kcalParRepas(base, tous)[g.moment] + g.extraKcal;
  return { objectif, menus: objectif - kcal, gros: { moment: g.moment, kcal } };
}

/** La même chose pour des menus déjà faits : un gros repas noté depuis les menus redevient un plat comme un autre. */
export function cibleMenus(pl: Planning, p: Profil | null | undefined, date: string, moments: MomentPlanning[], idsJournal: Set<string>): CibleJour {
  const c = cibleJour(p, pl.objectifKcal, date, moments);
  return c.gros && estMange(pl, date, c.gros.moment, idsJournal) ? { objectif: c.objectif, menus: c.objectif } : c;
}

/** Les jours qui sortent de l'ordinaire, pour les consignes de l'IA. `undefined` s'il n'y en a pas. */
export function joursPourIA(p: Profil | null | undefined, base: number, dates: string[], moments: MomentPlanning[]): Record<string, JourPourIA> | undefined {
  const res: Record<string, JourPourIA> = {};
  for (const date of dates) {
    const c = cibleJour(p, base, date, moments);
    if (c.gros) res[date] = { kcal: c.menus, moments: moments.filter((m) => m !== c.gros!.moment), grosRepas: c.gros.moment };
    else if (c.objectif !== base) res[date] = { kcal: c.objectif, moments };
  }
  return Object.keys(res).length ? res : undefined;
}

/** Menus sans les plats dont un gros repas prend la place. Un plat déjà mangé reste. Rien n'est effacé : annuler le gros repas les fait revenir. */
export function menusVisibles(pl: Planning, p: Profil | null | undefined, moments: MomentPlanning[], idsJournal: Set<string>): Planning {
  return {
    ...pl,
    jours: pl.jours.map((j) => {
      const { gros } = cibleMenus(pl, p, j.date, moments, idsJournal);
      return gros ? { ...j, repas: j.repas.filter((r) => r.moment !== gros.moment) } : j;
    }),
  };
}

/** Repas présent les autres jours mais pas celui-ci (gros repas annulé après la préparation des menus). */
export function momentsManquants(pl: Planning, jour: JourPlanifie, gros?: MomentPlanning): MomentPlanning[] {
  return MOMENTS_PLANNING.filter((m) => m !== gros && !jour.repas.some((r) => r.moment === m) && pl.jours.some((j) => j.repas.some((r) => r.moment === m)));
}

/** Avant de préparer la semaine : ce que le gros repas y change. `null` si rien. */
export function phraseMenus(p: Profil | null | undefined, base: number, dates: string[], moments: MomentPlanning[], jour: string): string | null {
  const cibles = dates.map((date) => ({ date, ...cibleJour(p, base, date, moments) }));
  const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR');
  const gros = cibles.filter((c) => c.gros).map((c) => `Gros repas ${quandGrosRepas({ date: c.date, moment: c.gros!.moment as 'dejeuner' | 'diner' }, jour)} : environ ${fmt(c.gros!.kcal)} kcal gardées, rien à cuisiner.`);
  const legers = cibles.filter((c) => !c.gros && c.objectif < base);
  if (legers.length) gros.push(`${legers.length} jour${legers.length > 1 ? 's' : ''} un peu plus léger${legers.length > 1 ? 's' : ''} : ${fmt(Math.min(...legers.map((c) => c.objectif)))} kcal.`);
  return gros.length ? gros.join(' ') : null;
}
