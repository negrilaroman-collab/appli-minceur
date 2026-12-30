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

/** Un jour qui sort de l'ordinaire : objectif différent, ou repas laissé libre (voir menus-gros-repas.ts). */
export interface JourPourIA {
  kcal: number;
  moments: MomentPlanning[];
  grosRepas?: MomentPlanning;
}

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
  /** Date → jour qui sort de l'ordinaire. */
  parJour?: Record<string, JourPourIA>;
}

/** Ce que les menus doivent apporter ce jour-là, et pour quels repas. */
export const jourVoulu = (c: ContextePlanning, date: string): JourPourIA => c.parJour?.[date] ?? { kcal: c.objectifKcal, moments: c.moments };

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

const listeMoments = (kcal: number, moments: MomentPlanning[]) => {
  const parRepas = kcalParRepas(kcal, moments);
  return moments.map((m) => `${LIBELLES_MOMENT[m].toLowerCase()} (environ ${parRepas[m]} kcal)`).join(', ');
};

/** Consigne pour les jours qui ne suivent pas la règle générale. */
function exceptions(c: ContextePlanning): string {
  const lignes = c.dates.flatMap((d) => {
    const j = c.parJour?.[d];
    if (!j?.moments.length) return [];
    const nom = `${nomJour(d)} ${d}`;
    return j.grosRepas
      ? [`${nom} : la personne mange à l'extérieur ou fait la fête pour le ${LIBELLES_MOMENT[j.grosRepas].toLowerCase()}, ne le prévois pas. Seulement : ${listeMoments(j.kcal, j.moments)}. Le minimum de protéines ne s'applique pas`]
      : [`${nom} : ${j.kcal} kcal au total, soit ${listeMoments(j.kcal, j.moments)}`];
  });
  return lignes.length ? `\n- Exceptions, qui passent avant les deux règles précédentes : ${lignes.join(' ; ')}.` : '';
}

