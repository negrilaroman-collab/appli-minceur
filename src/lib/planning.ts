// Planning des repas de la semaine préparé par le coach IA (logique pure, testable sans React).

export type MomentPlanning = 'petit-dej' | 'dejeuner' | 'collation' | 'diner';

export const MOMENTS_PLANNING: MomentPlanning[] = ['petit-dej', 'dejeuner', 'collation', 'diner'];

export const LIBELLES_MOMENT: Record<MomentPlanning, string> = {
  'petit-dej': 'Petit-déj',
  dejeuner: 'Déjeuner',
  collation: 'Collation',
  diner: 'Dîner',
};

export interface RepasPlanifie {
  moment: MomentPlanning;
  nom: string;
  kcal: number;
  proteinesG: number;
  lipidesG: number;
  glucidesG: number;
  tempsMin: number;
  ingredients: string[];
  etapes: string[];
  /** Mots du régime / des allergies trouvés dans la recette (vide si tout va bien). */
  alertes?: string[];
  /** Nombre de personnes prévu par les ingrédients (1 si absent). Les kcal restent celles d'une portion. */
  personnes?: number;
  /** Vrai si la recette est arrivée après la préparation (ses ingrédients s'ajoutent aux courses). */
  remplace?: boolean;
}

export interface JourPlanifie {
  date: string; // YYYY-MM-DD
  repas: RepasPlanifie[];
}

export interface RayonCourses {
  rayon: string;
  articles: string[];
}

export interface Planning {
  creeLe: string; // YYYY-MM-DD
  objectifKcal: number;
  regime?: string;
  envies?: string;
  jours: JourPlanifie[];
  courses: RayonCourses[];
  conseil: string;
  /** Repas notés comme mangés : « date:moment ». */
  manges: string[];
  /** « date:moment » → identifiant du repas ajouté au journal, pour pouvoir annuler. */
  notes?: Record<string, string>;
  /** Articles cochés et articles ajoutés à la main dans la liste de courses (voir courses.ts). */
  coches?: string[];
  perso?: string[];
  reglages?: ReglagesMenus;
}

export type Cuisine = 'normal' | 'rapide' | 'avance';

export interface ReglagesMenus {
  personnes: number;
  /** « avance » : cuisiner deux fois par semaine et manger les restes. */
  cuisine: Cuisine;
  petitBudget: boolean;
}

/** « déjeuner et dîner · 2 personnes · 15 min maximum · petit budget » */
export function resumeReglages(r: ReglagesMenus, moments: MomentPlanning[] = MOMENTS_PLANNING): string {
  const cuisine = { normal: '30 min par repas', rapide: '15 min maximum', avance: 'cuisine 2 fois par semaine' }[r.cuisine];
  const noms = moments.map((m) => LIBELLES_MOMENT[m].toLowerCase());
  const repas = moments.length === MOMENTS_PLANNING.length ? 'tous les repas' : noms.length > 1 ? `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}` : noms[0];
  return [repas, r.personnes > 1 ? `${r.personnes} personnes` : '1 personne', cuisine, ...(r.petitBudget ? ['petit budget'] : [])].join(' · ');
}

export const REGLAGES_DEFAUT: ReglagesMenus = { personnes: 1, cuisine: 'normal', petitBudget: false };

export interface ContextePlanning {
  prenom?: string;
  objectifKcal: number;
  proteinesG: number;
  regime?: string;
  envies?: string;
  /** Repas que la personne prend vraiment (« mes repas habituels »). */
  moments: MomentPlanning[];
  dates: string[]; // 7 dates YYYY-MM-DD
  reglages?: ReglagesMenus;
  /** Ce qu'il y a déjà dans le frigo et les placards. */
  frigo?: string;
  /** Noms de recettes préférées, à remettre dans la semaine. */
  preferees?: string[];
  /** Ce que le coach a retenu sur la personne. */
  souvenirs?: string[];
}

// ---------- Dates ----------

const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

