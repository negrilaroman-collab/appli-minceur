// Fiche produit à partir d'Open Food Facts (base libre et gratuite, utilisée aussi par Yuka) :
// lecture de la réponse, note « bon / moyen / à éviter », kcal pour une quantité donnée.
// Fichier sans dépendance React Native : testé avec `npm test`.

export type Niveau = 'bas' | 'moyen' | 'eleve';
export type Note = 'bon' | 'moyen' | 'eviter' | 'inconnu';

export interface Produit {
  code: string;
  nom: string;
  marque: string;
  image: string | null;
  /** Pour 100 g (ou 100 ml). */
  kcal100g: number;
  proteines100g: number;
  glucides100g: number;
  lipides100g: number;
  sucres100g: number | null;
  sel100g: number | null;
  graissesSaturees100g: number | null;
  /** Portion indiquée sur l'emballage, si connue. */
  portionG: number | null;
  portionTexte: string | null;
  nutriScore: 'a' | 'b' | 'c' | 'd' | 'e' | null;
  nova: 1 | 2 | 3 | 4 | null;
  /** Codes des additifs, ex. « E330 ». */
  additifs: string[];
  niveaux: { graisses?: Niveau; graissesSaturees?: Niveau; sucres?: Niveau; sel?: Niveau };
  bio: boolean;
  liquide: boolean;
  /** Allergènes et traces déclarés, ex. « milk » (étiquettes Open Food Facts). */
  allergenes: string[];
  traces: string[];
  /** Liste d'ingrédients de l'emballage, vide si inconnue. */
  ingredients: string;
  /** null si la base ne sait pas. */
  vegetarien: boolean | null;
}

/** Produit déjà scanné, avec la dernière quantité mangée. */
export interface ProduitGarde {
  produit: Produit;
  grammes: number;
}

export const MAX_PRODUITS_GARDES = 20;

/** Met le produit en tête de l'historique, sans doublon. */
export function garderProduit(liste: ProduitGarde[], g: ProduitGarde): ProduitGarde[] {
  return [g, ...liste.filter((x) => x.produit.code !== g.produit.code)].slice(0, MAX_PRODUITS_GARDES);
}

/** Relit l'historique d'une sauvegarde : on ne garde que les fiches complètes. */
export function lireProduitsGardes(v: unknown): ProduitGarde[] {
  if (!Array.isArray(v)) return [];
  const nb = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
  const textes = (x: unknown) => Array.isArray(x) && x.every((t) => typeof t === 'string');
  return v
    .filter((g): g is ProduitGarde => {
      const p = g?.produit;
      return (
        !!p && nb(g.grammes) && typeof p.code === 'string' && typeof p.nom === 'string' && typeof p.marque === 'string' && typeof p.ingredients === 'string' &&
        [p.kcal100g, p.proteines100g, p.glucides100g, p.lipides100g].every(nb) && [p.additifs, p.allergenes, p.traces].every(textes) &&
        typeof p.niveaux === 'object' && p.niveaux !== null
      );
    })
    .slice(0, MAX_PRODUITS_GARDES);
}

/** Additifs les plus souvent jugés à risque (liste simplifiée, inspirée des avis de l'ANSES/EFSA et des associations de consommateurs). */
export const ADDITIFS_A_RISQUE: Record<string, string> = {
  E102: 'colorant tartrazine',
  E104: 'colorant jaune de quinoléine',
  E110: 'colorant jaune orangé',
  E122: 'colorant azorubine',
  E124: 'colorant ponceau 4R',
  E129: 'colorant rouge allura',
  E150C: 'caramel ammoniacal',
  E150D: 'caramel au sulfite d’ammonium',
  E171: 'dioxyde de titane',
  E249: 'nitrite de potassium',
  E250: 'nitrite de sodium',
  E251: 'nitrate de sodium',
  E252: 'nitrate de potassium',
  E320: 'BHA (conservateur)',
  E321: 'BHT (conservateur)',
  E407: 'carraghénanes',
  E433: 'polysorbate 80',
  E466: 'carboxyméthylcellulose',
  E621: 'glutamate monosodique',
  E950: 'acésulfame K',
  E951: 'aspartame',
  E955: 'sucralose',
};

const nombre = (v: unknown): number | null => {
  const x = typeof v === 'string' ? Number(v.replace(',', '.')) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(x) && x >= 0 ? x : null;
};

const niveau = (v: unknown): Niveau | undefined => (v === 'low' ? 'bas' : v === 'moderate' ? 'moyen' : v === 'high' ? 'eleve' : undefined);

