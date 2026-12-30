// Liste de courses des menus : articles à cocher, articles ajoutés à la main, ingrédients des plats changés.
import { cleMange, nomJour, type MomentPlanning, type Planning, type RepasPlanifie } from './planning.ts';

export const RAYON_CHANGES = 'Plats changés';
export const RAYON_PERSO = 'Ajoutés par toi';

export interface ArticleCourses {
  cle: string;
  nom: string;
  coche: boolean;
}

export interface RayonListe {
  rayon: string;
  articles: ArticleCourses[];
}

const cleArticle = (rayon: string, nom: string) => `${rayon}|${nom}`.toLowerCase();

/** Ingrédients des recettes arrivées après la préparation : la liste d'origine ne les connaît pas. */
function ingredientsChanges(p: Pick<Planning, 'jours'>): string[] {
  const nombre = new Map<string, number>();
  for (const i of p.jours.flatMap((j) => j.repas.filter((r) => r.remplace).flatMap((r) => r.ingredients))) nombre.set(i, (nombre.get(i) ?? 0) + 1);
  return [...nombre].map(([i, n]) => (n > 1 ? `${i} (×${n})` : i));
}

/** La liste complète, rayon par rayon, avec l'état de chaque case. */
export function listeCourses(p: Pick<Planning, 'courses' | 'jours' | 'coches' | 'perso'>): RayonListe[] {
  const coches = new Set(p.coches ?? []);
  return [
    ...p.courses,
    { rayon: RAYON_CHANGES, articles: ingredientsChanges(p) },
    { rayon: RAYON_PERSO, articles: p.perso ?? [] },
  ]
    .map(({ rayon, articles }) => ({
      rayon,
      articles: [...new Map(articles.map((nom) => [cleArticle(rayon, nom), nom])).entries()].map(([cle, nom]) => ({ cle, nom, coche: coches.has(cle) })),
    }))
    .filter((r) => r.articles.length);
}

export function avancement(liste: RayonListe[]): { faits: number; total: number } {
  const tous = liste.flatMap((r) => r.articles);
  return { faits: tous.filter((a) => a.coche).length, total: tous.length };
}

export function cocher(p: Planning, cle: string): Planning {
  const coches = p.coches ?? [];
  return { ...p, coches: coches.includes(cle) ? coches.filter((c) => c !== cle) : [...coches, cle] };
}

/** Ajoute un ou plusieurs articles (séparés par des virgules ou des retours à la ligne). */
export function ajouterArticles(p: Planning, texte: string): Planning {
  const perso = [...(p.perso ?? [])];
  for (const a of texte.split(/\n|,(?!\d)/).map((x) => x.trim().slice(0, 80)).filter(Boolean)) {
    if (!perso.some((x) => x.toLowerCase() === a.toLowerCase())) perso.push(a);
  }
  return { ...p, perso };
}

export function retirerArticle(p: Planning, nom: string): Planning {
  const cle = cleArticle(RAYON_PERSO, nom);
  return { ...p, perso: (p.perso ?? []).filter((x) => x !== nom), coches: (p.coches ?? []).filter((c) => c !== cle) };
}

/** Articles personnels pas encore achetés : ils passent dans la liste de la semaine suivante. */
export function persoRestants(p: Planning | null): string[] {
  if (!p) return [];
  return (p.perso ?? []).filter((nom) => !(p.coches ?? []).includes(cleArticle(RAYON_PERSO, nom)));
}

/** Texte simple de ce qu'il reste à acheter, pour le partager (WhatsApp, notes…). */
export function texteCourses(p: Pick<Planning, 'courses' | 'jours' | 'coches' | 'perso'>): string {
  const debut = p.jours[0]?.date;
  const titre = debut ? `🛒 Courses de la semaine (à partir du ${nomJour(debut).toLowerCase()})` : '🛒 Courses de la semaine';
  const reste = listeCourses(p)
    .map((r) => ({ ...r, articles: r.articles.filter((a) => !a.coche) }))
    .filter((r) => r.articles.length);
  return [titre, ...reste.map((r) => `\n${r.rayon.toUpperCase()}\n${r.articles.map((a) => `- ${a.nom}`).join('\n')}`)].join('\n');
}

// ---------- Menus : échanger, mettre une recette préférée ----------

/** Échange le même repas entre deux jours. */
export function echanger(p: Planning, moment: MomentPlanning, a: string, b: string): Planning {
  const trouver = (date: string) => p.jours.find((j) => j.date === date)?.repas.find((r) => r.moment === moment);
  const [ra, rb] = [trouver(a), trouver(b)];
  if (!ra || !rb || a === b) return p;
  const mettre = (date: string, r: RepasPlanifie) => (j: Planning['jours'][number]) => (j.date === date ? { ...j, repas: j.repas.map((x) => (x.moment === moment ? r : x)) } : j);
  return { ...p, jours: p.jours.map(mettre(a, rb)).map(mettre(b, ra)) };
}

/** Repas noté dans le journal, et toujours présent dedans (supprimé dans Repas = plus noté). */
export function estMange(p: Planning, date: string, moment: MomentPlanning, idsJournal: Set<string>): boolean {
  const cle = cleMange(date, moment);
  const id = p.notes?.[cle];
  return id ? idsJournal.has(id) : p.manges.includes(cle);
}

/** Menus du jour pour les consignes du coach. */
export function menusPourCoach(p: Planning | null, date: string, idsJournal: Set<string>): string[] {
  const jour = p?.jours.find((j) => j.date === date);
  if (!p || !jour) return [];
  const noms: Record<MomentPlanning, string> = { 'petit-dej': 'petit-déj', dejeuner: 'déjeuner', collation: 'collation', diner: 'dîner' };
  return jour.repas.map((r) => `${noms[r.moment]} : ${r.nom} (${r.kcal} kcal${estMange(p, date, r.moment, idsJournal) ? ', déjà mangé' : ''})`);
}

/** Prochain repas prévu et pas encore mangé aujourd'hui, selon l'heure. */
export function prochainPrevu(p: Planning | null, date: string, heure: number, idsJournal: Set<string>): RepasPlanifie | undefined {
  const fin: Record<MomentPlanning, number> = { 'petit-dej': 11, dejeuner: 15, collation: 18, diner: 24 };
  return p?.jours.find((j) => j.date === date)?.repas.find((r) => heure < fin[r.moment] && !estMange(p, date, r.moment, idsJournal));
}

// ---------- Mode cuisine ----------

/** Durée d'un minuteur à proposer pour une étape (« 10 à 12 min » → 10 minutes), en secondes. */
export function dureeEtape(etape: string): number | undefined {
  if (/(?<!\d)1\/2\s*h/i.test(etape)) return 1800;
  const heures = etape.match(/(?<![\d/.,])(\d+)\s*h(?:eures?)?\s*(?:(\d{1,2})(?:\s*min(?:ute)?s?)?)?(?![\p{L}\d])/iu);
  if (heures) return Number(heures[1]) * 3600 + Number(heures[2] ?? 0) * 60;
  const m = etape.match(/(\d+)(?:\s*(?:à|-|–|ou)\s*\d+)?\s*(min(?:ute)?s?|s(?:ec(?:onde)?s?)?)(?:\s*(\d{1,2})\s*s(?:ec(?:onde)?s?)?)?(?![\p{L}\d])/iu);
  if (!m) return undefined;
  const s = Number(m[1]) * (m[2].toLowerCase().startsWith('m') ? 60 : 1) + Number(m[3] ?? 0);
  return s >= 10 && s <= 6 * 3600 ? s : undefined;
}