function dateLocale(iso: string): Date {
  const [a, m, j] = iso.split('-').map(Number);
  return new Date(a, m - 1, j, 12);
}

export function isoLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Les 7 jours à partir de debut (inclus). */
export function septJours(debut: string): string[] {
  const d = dateLocale(debut);
  return Array.from({ length: 7 }, (_, i) => isoLocal(new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, 12)));
}

export function nomJour(iso: string): string {
  return JOURS[dateLocale(iso).getDay()];
}

export function nomJourCourt(iso: string): string {
  return nomJour(iso).slice(0, 3);
}

/** Le planning couvre-t-il encore la date donnée ? */
export function planningEnCours(p: Planning | null, date: string): boolean {
  return !!p && p.jours.some((j) => j.date === date);
}

// ---------- Texte envoyé à l'IA ----------

/** Repas habituels remis dans l'ordre du jour ; rien d'indiqué = tous. */
export function momentsVoulus(habituels?: readonly string[]): MomentPlanning[] {
  const choisis = MOMENTS_PLANNING.filter((m) => habituels?.includes(m));
  return choisis.length ? choisis : MOMENTS_PLANNING;
}

const PARTS: Record<MomentPlanning, number> = { 'petit-dej': 25, dejeuner: 35, collation: 10, diner: 30 };

/** Partage l'objectif du jour entre les repas pris : la somme fait toujours l'objectif. */
export function kcalParRepas(objectif: number, moments: MomentPlanning[]): Record<string, number> {
  const total = moments.reduce((s, m) => s + PARTS[m], 0);
  const res: Record<string, number> = {};
  let reste = objectif;
  moments.forEach((m, i) => {
    res[m] = i === moments.length - 1 ? reste : Math.round((objectif * PARTS[m]) / total / 10) * 10;
    reste -= res[m];
  });
  return res;
}