/** Ne garde que les chiffres d'un code-barres saisi ou lu (EAN-8, EAN-13, UPC). */
export function nettoyerCode(brut: string): string | null {
  const code = brut.replace(/\D/g, '');
  return code.length >= 8 && code.length <= 14 ? code : null;
}

/**
 * Lit la réponse de l'API Open Food Facts (`/api/v2/product/<code>.json`).
 * Renvoie null si le produit n'existe pas ou n'a pas de kcal.
 */
export function lireProduit(code: string, json: unknown): Produit | null {
  const r = json as { status?: number; product?: Record<string, unknown> } | null;
  if (!r || r.status !== 1 || !r.product) return null;
  const p = r.product;
  const n = (p.nutriments ?? {}) as Record<string, unknown>;

  let kcal = nombre(n['energy-kcal_100g']);
  if (kcal === null) {
    const kj = nombre(n['energy-kj_100g']) ?? nombre(n.energy_100g);
    if (kj !== null) kcal = kj / 4.184;
  }
  if (kcal === null) return null;

  const nom = [p.product_name_fr, p.product_name, p.generic_name_fr].find((x) => typeof x === 'string' && x.trim()) as string | undefined;
  const marque = typeof p.brands === 'string' ? p.brands.split(',')[0].trim() : '';
  const grade = typeof p.nutriscore_grade === 'string' ? p.nutriscore_grade.toLowerCase() : '';
  const novaBrut = nombre(p.nova_group);
  const additifs = (Array.isArray(p.additives_tags) ? p.additives_tags : [])
    .filter((t): t is string => typeof t === 'string')
    .map((t) => t.replace(/^[a-z]{2}:/, '').toUpperCase());
  const etiquettes = (v: unknown) => (Array.isArray(v) ? v : []).filter((t): t is string => typeof t === 'string').map((t) => t.replace(/^[a-z]{2}:/, ''));
  const analyse = etiquettes(p.ingredients_analysis_tags);
  // Une liste dans une autre langue ne peut pas être vérifiée : on la dit inconnue plutôt que « rien trouvé ».
  const ingredients = [p.ingredients_text_fr, !p.lang || p.lang === 'fr' ? p.ingredients_text : ''].find((x) => typeof x === 'string' && x.trim()) as string | undefined;
  const lv = (p.nutrient_levels ?? {}) as Record<string, unknown>;
  const labels = Array.isArray(p.labels_tags) ? (p.labels_tags as unknown[]) : [];
  const unite = typeof p.product_quantity_unit === 'string' ? p.product_quantity_unit.toLowerCase() : '';
  const quantite = typeof p.quantity === 'string' ? p.quantity.toLowerCase() : '';
  const portionG = nombre(p.serving_quantity);

  return {
    code,
    nom: nom?.trim() || 'Produit sans nom',
    marque,
    image: typeof p.image_front_small_url === 'string' ? p.image_front_small_url : typeof p.image_front_url === 'string' ? p.image_front_url : null,
    kcal100g: kcal,
    proteines100g: nombre(n.proteins_100g) ?? 0,
    glucides100g: nombre(n.carbohydrates_100g) ?? 0,
    lipides100g: nombre(n.fat_100g) ?? 0,
    sucres100g: nombre(n.sugars_100g),
    sel100g: nombre(n.salt_100g),
    graissesSaturees100g: nombre(n['saturated-fat_100g']),
    portionG: portionG && portionG > 0 && portionG <= 2000 ? portionG : null,
    portionTexte: typeof p.serving_size === 'string' && p.serving_size.trim() ? p.serving_size.trim() : null,
    nutriScore: /^[a-e]$/.test(grade) ? (grade as Produit['nutriScore']) : null,
    nova: novaBrut && novaBrut >= 1 && novaBrut <= 4 ? (Math.round(novaBrut) as Produit['nova']) : null,
    additifs: [...new Set(additifs)],
    niveaux: {
      graisses: niveau(lv.fat),
      graissesSaturees: niveau(lv['saturated-fat']),
      sucres: niveau(lv.sugars),
      sel: niveau(lv.salt),
    },
    bio: labels.some((l) => typeof l === 'string' && /organic|bio/.test(l)),
    liquide: unite === 'ml' || unite === 'cl' || unite === 'l' || /\d\s*(ml|cl|l)\b/.test(quantite),
    allergenes: etiquettes(p.allergens_tags),
    traces: etiquettes(p.traces_tags),
    ingredients: ingredients?.trim() ?? '',
    vegetarien: analyse.includes('vegetarian') ? true : analyse.includes('non-vegetarian') ? false : null,
  };
}

