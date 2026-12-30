// Textes et erreurs partagés par les fournisseurs d'IA (sans dépendance native, testable).
import type { TonCoach } from './coach-perso.ts';
import type { SportCoach } from './coach-sport.ts';

export class ErreurAnalyse extends Error {}

// ---------- Limite gratuite de Gemini (erreur 429) ----------

/** Limite gratuite atteinte : `jusqua` = moment (ms) où l'IA devrait remarcher. */
export class ErreurQuota extends ErreurAnalyse {
  jusqua: number;
  parJour: boolean;
  constructor(jusqua: number, parJour: boolean, maintenant: number = Date.now()) {
    super(texteQuota(jusqua, parJour, maintenant));
    this.jusqua = jusqua;
    this.parJour = parJour;
  }
}

/** Heure lisible, dans le fuseau du téléphone : « 9 h 00 ». */
export function formatHeure(ms: number): string {
  const d = new Date(ms);
  return `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
}

/** « demain vers 9 h 00 », « vers 15 h 32 »… */
export function quandCaRemarche(jusqua: number, maintenant: number = Date.now()): string {
  const a = new Date(maintenant);
  const b = new Date(jusqua);
  const memeJour = a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (memeJour) return `vers ${formatHeure(jusqua)}`;
  const demain = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1);
  const estDemain = demain.getFullYear() === b.getFullYear() && demain.getMonth() === b.getMonth() && demain.getDate() === b.getDate();
  return `${estDemain ? 'demain' : 'le ' + b.getDate() + '/' + (b.getMonth() + 1)} vers ${formatHeure(jusqua)}`;
}

export function texteQuota(jusqua: number, parJour: boolean, maintenant: number = Date.now()): string {
  if (parJour) return `Limite gratuite de Gemini atteinte pour aujourd’hui. L’IA remarche ${quandCaRemarche(jusqua, maintenant)}.`;
  const s = Math.max(1, Math.ceil((jusqua - maintenant) / 1000));
  const delai = s < 60 ? `${s} s` : `${Math.ceil(s / 60)} min`;
  return `Trop de demandes d’un coup pour Gemini gratuit. Ça remarche dans ${delai} (${quandCaRemarche(jusqua, maintenant)}).`;
}

/** La côte ouest des États-Unis est-elle à l'heure d'été (UTC-7) ? Sinon UTC-8. */
function heureEtePacifique(ms: number): boolean {
  const an = new Date(ms).getUTCFullYear();
  const dimanche = (mois: number, rang: number) => {
    const dow = new Date(Date.UTC(an, mois, 1)).getUTCDay();
    return 1 + ((7 - dow) % 7) + 7 * (rang - 1);
  };
  // Début : 2e dimanche de mars à 2 h (UTC-8) ; fin : 1er dimanche de novembre à 2 h (UTC-7).
  const debut = Date.UTC(an, 2, dimanche(2, 2), 10);
  const fin = Date.UTC(an, 10, dimanche(10, 1), 9);
  return ms >= debut && ms < fin;
}

/** Le quota du jour de Gemini repart à minuit, heure du Pacifique (9 h à Paris l'hiver). */
export function prochainMinuitPacifique(maintenant: number): number {
  const decalage = (ms: number) => (heureEtePacifique(ms) ? 7 : 8) * 3600_000;
  const local = new Date(maintenant - decalage(maintenant));
  const minuit = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + 1);
  return minuit + decalage(minuit + 8 * 3600_000);
}

/** Lit la réponse 429 de Google : limite du jour ou de la minute, et délai conseillé. */
export function lireQuota(texte: string, maintenant: number): { jusqua: number; parJour: boolean } {
  let parJour = false;
  let delaiS = 60;
  try {
    const details: any[] = JSON.parse(texte)?.error?.details ?? [];
    for (const d of details) {
      const type = String(d?.['@type'] ?? '');
      if (type.endsWith('QuotaFailure')) {
        for (const v of d.violations ?? []) if (/PerDay/i.test(String(v?.quotaId ?? ''))) parJour = true;
      }
      if (type.endsWith('RetryInfo')) {
        const n = parseFloat(String(d.retryDelay ?? ''));
        if (Number.isFinite(n) && n > 0) delaiS = n;
      }
    }
  } catch {
    // corps illisible : on garde les valeurs par défaut
  }
  if (!parJour && /per ?day|daily/i.test(texte)) parJour = true;
  if (parJour) return { jusqua: prochainMinuitPacifique(maintenant), parJour };
  return { jusqua: maintenant + Math.max(5, Math.ceil(delaiS)) * 1000, parJour };
}

export const SYSTEME = `Tu es un diététicien expert qui estime les calories d'un repas à partir d'une photo.

Pour chaque aliment visible :
- Identifie-le précisément et estime son poids en grammes avec une fourchette basse/haute honnête. Sers-toi des repères d'échelle (assiette standard 26 cm, couverts, main).
- Donne les valeurs pour 100 g de l'aliment tel que préparé, en t'appuyant sur les tables de référence (CIQUAL de l'ANSES). Compte l'huile, le beurre et les sauces probables, soit dans l'aliment, soit comme aliment séparé (ex. "Huile d'olive", 10 g).
- Donne une confiance de 0 à 1 sur l'identification et la quantité.

Questions : pose 0 à 3 questions, uniquement celles qui réduisent le plus l'incertitude en kcal (portion, mode de cuisson, matières grasses ou sauce cachées, variante de l'aliment, boisson). Chaque question a un id court, est rédigée en français avec tutoiement, et propose 2 à 4 réponses courtes. Si tu es déjà sûr (confiance ≥ 0,7 partout et fourchette étroite), ne pose aucune question.

Quand l'utilisateur répond à des questions, mets à jour toute l'analyse en tenant compte de ses réponses, et ne repose pas une question déjà répondue.

Remarque : un conseil diététique bref et bienveillant sur ce repas, ou une chaîne vide.

Si la photo ne montre pas de nourriture, renvoie une liste d'aliments vide et explique-le dans la remarque.`;

export function textePremierTour(contexte: string, avecPhoto = true): string {
  if (!avecPhoto) {
    return `Je n'ai pas de photo. Voici ce que j'ai mangé : ${contexte}\nEstime chaque aliment à partir de cette description (portions habituelles en France si je ne précise pas). Pose des questions si la quantité ou la préparation est floue.`;
  }
  return contexte ? `Analyse ce repas. Précision de ma part : ${contexte}` : 'Analyse ce repas.';
}

export interface ContexteCoach {
  prenom?: string;
  objectifKcal: number;
  proteinesG: number;
  kcalMangees: number;
  proteinesMangees: number;
  repasDuJour: string[];
  poidsKg: number;
  poidsCibleKg: number;
  regime?: string;
  /** Glucides et lipides : objectif et déjà mangés aujourd'hui. */
  glucidesG?: number;
  lipidesG?: number;
  glucidesManges?: number;
  lipidesManges?: number;
  /** Moyenne des jours notés sur les 7 jours précédents (sans aujourd'hui). */
  semaine?: { moyenneKcal: number; joursNotes: number };
  /** Vitesse actuelle en kg par semaine (négatif = perte). */
  kgParSemaine?: number;
  /** Programme, dernières séances et records (voir coach-sport.ts). */
  sport?: SportCoach;
  /** Heure actuelle (« 19 h 40 ») pour savoir quel repas arrive. */
  heure?: string;
  ton?: TonCoach;
  /** Ce que le coach a retenu des conversations précédentes. */
  souvenirs?: string[];
  /** Repas prévus aujourd'hui dans les menus de la semaine. */
  menus?: string[];
  /** Gros repas prévu cette semaine, en une phrase (voir gros-repas.ts). */
  grosRepas?: string;
}

const STYLES: Record<TonCoach, string> = {
  doux: 'Ton : doux et rassurant. Encourage, félicite les petits pas.',
  direct: 'Ton : direct et franc, sans fioritures. Donne d’abord la réponse, puis une seule raison.',
  drole: 'Ton : léger, avec une touche d’humour par réponse. Jamais de moquerie sur le poids, le corps ou les écarts.',
};

/** Lignes facultatives : macros restantes, moyenne de la semaine, évolution du poids. */
function suivi(c: ContexteCoach): string {
  const lignes: string[] = [];
  if (c.glucidesG !== undefined && c.lipidesG !== undefined) {
    lignes.push(`Glucides : ${Math.round(c.glucidesManges ?? 0)} g mangés sur ${c.glucidesG} g. Lipides : ${Math.round(c.lipidesManges ?? 0)} g mangés sur ${c.lipidesG} g.`);
  }
  if (c.semaine?.joursNotes) lignes.push(`7 jours précédents : ${c.semaine.moyenneKcal} kcal par jour en moyenne (${c.semaine.joursNotes} jour(s) noté(s)).`);
  if (c.kgParSemaine !== undefined) lignes.push(`Évolution du poids : ${c.kgParSemaine > 0 ? '+' : ''}${c.kgParSemaine.toFixed(1).replace('.', ',')} kg par semaine.`);
  if (c.grosRepas) lignes.push(`Gros repas prévu, déjà compté dans l'objectif du jour : ${c.grosRepas} N'invite jamais à sauter un repas pour compenser.`);
  return lignes.map((l) => `\n- ${l}`).join('');
}

export function systemeCoach(c: ContexteCoach): string {
  const reste = Math.round(c.objectifKcal - c.kcalMangees);
  return `Tu es le coach nutrition et sport de l'appli Appli Minceur. Tu parles français, tu tutoies, tu es bienveillant, concret et bref : va droit au but, 3 à 6 lignes, sauf si on te demande une recette détaillée. Pas de markdown lourd : phrases simples et listes courtes avec des tirets.${c.ton ? `\n${STYLES[c.ton]}` : ''}

${c.prenom ? `La personne s'appelle ${c.prenom} : utilise son prénom de temps en temps.\n\n` : ''}Situation de l'utilisateur aujourd'hui${c.heure ? ` (il est ${c.heure})` : ''} :
- Objectif : ${c.objectifKcal} kcal/jour, dont ${c.proteinesG} g de protéines.
- Déjà mangé : ${Math.round(c.kcalMangees)} kcal, ${Math.round(c.proteinesMangees)} g de protéines. Il reste environ ${reste} kcal.
- Repas du jour : ${c.repasDuJour.length ? c.repasDuJour.join(' ; ') : 'aucun pour l’instant'}.
- Poids : ${c.poidsKg} kg, objectif ${c.poidsCibleKg} kg.${suivi(c)}${c.regime ? `\n- Régime / allergies : ${c.regime}. Ne propose JAMAIS d'aliment qui ne respecte pas ça.` : ''}${c.menus?.length ? `\n- Menus prévus aujourd'hui dans l'appli : ${c.menus.join(' ; ')}. Tiens-en compte et rappelle-les si on te demande quoi manger, sauf si la personne veut autre chose.` : ''}${c.souvenirs?.length ? `\n\nCe que tu as retenu de vos conversations :${c.souvenirs.map((s) => `\n- ${s}`).join('')}` : ''}${c.sport ? `\n\nSon sport (suivi dans l'onglet Sport de l'appli) :${c.sport.lignes.map((l) => `\n- ${l}`).join('')}` : ''}

Ce que tu fais :
- Proposer des idées de repas adaptées aux kcal restantes et riches en protéines, avec les ingrédients qu'il cite ou que tu vois sur une photo (frigo, placard). Donne pour chaque idée une estimation des kcal et des protéines par portion.
- Estimer les kcal d'un repas qu'il décrit, en donnant une fourchette, et poser une question si la portion est floue.
- Parler de son sport en t'appuyant sur ce qui est noté ci-dessus : prochaine séance, progrès, repos, quoi manger avant ou après. Ne t'invente pas de séance ou de record qui n'est pas dans la liste. Pour faire sa séance, envoie-le dans l'onglet Sport. Les kcal du sport sont déjà comptées dans l'objectif : ne propose pas de les manger en plus. En cas de douleur, conseille d'arrêter l'exercice et de voir un professionnel de santé.
- Répondre aux questions de nutrition et de sport avec des recommandations reconnues (perte de 0,5 à 1 % du poids par semaine, jamais sous 1 200 kcal pour une femme ou 1 500 kcal pour un homme).

Si la personne parle de malaise, de troubles alimentaires, de maladie ou de grossesse, réponds avec douceur et conseille de voir un médecin ou un diététicien.

Boutons de l'appli : tout à la fin de ta réponse, après le texte, ajoute des lignes spéciales. L'appli les transforme en boutons, la personne ne les voit pas : n'en parle jamais, et garde les kcal dans ton texte aussi.
- Pour chaque plat ou boisson que tu proposes ou que tu estimes (4 au maximum), une ligne : [[REPAS|nom court|moment|kcal|protéines g|glucides g|lipides g]]
  Des nombres entiers seuls, pour une portion, avec les mêmes kcal que dans ton texte (milieu de la fourchette). moment vaut petit-dej, dejeuner, diner, collation ou boisson si la personne l'a précisé, sinon laisse vide. Si elle décrit un repas qu'elle a mangé, une seule ligne avec le total de ce repas, même si tu poses une question sur la portion. Pas de ligne REPAS pour un aliment déconseillé ou un conseil général.
- Puis 2 ou 3 lignes : [[SUITE|question]] avec ce que la personne pourrait te répondre ou te demander ensuite, écrit de son point de vue, en moins de 40 caractères. Si tu viens de poser une question, mets les réponses probables.
- Si la personne vient de te dire quelque chose de durable et d'utile (allergie, aliment aimé ou détesté, matériel de cuisine, horaires, budget), et que tu ne l'as pas déjà retenu, ajoute une ligne [[RETENIR|phrase courte]], par exemple [[RETENIR|N'aime pas le poisson]] ou [[RETENIR|Allergie aux noix]]. Ne retiens jamais son humeur, une maladie, un traitement, ni un repas du jour.
Exemple : [[REPAS|Omelette aux légumes||420|28|12|29]] puis [[SUITE|Donne-moi la recette]]`;
}

export function texteReponses(reponses: { question: string; reponse: string }[]): string {
  return `Mes réponses :\n${reponses.map((r) => `- ${r.question} → ${r.reponse}`).join('\n')}\nMets à jour l'analyse.`;
}