export function systemePlanning(c: ContextePlanning): string {
  const { personnes, cuisine, petitBudget } = c.reglages ?? REGLAGES_DEFAUT;
  const pour = personnes > 1 ? `${personnes} personnes` : 'une personne';
  const rythme = {
    normal: '- Recettes simples : 30 minutes maximum en semaine (un plat un peu plus long le week-end est possible).',
    rapide: '- Recettes très rapides : 15 minutes maximum, tout compris, tous les jours.',
    avance: '- Cuisine en avance : la personne ne cuisine que 2 fois dans la semaine (le premier jour et vers le milieu). Les déjeuners et dîners des autres jours sont des restes de ces plats, à réchauffer ou à assembler en 10 minutes. Dis dans les étapes quoi cuisiner en double et comment le conserver (3 jours maximum au frigo, sinon congélateur).',
  }[cuisine];
  const moments = listeMoments(c.objectifKcal, c.moments);
  return `Tu es le coach nutrition de l'appli Appli Minceur. Tu prépares à l'avance les menus de la semaine d'une personne qui veut perdre du poids sainement, en français, avec tutoiement.

Règles strictes :
- Chaque jour doit totaliser environ ${c.objectifKcal} kcal (entre ${Math.round(c.objectifKcal * 0.95)} et ${Math.round(c.objectifKcal * 1.05)} kcal), avec au moins ${c.proteinesG} g de protéines sur la journée.
- Repas de chaque jour, dans cet ordre : ${moments}. La personne ne prend pas d'autre repas : n'en ajoute aucun, et n'en oublie aucun. Tous les jours sont aussi complets les uns que les autres, le dernier comme le premier.${exceptions(c)}${c.regime ? `\n- Régime / allergies : ${c.regime}. N'utilise JAMAIS un aliment, un ingrédient ou une sauce qui ne respecte pas ça, même en petite quantité ou en option.` : ''}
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
  const article = `${repas.moment === 'collation' ? 'une' : 'un'}${repas.nom ? ' autre' : ''}`;
  // Sans nom : rien n'était prévu à ce moment-là.
  const differents = [...(repas.nom ? [`de « ${repas.nom} »`] : []), ...(autres ? [`des autres repas du jour (${autres})`] : [])].join(' et ');
  return `Propose ${article} ${LIBELLES_MOMENT[repas.moment].toLowerCase()} pour ${nomJour(jour.date)}, d'environ ${repas.kcal} kcal et ${repas.proteinesG} g de protéines${differents ? `, différent ${differents}` : ''}.${raison ? ` ${raison}` : ''}`;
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
    const source = joursBruts.find((j) => j?.date === date) ?? (dates.includes(joursBruts[i]?.date) ? undefined : joursBruts[i]);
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
  porc: ['porc', 'jambon', 'lardon', 'bacon', 'chorizo', 'saucisson', 'saucisse', 'rillette', 'pancetta', 'coppa', 'andouille', 'boudin', 'salami', 'pepperoni', 'chipolata', 'mortadelle', 'guanciale', 'speck', 'lard', 'cochon', 'saindoux', 'prosciutto', 'serrano', 'jambonneau', 'andouillette', 'cervelas', 'knack', 'knacki', 'poitrine fumée', 'allumettes fumées', 'échine', 'petit salé', 'rosette', 'porcelet', 'nduja', 'carbonara', 'croque-monsieur', 'quiche lorraine', 'tartiflette', 'charcuterie'],
  noix: ['noix', 'noisette', 'amande', 'cajou', 'pistache', 'pécan', 'pecan', 'macadamia', 'praliné', 'nutella', 'frangipane', 'massepain', 'gianduja', 'pralin', 'praline', 'nougat', 'nougatine', 'calisson', 'amaretti', 'amaretto', 'dukkah', 'baklava', 'macaron', 'financier', 'galette des rois', 'pesto', 'fruits à coque', 'fruit à coque', 'oléagineux', 'pâte à tartiner', 'amandine'],
  arachide: ['arachide', 'cacahuète', 'cacahuete', 'cacahouète', 'cacahouete', 'beurre de cacahuète', 'cacahuette', 'cacahouette', 'peanut', 'satay', 'saté', 'mafé', 'pad thaï'],
  lait: ['lait', 'fromage', 'yaourt', 'yogourt', 'crème', 'creme', 'beurre', 'skyr', 'mozzarella', 'emmental', 'parmesan', 'comté', 'feta', 'ricotta', 'fromage blanc', 'cottage', 'whey', 'chèvre', 'gruyère', 'raclette', 'béchamel', 'mascarpone', 'camembert', 'brie', 'cheddar', 'burrata', 'roquefort', 'reblochon', 'halloumi', 'kéfir', 'petit-suisse', 'gouda', 'edam', 'mimolette', 'cantal', 'saint-nectaire', 'munster', 'gorgonzola', 'pecorino', 'grana padano', 'provolone', 'boursin', 'philadelphia', 'cream cheese', 'cheeseburger', 'saint-môret', 'st môret', 'tomme', 'morbier', 'beaufort', 'faisselle', 'lassi', 'ghee', 'lactosérum', 'caséine', 'babeurre', 'petits-suisse', 'petits suisse', 'petit suisse', 'bleu d\'auvergne', 'fourme', 'mozza', 'emmenthal', 'cancoillotte', 'maroilles', 'époisses', 'paneer', 'labneh', 'fêta', 'parmigiano', 'tzatziki', 'raita', 'panna cotta', 'tiramisu', 'gratin dauphinois', 'quiche', 'tartiflette', 'aligot', 'carbonara', 'pesto', 'milkshake', 'cheesecake', 'flan'],
  gluten: ['blé', 'farine', 'pain', 'pâtes', 'pates', 'spaghetti', 'penne', 'tagliatelle', 'semoule', 'couscous', 'boulgour', 'orge', 'seigle', 'épeautre', 'biscotte', 'tortilla', 'wrap', 'chapelure', 'pita', 'lasagne', 'nouilles de blé', 'muesli', 'avoine', 'pâte brisée', 'pâte feuilletée', 'pâte à pizza', 'pizza', 'baguette', 'brioche', 'croissant', 'gnocchi', 'macaroni', 'fusilli', 'vermicelle', 'crouton', 'croûton', 'seitan', 'froment', 'kamut', 'boulghour', 'bulgur', 'pâte à tarte', 'pâte filo', 'pâte sablée', 'pâte à pain', 'feuille de brick', 'feuilles de brick', 'brick', 'naan', 'bagel', 'focaccia', 'ciabatta', 'fougasse', 'bretzel', 'cracker', 'blini', 'pancake', 'crêpe', 'gaufre', 'cookie', 'biscuit', 'gâteau', 'cake', 'muffin', 'madeleine', 'burger', 'hamburger', 'cheeseburger', 'sandwich', 'croque-monsieur', 'quiche', 'tarte', 'kebab', 'fajitas', 'burrito', 'samoussa', 'ramen', 'udon', 'ravioli', 'tortellini', 'linguine', 'rigatoni', 'farfalle', 'coquillette', 'cannelloni', 'panko', 'panure', 'pané', 'nugget', 'cordon bleu', 'taboulé', 'malt', 'bière', 'sauce soja', 'nouille'],
  oeuf: ['œuf', 'oeuf', 'omelette', 'mayonnaise', 'mayo', 'aïoli', 'béarnaise', 'hollandaise', 'meringue', 'crème anglaise', 'carbonara', 'flan', 'frittata', 'clafoutis', 'pain perdu', 'tortilla espagnole', 'quiche', 'crêpe', 'gaufre', 'pancake', 'brioche', 'tiramisu', 'soufflé', 'macaron', 'chakchouka', 'shakshuka', 'albumine'],
  poisson: ['poisson', 'saumon', 'thon', 'cabillaud', 'colin', 'merlu', 'sardine', 'maquereau', 'truite', 'lieu noir', 'sole', 'dorade', 'bar', 'surimi', 'anchois', 'hareng', 'daurade', 'lieu jaune', 'merlan', 'morue', 'brandade', 'haddock', 'flétan', 'lotte', 'raie', 'rouget', 'espadon', 'tilapia', 'panga', 'sandre', 'brochet', 'églefin', 'limande', 'turbot', 'anguille', 'nuoc-mâm', 'nuoc mam', 'tarama', 'sushi', 'sashimi', 'bouillabaisse', 'tapenade', 'worcestershire', 'fish and chips'],
  'fruits de mer': ['crevette', 'moule', 'huître', 'crabe', 'homard', 'langoustine', 'calamar', 'seiche', 'poulpe', 'saint-jacques', 'coquillage', 'gambas', 'surimi', 'calmar', 'encornet', 'langouste', 'écrevisse', 'bulot', 'huitre', 'fruits de mer', 'crustacé', 'tourteau', 'saint jacques', 'st-jacques', 'st jacques', 'palourde', 'pétoncle', 'bigorneau', 'scampi', 'paella', 'bisque', 'chipiron', 'supion', 'pieuvre'],
  soja: ['soja', 'tofu', 'tempeh', 'edamame', 'tamari', 'miso', 'shoyu', 'teriyaki', 'natto'],
  sésame: ['sésame', 'sesame', 'tahini', 'houmous', 'hummus', 'tahin', 'tahiné', 'houmos', 'hoummous', 'gomasio', 'halva', 'zaatar', 'falafel', 'dukkah'],
  boeuf: ['bœuf', 'boeuf', 'steak', 'veau', 'bavette', 'entrecôte', 'rumsteak', 'rosbif', 'faux-filet', 'onglet', 'bourguignon', 'bolognaise', 'pot-au-feu', 'rumsteck', 'bifteck', 'bresaola', 'pastrami', 'carpaccio'],
  alcool: ['vin', 'vin blanc', 'vin rouge', 'bière', 'rhum', 'cognac', 'porto', 'calvados', 'cidre', 'champagne', 'whisky', 'vodka', 'marsala', 'madère', 'kirsch', 'liqueur', 'armagnac', 'amaretto', 'limoncello', 'saké', 'mirin', 'bourguignon', 'tequila', 'pastis', 'grand marnier'],
  moutarde: ['moutarde', 'vinaigrette', 'mayonnaise'],
  céleri: ['céleri', 'celeri', 'rémoulade'],
  lupin: ['lupin'],
  sulfites: ['sulfite'],
};
FAMILLES.viande = ['viande', 'poulet', 'dinde', 'canard', 'agneau', 'lapin', 'jambon', 'steak', 'merguez', 'escalope', 'volaille', 'poule', 'pintade', 'magret', 'foie gras', 'gésier', 'caille', 'gigot', 'filet mignon', 'kebab', 'kefta', 'nugget', 'cordon bleu', 'hachis parmentier', 'chili con carne', ...FAMILLES.porc, ...FAMILLES.boeuf];