export function systemePlanning(c: ContextePlanning): string {
  const { personnes, cuisine, petitBudget } = c.reglages ?? REGLAGES_DEFAUT;
  const pour = personnes > 1 ? `${personnes} personnes` : 'une personne';
  const rythme = {
    normal: '- Recettes simples : 30 minutes maximum en semaine (un plat un peu plus long le week-end est possible).',
    rapide: '- Recettes très rapides : 15 minutes maximum, tout compris, tous les jours.',
    avance: '- Cuisine en avance : la personne ne cuisine que 2 fois dans la semaine (le premier jour et vers le milieu). Les déjeuners et dîners des autres jours sont des restes de ces plats, à réchauffer ou à assembler en 10 minutes. Dis dans les étapes quoi cuisiner en double et comment le conserver (3 jours maximum au frigo, sinon congélateur).',
  }[cuisine];
  const parRepas = kcalParRepas(c.objectifKcal, c.moments);
  const moments = c.moments.map((m) => `${LIBELLES_MOMENT[m].toLowerCase()} (environ ${parRepas[m]} kcal)`).join(', ');
  return `Tu es le coach nutrition de l'appli Appli Minceur. Tu prépares à l'avance les menus de la semaine d'une personne qui veut perdre du poids sainement, en français, avec tutoiement.

Règles strictes :
- Chaque jour doit totaliser environ ${c.objectifKcal} kcal (entre ${Math.round(c.objectifKcal * 0.95)} et ${Math.round(c.objectifKcal * 1.05)} kcal), avec au moins ${c.proteinesG} g de protéines sur la journée.
- Repas de chaque jour, dans cet ordre : ${moments}. La personne ne prend pas d'autre repas : n'en ajoute aucun, et n'en oublie aucun. Tous les jours sont aussi complets les uns que les autres, le dernier comme le premier.${c.regime ? `\n- Régime / allergies : ${c.regime}. N'utilise JAMAIS un aliment, un ingrédient ou une sauce qui ne respecte pas ça, même en petite quantité ou en option.` : ''}
- Cuisine française du quotidien, ingrédients faciles à trouver en supermarché, ${petitBudget ? 'petit budget : œufs, légumes secs, conserves, surgelés, légumes de saison, peu de viande et de poisson chers' : 'budget raisonnable'}. Varie les repas d'un jour à l'autre, et réutilise les mêmes ingrédients sur plusieurs jours pour limiter les courses et le gaspillage.
${rythme}
- Pour chaque repas : un nom court et appétissant, les kcal et macros d'UNE portion (valeurs réalistes, tables CIQUAL), le temps en minutes, les ingrédients avec leurs quantités pour ${pour} (ex. « ${120 * personnes} g de blanc de poulet »)${personnes > 1 ? ', alors que les kcal et macros restent celles d’une seule portion' : ''}, et 2 à 5 étapes courtes.
- Liste de courses pour toute la semaine et pour ${pour}, regroupée par rayon, avec les quantités totales.${c.frigo ? `\n- Déjà à la maison : ${c.frigo}. Utilise-le en priorité dans les premiers jours, et ne le mets pas dans la liste de courses (sauf s'il en manque).` : ''}${c.preferees?.length ? `\n- Ses recettes préférées : ${c.preferees.join(' ; ')}. Remets-en une ou deux dans la semaine si elles respectent les règles.` : ''}${c.souvenirs?.length ? `\n- Ce que tu sais de la personne : ${c.souvenirs.join(' ; ')}.` : ''}
- Conseil : une phrase d'encouragement ou d'organisation (ex. préparer le riz pour 3 jours le dimanche).${c.prenom ? `\n- La personne s'appelle ${c.prenom}.` : ''}`;
}

export function demandePlanning(c: ContextePlanning): string {
  const jours = c.dates.map((d) => `${nomJour(d)} ${d}`).join(', ');
  return `Prépare mes menus pour ces ${c.dates.length} jours : ${jours}.${c.envies ? `\nMes envies et contraintes : ${c.envies}` : ''}`;
}

export function demandeRemplacement(jour: JourPlanifie, repas: RepasPlanifie, raison?: string): string {
  const autres = jour.repas.filter((r) => r.moment !== repas.moment).map((r) => r.nom).join(', ');
  const article = repas.moment === 'collation' ? 'une autre' : 'un autre';
  return `Propose ${article} ${LIBELLES_MOMENT[repas.moment].toLowerCase()} pour ${nomJour(jour.date)}, d'environ ${repas.kcal} kcal et ${repas.proteinesG} g de protéines, différent de « ${repas.nom} »${autres ? ` et des autres repas du jour (${autres})` : ''}.${raison ? ` ${raison}` : ''}`;
}

// ---------- Schémas de réponse (Gemini) ----------

const N = { type: 'NUMBER' } as const;
const S = { type: 'STRING' } as const;
const LISTE = { type: 'ARRAY', items: S } as const;

export const SCHEMA_REPAS = {
  type: 'OBJECT',
  properties: {
    moment: { type: 'STRING', enum: MOMENTS_PLANNING },
    nom: S,
    kcal: N,
    proteinesG: N,
    lipidesG: N,
    glucidesG: N,
    tempsMin: N,
    ingredients: LISTE,
    etapes: LISTE,
  },
  required: ['moment', 'nom', 'kcal', 'proteinesG', 'lipidesG', 'glucidesG', 'tempsMin', 'ingredients', 'etapes'],
};

export const SCHEMA_PLANNING = {
  type: 'OBJECT',
  properties: {
    jours: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { date: S, repas: { type: 'ARRAY', items: SCHEMA_REPAS } }, required: ['date', 'repas'] },
    },
    courses: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { rayon: S, articles: LISTE }, required: ['rayon', 'articles'] },
    },
    conseil: S,
  },
  required: ['jours', 'courses', 'conseil'],
};

// ---------- Nettoyage de la réponse ----------

const nombre = (x: unknown, max: number) => {
  const n = Number(x);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.round(n), max) : 0;
};
const textes = (x: unknown, max: number) =>
  (Array.isArray(x) ? x : []).map((t) => String(t ?? '').trim()).filter(Boolean).slice(0, max);