const POINTS_NUTRI = { a: 60, b: 48, c: 33, d: 18, e: 0 } as const;

export interface Evaluation {
  note: Note;
  /** Sur 100, null si pas assez d'infos. */
  score: number | null;
  /** Points positifs et négatifs, en phrases courtes. */
  plus: string[];
  moins: string[];
  additifsRisque: { code: string; nom: string }[];
}

/**
 * Note simple sur 100, à la manière de Yuka : 60 % qualité nutritionnelle (Nutri-Score),
 * 30 % additifs, 10 % transformation (NOVA). Bon ≥ 60, moyen ≥ 35, sinon à éviter.
 */
export function evaluer(p: Produit): Evaluation {
  const plus: string[] = [];
  const moins: string[] = [];
  const additifsRisque = p.additifs.filter((a) => ADDITIFS_A_RISQUE[a]).map((code) => ({ code, nom: ADDITIFS_A_RISQUE[code] }));
  const autres = p.additifs.length - additifsRisque.length;

  if (p.kcal100g <= (p.liquide ? 20 : 150)) plus.push('Peu calorique');
  else if (p.kcal100g >= (p.liquide ? 60 : 400)) moins.push('Très calorique');
  if (p.proteines100g >= 10) plus.push('Riche en protéines');
  if (p.niveaux.sucres === 'eleve') moins.push('Beaucoup de sucre');
  else if (p.niveaux.sucres === 'bas') plus.push('Peu de sucre');
  if (p.niveaux.graissesSaturees === 'eleve') moins.push('Beaucoup de graisses saturées');
  if (p.niveaux.sel === 'eleve') moins.push('Très salé');
  else if (p.niveaux.sel === 'bas' && p.niveaux.sucres !== 'eleve') plus.push('Peu salé');
  const additifsConnus = p.additifs.length > 0 || !!p.ingredients;
  if (additifsConnus && p.additifs.length === 0) plus.push('Sans additif');
  if (additifsRisque.length > 0) moins.push(`${additifsRisque.length} additif${additifsRisque.length > 1 ? 's' : ''} à risque`);
  if (p.nova === 4) moins.push('Ultra-transformé');
  else if (p.nova === 1) plus.push('Pas ou peu transformé');
  if (p.bio) plus.push('Bio');

  if (!p.nutriScore) return { note: 'inconnu', score: null, plus, moins, additifsRisque };

  const pointsAdditifs = !additifsConnus ? 15 : Math.max(0, 30 - 10 * additifsRisque.length - 2 * autres);
  const pointsNova = p.nova === 4 ? 0 : p.nova === 3 ? 5 : p.nova ? 10 : 5;
  let score = POINTS_NUTRI[p.nutriScore] + pointsAdditifs + pointsNova;
  if (p.bio) score += 5;
  score = Math.max(0, Math.min(100, Math.round(score)));
  // Un additif à risque empêche le « bon », comme dans Yuka.
  if (additifsRisque.length > 0) score = Math.min(score, 49);

  const note: Note = score >= 60 ? 'bon' : score >= 35 ? 'moyen' : 'eviter';
  return { note, score, plus, moins, additifsRisque };
}

export interface ResultatQuantite {
  nom: string;
  kcal: number;
  proteinesG: number;
  lipidesG: number;
  glucidesG: number;
}

/** Valeurs pour une quantité en grammes (ou ml), prêtes à ajouter au repas. */
export function pourQuantite(p: Produit, grammes: number): ResultatQuantite {
  const f = Math.max(0, grammes) / 100;
  const nom = p.marque && !p.nom.toLowerCase().includes(p.marque.toLowerCase()) ? `${p.nom} (${p.marque})` : p.nom;
  return {
    nom: `${nom} · ${Math.round(grammes)} ${p.liquide ? 'ml' : 'g'}`,
    kcal: Math.round(p.kcal100g * f),
    proteinesG: Math.round(p.proteines100g * f),
    lipidesG: Math.round(p.lipides100g * f),
    glucidesG: Math.round(p.glucides100g * f),
  };
}

export const TEXTE_NOTE: Record<Note, string> = {
  bon: 'Bon produit',
  moyen: 'Moyen',
  eviter: 'À éviter',
  inconnu: 'Pas assez d’infos',
};