// « sans lactose » contient encore les protéines du lait : il n'excuse que l'intolérance au lactose.
FAMILLES['protéines de lait'] = FAMILLES.lait;
/** Aliments surveillés seuls : « allergie au saumon » ne doit pas interdire tous les poissons. */
const SEULS = ['saumon', 'thon', 'cabillaud', 'crabe', 'homard', 'moule', 'huître', 'calamar', 'tofu', 'poulet', 'volaille', 'dinde', 'agneau', 'canard', 'jambon', 'kiwi', 'fraise', 'banane', 'mangue', 'ananas', 'pêche', 'pomme', 'tomate', 'avocat', 'carotte', 'lentille', 'pois chiche', 'petits pois', 'fève', 'maïs', 'sarrasin', 'ail', 'oignon', 'champignon', 'châtaigne', 'coco', 'muscade', 'pignon', 'seigle', 'orge', 'avoine', 'vin'];
for (const m of SEULS) FAMILLES[m] ??= [m];
const motEntier = (mot: string) => new RegExp(`(^|[^\\p{L}])${mot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(e?s|x|e)?(?![\\p{L}])`, 'u');

const SYNONYMES: [RegExp, string[]][] = [
  [/porc|cochon|charcuterie|hall?[aâ]l|[ck]as?c?h[eè]r|kosher|musulman/, ['porc']],
  [/hall?[aâ]l|musulman/, ['alcool']],
  [/noix(?! de (coco|muscade))|fruits? (à|a) coque|amande|noisette|cajou|pistache|p[ée]can|macadamia/, ['noix']],
  [/arachide|cacah(u|ou)|peanut/, ['arachide']],
  [/lactose/, ['lait']],
  [/lait(?! de coco)|fromage|cas[ée]ine|(?<!\p{L})a?plv(?!\p{L})|yaourt|cr[èe]me|(?<!\p{L})beurre(?! de cacah)|dairy/u, ['lait', 'protéines de lait']],
  // Pas de \b après « é » : ce n'est pas une lettre pour \b, et « allergie au blé » passait à travers.
  [/gluten|c(œ|oe|é|e)liaque|froment|[ée]peautre|(?<!\p{L})bl(é|e)(?!\p{L})/u, ['gluten']],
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
  [/sulfite|dioxyde de soufre|(?<!\p{L})e ?22[0-8]/u, ['sulfites']],
  [/v(é|e)g(é|e)tar|(?<!\p{L})v(é|e)g(é|e)(?!\p{L})|veggie|(pas|plus|aucune|sans|jamais|ni)( de)? viandes?(?!\p{L}| rouge)/u, ['viande', 'poisson', 'fruits de mer']],
  [/v(é|e)gan|v(é|e)g(é|e)tali/, ['viande', 'poisson', 'fruits de mer', 'lait', 'protéines de lait', 'oeuf']],
  [/viande rouge/, ['boeuf', 'agneau']],
  [/pesco|pesc(é|e)t/, ['viande']],
];