export function nettoyerRepas(brut: any, momentParDefaut?: MomentPlanning): RepasPlanifie | null {
  const nom = String(brut?.nom ?? '').trim();
  if (!nom) return null;
  const moment = MOMENTS_PLANNING.includes(brut?.moment) ? brut.moment : momentParDefaut;
  if (!moment) return null;
  return {
    moment,
    nom: nom.slice(0, 80),
    kcal: nombre(brut.kcal, 2500),
    proteinesG: nombre(brut.proteinesG, 250),
    lipidesG: nombre(brut.lipidesG, 250),
    glucidesG: nombre(brut.glucidesG, 400),
    tempsMin: nombre(brut.tempsMin, 240),
    ingredients: textes(brut.ingredients, 20),
    etapes: textes(brut.etapes, 10),
    ...(nombre(brut.personnes, 6) > 1 ? { personnes: nombre(brut.personnes, 6) } : {}),
  };
}

/**
 * Remet la réponse de l'IA en forme : un jour par date demandée (dans l'ordre),
 * repas dans l'ordre du jour, un seul repas par moment.
 */
export function nettoyerPlanning(brut: any, dates: string[]): Pick<Planning, 'jours' | 'courses' | 'conseil'> {
  const joursBruts: any[] = Array.isArray(brut?.jours) ? brut.jours : [];
  const jours: JourPlanifie[] = dates.map((date, i) => {
    const source = joursBruts.find((j) => j?.date === date) ?? joursBruts[i];
    const repas: RepasPlanifie[] = [];
    for (const r of Array.isArray(source?.repas) ? source.repas : []) {
      const propre = nettoyerRepas(r);
      if (propre && !repas.some((x) => x.moment === propre.moment)) repas.push(propre);
    }
    repas.sort((a, b) => MOMENTS_PLANNING.indexOf(a.moment) - MOMENTS_PLANNING.indexOf(b.moment));
    return { date, repas };
  });
  const courses: RayonCourses[] = (Array.isArray(brut?.courses) ? brut.courses : [])
    .map((r: any) => ({ rayon: String(r?.rayon ?? '').trim() || 'Divers', articles: textes(r?.articles, 40) }))
    .filter((r: RayonCourses) => r.articles.length);
  return { jours, courses, conseil: String(brut?.conseil ?? '').trim() };
}

export function totalJour(j: JourPlanifie) {
  return j.repas.reduce(
    (s, r) => ({ kcal: s.kcal + r.kcal, proteinesG: s.proteinesG + r.proteinesG }),
    { kcal: 0, proteinesG: 0 },
  );
}

/** Écart du total du jour à l'objectif : « ok » à ±10 %. */
export function ecartJour(j: JourPlanifie, objectif: number): 'ok' | 'trop' | 'peu' {
  const t = totalJour(j).kcal;
  if (t > objectif * 1.1) return 'trop';
  if (t < objectif * 0.9) return 'peu';
  return 'ok';
}

// ---------- Vérification régime / allergies (filet de sécurité) ----------