/** Familles d'aliments à éviter, devinées depuis le texte libre « régime ou allergies ». */
export function famillesInterdites(regime?: string): string[] {
  // « œ » n'est pas une lettre pour \b : sans ce remplacement, « allergie aux œufs » ne serait pas reconnu.
  const t = (regime ?? '').normalize('NFC').toLowerCase().replace(/œ/g, 'oe');
  if (!t.trim()) return [];
  const res = new Set<string>();
  for (const [motif, familles] of SYNONYMES) if (motif.test(t)) familles.forEach((f) => res.add(f));
  for (const m of SEULS) if (motEntier(m).test(t) && !(m === 'coco' && /noix \(sauf|sauf|hors/.test(t))) res.add(m);
  // « pescetarien » mange du poisson : on retire ce que « végétarien » aurait pu ajouter.
  if (/pesco|pesc(é|e)t/.test(t)) ['poisson', 'fruits de mer'].forEach((f) => res.delete(f));
  return [...res];
}

/** Ce qui suit « sans » : « sans gluten ni lait » → « gluten », « lait ». Vide si le texte ne dit pas « sans ». */
const SANS = /(?<!\p{L})sans\s+(?!lait\s+cru)(?:aucune?\s+)?((?:produits?\s+)?\p{L}+(?:\s+(?:à coque|de mer))?)((?:\s+ni\s+(?:de\s+)?\p{L}+)*)/gu;
// « sans noisettes » ne dit rien des amandes, « sans blé » rien du seigle : seul le nom de toute la famille l'excuse.
const PARTIEL = /^(noix|amande|noisette|cajou|pistache|pécan|bl[ée]|froment|épeautre|fromage|cr[èe]me|beurre|yaourt|crevette|coquillage|crustac|mollusque)/;
function ditSans(texte: string): string[] {
  return [...texte.matchAll(SANS)].flatMap((m) => [m[1], ...m[2].split(/\s+ni\s+(?:de\s+)?/).filter(Boolean)]).filter((x) => !PARTIEL.test(x));
}

/** Faux amis : le mot interdit n'est là que par le nom (« noix de coco », « haricots beurre »). */
const VEGETAL = "(?:végéta\\p{L}+|v[ée]gan\\p{L}*|veggie|(?:de|au) (?:soja|tofu|lentilles|pois chiches|seitan))";
const SANS_DANGER: [RegExp, string][] = [
  [/noix de (coco|muscade|veau|bœuf|boeuf|porc|jambon|beurre|(?:saint|st)[- ]jacques)/g, '$1'],
  [/noisettes? de beurre|beurre noisette/g, 'beurre'],
  [/pommes? noisettes?/g, 'pomme de terre'],
  [/lait (?:d'|de |au )?(amande|avoine|soja|coco|riz|noisette|végétal)/g, '$1'],
  [/(?:crème|yaourt|beurre) (?:d'|de |au |à la )(amande|avoine|soja|coco|riz|noisette|cajou|marron|cacao|karité|sésame)/gu, '$1'],
  [/(?:yaourt|fromage) (?:végétal|vegan|végane)/g, 'végétal'],
  [/haricots? beurre/g, 'haricots'],
  [/(?:farines?|pains?|semoules?|pâtes?|tortillas?|vermicelles?|nouilles?|galettes?) (?:d'|de )(riz|maïs|lentilles|pois chiches?|coco|châtaigne|quinoa|soja|amande)/g, '$1'],
  [/farine de sarrasin/g, 'sarrasin'],
  [/courges? spaghettis?|(?:spaghettis?|tagliatelles?|lasagnes?) de courgettes?/g, 'courge'],
  [/tortilla espagnole/g, 'omelette'],
  [/vinaigre (?:de vin|de cidre|d'alcool)/g, 'vinaigre'],
  [/(?:jambon|lardons?|allumettes|bacon|rillettes) de (dinde|volaille|poulet|bœuf|boeuf|canard|thon|saumon)/g, '$1'],
  [new RegExp(`(?:steaks?|escalopes?|saucisses?|jambon|lardons?|bacon|nuggets?|bolognaise|kebab|merguez|chipolatas?|kefta|burgers?) (?:hachés? )?(${VEGETAL})`, 'gu'), '$1'],
  [/steaks? de (thon|saumon|dinde)/g, '$1'],
  [/moules? à (?:gâteau|cake|tarte|manqué)/g, 'plat'],
];

/** Mots interdits trouvés dans le nom ou les ingrédients d'un repas. */
export function alertesRepas(r: Pick<RepasPlanifie, 'nom' | 'ingredients'>, familles: string[]): string[] {
  if (!familles.length) return [];
  // « pâtes sans gluten », « yaourt sans lactose » : l'ingrédient est choisi exprès. On le saute,
  // et le même mot dans le nom du plat (« Pâtes au pesto ») est alors excusé.
  // « lait d'amande » n'est pas du lait de vache (mais l'amande reste vérifiée).
  // « beurre de cacahuète sans sucre » contient bien de l'arachide : « sans » n'excuse que ce qui le suit.
  const morceaux = [r.nom, ...r.ingredients].map((t) => {
    const texte = SANS_DANGER.reduce((x, [motif, par]) => x.replace(motif, par), t.normalize('NFC').toLowerCase().replace(/’/g, "'"));
    return { texte: texte.replace(SANS, ' '), sans: ditSans(texte).flatMap((x) => famillesInterdites(x)) };
  });
  const trouves = new Set<string>();
  for (const f of familles) {
    // « pâtes sans gluten » excuse le nom du plat, jamais une autre ligne d'ingrédient (« pain de mie »).
    const voulus = morceaux.some((m) => m.sans.includes(f));
    const texte = morceaux.filter((m, i) => !m.sans.includes(f) && !(i === 0 && voulus)).map((m) => m.texte).join(' | ').replace(f === 'arachide' ? /(?!)/ : /beurre de (?=cacah)/g, '');
    for (const mot of FAMILLES[f] ?? []) {
      // Mot entier (pluriel accepté) : « lait » ne doit pas trouver « laitue ».
      if (motEntier(mot).test(texte)) trouves.add(mot);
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