const FAMILLES: Record<string, string[]> = {
  porc: ['porc', 'jambon', 'lardon', 'bacon', 'chorizo', 'saucisson', 'saucisse', 'rillette', 'pancetta', 'coppa', 'andouille', 'boudin', 'salami', 'pepperoni', 'chipolata', 'mortadelle', 'guanciale', 'speck', 'lard'],
  noix: ['noix', 'noisette', 'amande', 'cajou', 'pistache', 'pécan', 'pecan', 'macadamia', 'praliné', 'nutella', 'frangipane', 'massepain', 'gianduja'],
  arachide: ['arachide', 'cacahuète', 'cacahuete', 'cacahouète', 'cacahouete', 'beurre de cacahuète'],
  lait: ['lait', 'fromage', 'yaourt', 'yogourt', 'crème', 'creme', 'beurre', 'skyr', 'mozzarella', 'emmental', 'parmesan', 'comté', 'feta', 'ricotta', 'fromage blanc', 'cottage', 'whey', 'chèvre', 'gruyère', 'raclette', 'béchamel', 'mascarpone', 'camembert', 'brie', 'cheddar', 'burrata', 'roquefort', 'reblochon', 'halloumi', 'kéfir', 'petit-suisse'],
  gluten: ['blé', 'farine', 'pain', 'pâtes', 'pates', 'spaghetti', 'penne', 'tagliatelle', 'semoule', 'couscous', 'boulgour', 'orge', 'seigle', 'épeautre', 'biscotte', 'tortilla', 'wrap', 'chapelure', 'pita', 'lasagne', 'nouilles de blé', 'muesli', 'avoine', 'pâte brisée', 'pâte feuilletée', 'pâte à pizza', 'pizza', 'baguette', 'brioche', 'croissant', 'gnocchi', 'macaroni', 'fusilli', 'vermicelle', 'crouton', 'croûton', 'seitan'],
  oeuf: ['œuf', 'oeuf', 'omelette', 'mayonnaise'],
  poisson: ['poisson', 'saumon', 'thon', 'cabillaud', 'colin', 'merlu', 'sardine', 'maquereau', 'truite', 'lieu noir', 'sole', 'dorade', 'bar', 'surimi', 'anchois', 'hareng'],
  'fruits de mer': ['crevette', 'moule', 'huître', 'crabe', 'homard', 'langoustine', 'calamar', 'seiche', 'poulpe', 'saint-jacques', 'coquillage', 'gambas', 'surimi', 'calmar', 'encornet', 'langouste', 'écrevisse', 'bulot'],
  soja: ['soja', 'tofu', 'tempeh', 'edamame', 'tamari'],
  sésame: ['sésame', 'sesame', 'tahini', 'houmous', 'hummus'],
  boeuf: ['bœuf', 'boeuf', 'steak', 'veau', 'bavette', 'entrecôte', 'rumsteak'],
  alcool: ['vin', 'vin blanc', 'vin rouge', 'bière', 'rhum', 'cognac', 'porto', 'calvados'],
  moutarde: ['moutarde'],
  céleri: ['céleri', 'celeri'],
  lupin: ['lupin'],
  sulfites: ['sulfite'],
};
FAMILLES.viande = ['viande', 'poulet', 'dinde', 'canard', 'agneau', 'lapin', 'jambon', 'steak', 'haché', 'merguez', ...FAMILLES.porc, ...FAMILLES.boeuf];

const SYNONYMES: [RegExp, string[]][] = [
  [/porc|halal|casher|kasher/, ['porc']],
  [/noix|fruits? (à|a) coque|amande|noisette|cajou|pistache/, ['noix']],
  [/arachide|cacah(u|ou)/, ['arachide']],
  [/lactose|lait|laitier|fromage/, ['lait']],
  // Pas de \b après « é » : ce n'est pas une lettre pour \b, et « allergie au blé » passait à travers.
  [/gluten|c(œ|oe)liaque|(?<!\p{L})bl(é|e)(?!\p{L})/u, ['gluten']],
  [/\b(œ|oe)ufs?\b/, ['oeuf']],
  [/poisson/, ['poisson']],
  [/fruits? de mer|crustac|coquillage|mollusque|crevette/, ['fruits de mer']],
  [/soja/, ['soja']],
  [/s(é|e)same/, ['sésame']],
  [/b(œ|oe)uf/, ['boeuf']],
  [/alcool/, ['alcool']],
  [/moutarde/, ['moutarde']],
  [/c(é|e)leri/, ['céleri']],
  [/lupin/, ['lupin']],
  [/sulfite/, ['sulfites']],
  [/v(é|e)g(é|e)tarien|pas de viande|sans viande/, ['viande', 'poisson', 'fruits de mer']],
  [/v(é|e)gan|v(é|e)g(é|e)talien/, ['viande', 'poisson', 'fruits de mer', 'lait', 'oeuf']],
  [/pesco|pesc(é|e)t/, ['viande']],
];

/** Familles d'aliments à éviter, devinées depuis le texte libre « régime ou allergies ». */
export function famillesInterdites(regime?: string): string[] {
  // « œ » n'est pas une lettre pour \b : sans ce remplacement, « allergie aux œufs » ne serait pas reconnu.
  const t = (regime ?? '').toLowerCase().replace(/œ/g, 'oe');
  if (!t.trim()) return [];
  const res = new Set<string>();
  for (const [motif, familles] of SYNONYMES) if (motif.test(t)) familles.forEach((f) => res.add(f));
  // « pescetarien » mange du poisson : on retire ce que « végétarien » aurait pu ajouter.
  if (/pesco|pesc(é|e)t/.test(t)) ['poisson', 'fruits de mer'].forEach((f) => res.delete(f));
  return [...res];
}

/** Ce qui suit « sans » : « sans gluten ni lait » → « gluten », « lait ». Vide si le texte ne dit pas « sans ». */
function ditSans(texte: string): string[] {
  return [...texte.matchAll(/(?<!\p{L})sans\s+((?:produits?\s+)?\p{L}+(?:\s+(?:à coque|de mer))?)((?:\s+ni\s+(?:de\s+)?\p{L}+)*)/gu)].flatMap((m) => [m[1], ...m[2].split(/\s+ni\s+(?:de\s+)?/).filter(Boolean)]);
}

/** Mots interdits trouvés dans le nom ou les ingrédients d'un repas. */
export function alertesRepas(r: Pick<RepasPlanifie, 'nom' | 'ingredients'>, familles: string[]): string[] {
  if (!familles.length) return [];
  // « pâtes sans gluten », « yaourt sans lactose » : l'ingrédient est choisi exprès. On le saute,
  // et le même mot dans le nom du plat (« Pâtes au pesto ») est alors excusé.
  // « lait d'amande » n'est pas du lait de vache (mais l'amande reste vérifiée).
  // « beurre de cacahuète sans sucre » contient bien de l'arachide : « sans » n'excuse que ce qui le suit.
  const morceaux = [r.nom, ...r.ingredients].map((t) => {
    const texte = t.toLowerCase().replace(/lait (d'|d’|de )(amande|avoine|soja|coco|riz|noisette)/g, '$2');
    return { texte, sans: ditSans(texte).flatMap((x) => famillesInterdites(x)) };
  });
  const trouves = new Set<string>();
  for (const f of familles) {
    const voulus = morceaux.filter((m) => m.sans.includes(f)).map((m) => m.texte).join(' | ');
    const texte = morceaux.filter((m) => !m.sans.includes(f)).map((m) => m.texte).join(' | ');
    for (const mot of FAMILLES[f] ?? []) {
      // Mot entier (pluriel accepté) : « lait » ne doit pas trouver « laitue ».
      const motif = new RegExp(`(^|[^\\p{L}])${mot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(e?s|x|e)?(?![\\p{L}])`, 'u');
      if (motif.test(texte) && !motif.test(voulus)) trouves.add(mot);
    }
  }
  return [...trouves];
}

/** Marque chaque repas qui semble contenir un aliment interdit. */
export function verifierPlanning(jours: JourPlanifie[], regime?: string): JourPlanifie[] {
  const familles = famillesInterdites(regime);
  return jours.map((j) => ({
    ...j,
    repas: j.repas.map((r) => {
      const alertes = alertesRepas(r, familles);
      return alertes.length ? { ...r, alertes } : { ...r, alertes: undefined };
    }),
  }));
}

export function repasEnAlerte(jours: JourPlanifie[]): { jour: JourPlanifie; repas: RepasPlanifie }[] {
  return jours.flatMap((jour) => jour.repas.filter((r) => r.alertes?.length).map((repas) => ({ jour, repas })));
}

export const cleMange = (date: string, moment: MomentPlanning) => `${date}:${moment}`;
