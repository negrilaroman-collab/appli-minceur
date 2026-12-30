// Mode restaurant : l'IA (Gemini gratuit) conseille quoi commander selon les kcal restantes,
// le régime et les allergies. Logique pure (sans React ni module natif), testable avec node --test.
import { appelerGemini, type TourGemini } from './gemini.ts';
import { ErreurAnalyse } from './ia-texte.ts';
import { alertesRepas, famillesInterdites } from './planning.ts';

export type CategoriePlat = 'conseille' | 'possible' | 'eviter';

export interface PlatConseille {
  nom: string;
  categorie: CategoriePlat;
  kcal: number;
  kcalMin: number;
  kcalMax: number;
  proteinesG: number;
  glucidesG: number;
  lipidesG: number;
  pourquoi: string;
  astuce: string;
  /** Mots du régime ou des allergies trouvés dans le nom ou la description (aide seulement). */
  alertes?: string[];
}

export interface ConseilRestaurant {
  resume: string;
  plats: PlatConseille[];
}

export interface ContexteRestaurant {
  prenom?: string;
  objectifKcal: number;
  kcalMangees: number;
  proteinesG: number;
  proteinesMangees: number;
  regime?: string;
}

export interface DemandeRestaurant {
  /** Nom ou type de restaurant (« McDo », « pizzeria », « japonais »…). */
  lieu: string;
  /** Plats recopiés de la carte, facultatif. */
  carte: string;
  /** Photos de la carte, en JPEG base64. */
  photos: string[];
}

export const MAX_PHOTOS_CARTE = 3;

export const kcalRestantes = (c: ContexteRestaurant) => Math.round(c.objectifKcal - c.kcalMangees);

const N = { type: 'NUMBER' } as const;
const S = { type: 'STRING' } as const;

export const SCHEMA_RESTAURANT = {
  type: 'OBJECT',
  properties: {
    resume: S,
    plats: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          nom: S,
          categorie: { type: 'STRING', enum: ['conseille', 'possible', 'eviter'] },
          kcal: N,
          kcalMin: N,
          kcalMax: N,
          proteinesG: N,
          glucidesG: N,
          lipidesG: N,
          pourquoi: S,
          astuce: S,
        },
        required: ['nom', 'categorie', 'kcal', 'kcalMin', 'kcalMax', 'proteinesG', 'glucidesG', 'lipidesG', 'pourquoi', 'astuce'],
      },
    },
  },
  required: ['resume', 'plats'],
};

export function systemeRestaurant(c: ContexteRestaurant): string {
  const reste = kcalRestantes(c);
  const resteProt = Math.max(0, Math.round(c.proteinesG - c.proteinesMangees));
  return `Tu es le coach nutrition de l'appli Appli Minceur. La personne est au restaurant (ou va y aller) et veut savoir quoi commander pour rester dans son objectif de perte de poids sans se priver. Tu parles français, tu tutoies, tu es bienveillant et concret.

${c.prenom ? `La personne s'appelle ${c.prenom}.\n` : ''}Sa situation aujourd'hui :
- Objectif : ${c.objectifKcal} kcal/jour. Déjà mangé : ${Math.round(c.kcalMangees)} kcal. ${reste > 0 ? `Il lui reste environ ${reste} kcal.` : `Elle a déjà dépassé son objectif de ${-reste} kcal : propose le plus léger possible, sans culpabiliser.`}
- Protéines : il lui en manque environ ${resteProt} g pour la journée.${c.regime ? `\n- Régime / allergies : ${c.regime}. RÈGLE ABSOLUE : ne mets JAMAIS en « conseille » ou « possible » un plat qui ne respecte pas ça. Si un plat de la carte ne le respecte pas, mets-le en « eviter » en le disant clairement. S'il y a un doute (sauce, friture partagée, traces), dis de demander au serveur dans l'astuce.` : ''}

Ce que tu renvoies :
- plats : 2 à 4 plats « conseille » (les meilleurs choix : rentrent dans les kcal restantes, rassasiants, riches en protéines), 0 à 3 « possible » (corrects avec une astuce), et 1 à 3 « eviter » (les pièges classiques de ce restaurant). Si on te donne une carte (texte ou photo), choisis UNIQUEMENT parmi les plats de cette carte, avec leur nom exact. Sinon, propose les plats typiques de ce restaurant ou de ce type de cuisine.
- Pour chaque plat : kcal pour la portion servie en restaurant en France (fourchette basse/haute honnête, en comptant sauces et huile), protéines, glucides et lipides en grammes, « pourquoi » en une phrase courte, et « astuce » en une phrase courte (sauce à part, légumes à la place des frites, demi-portion, pas de pain…) ou une chaîne vide.
- Range les plats « conseille » du meilleur au moins bon. Un menu complet (entrée + plat, ou plat + dessert) peut être proposé comme un seul plat si c'est un bon choix.
- resume : 1 à 2 phrases d'encouragement avec le conseil principal (par exemple boire de l'eau plutôt que du soda, garder le dessert pour une autre fois).

Si les photos ne montrent pas une carte ou des plats, dis-le dans le résumé et propose quand même des choix typiques si un lieu est indiqué, sinon renvoie une liste vide.`;
}

export function texteDemande(d: DemandeRestaurant): string {
  const lieu = d.lieu.trim();
  const carte = d.carte.trim();
  const morceaux = [lieu ? `Je mange ici : ${lieu}.` : 'Je suis au restaurant.'];
  if (carte) morceaux.push(`Voici ce qu'il y a sur la carte :\n${carte}`);
  if (d.photos.length) morceaux.push(d.photos.length > 1 ? `Les ${d.photos.length} photos sont la carte du restaurant.` : 'La photo est la carte du restaurant.');
  morceaux.push('Que me conseilles-tu de commander ?');
  return morceaux.join('\n');
}

export function demandeValide(d: DemandeRestaurant): boolean {
  return d.lieu.trim().length >= 2 || d.carte.trim().length >= 3 || d.photos.length > 0;
}

export function corpsRestaurant(d: DemandeRestaurant, c: ContexteRestaurant) {
  const tour: TourGemini = {
    role: 'user',
    parts: [
      ...d.photos.slice(0, MAX_PHOTOS_CARTE).map((data) => ({ inline_data: { mime_type: 'image/jpeg', data } })),
      { text: texteDemande(d) },
    ],
  };
  return {
    system_instruction: { parts: [{ text: systemeRestaurant(c) }] },
    contents: [tour],
    generationConfig: { response_mime_type: 'application/json', response_schema: SCHEMA_RESTAURANT },
  };
}

const nombre = (x: unknown) => {
  const v = Number(x);
  return Number.isFinite(v) && v > 0 ? Math.round(v) : 0;
};
const texte = (x: unknown) => (typeof x === 'string' ? x.trim() : '');
const ORDRE: Record<CategoriePlat, number> = { conseille: 0, possible: 1, eviter: 2 };

/** Remet la réponse de l'IA d'aplomb : chiffres positifs, fourchette cohérente, catégories connues, ordre. */
export function nettoyerConseil(brut: any, regime?: string): ConseilRestaurant {
  const familles = famillesInterdites(regime);
  const liste: any[] = Array.isArray(brut?.plats) ? brut.plats : [];
  const plats = liste
    .map((p): PlatConseille | null => {
      const nom = texte(p?.nom);
      if (!nom) return null;
      const alertes = alertesRepas({ nom, ingredients: [texte(p?.pourquoi)] }, familles);
      const categorie: CategoriePlat = alertes.length ? 'eviter' : ['conseille', 'possible', 'eviter'].includes(p?.categorie) ? p.categorie : 'possible';
      const kcal = nombre(p?.kcal) || Math.round((nombre(p?.kcalMin) + nombre(p?.kcalMax)) / 2);
      const kcalMin = Math.min(nombre(p?.kcalMin) || kcal, kcal);
      const kcalMax = Math.max(nombre(p?.kcalMax) || kcal, kcal);
      return {
        nom,
        categorie,
        kcal,
        kcalMin,
        kcalMax,
        proteinesG: nombre(p?.proteinesG),
        glucidesG: nombre(p?.glucidesG),
        lipidesG: nombre(p?.lipidesG),
        pourquoi: texte(p?.pourquoi),
        astuce: texte(p?.astuce),
        ...(alertes.length ? { alertes } : {}),
      };
    })
    .filter((p): p is PlatConseille => p !== null)
    .map((p, i) => ({ p, i }))
    .sort((a, b) => ORDRE[a.p.categorie] - ORDRE[b.p.categorie] || a.i - b.i)
    .map(({ p }) => p)
    .slice(0, 10);
  return { resume: texte(brut?.resume), plats };
}

/** Écart entre le plat et les kcal restantes : négatif = il en reste après le plat. */
export function depassement(plat: PlatConseille, reste: number): number {
  return Math.round(plat.kcal - reste);
}

export type Portion = 1 | 0.75 | 0.5;

/** Valeurs à noter dans le journal pour la part mangée. */
export function pourJournal(plat: PlatConseille, portion: Portion) {
  const r = (x: number) => Math.round(x * portion);
  const suffixe = portion === 1 ? '' : portion === 0.5 ? ' (moitié)' : ' (3/4)';
  return {
    nom: `${plat.nom}${suffixe}`,
    kcal: r(plat.kcal),
    proteinesG: r(plat.proteinesG),
    glucidesG: r(plat.glucidesG),
    lipidesG: r(plat.lipidesG),
  };
}

export async function demanderConseilRestaurant(
  cle: string,
  d: DemandeRestaurant,
  c: ContexteRestaurant,
  fetchFn: typeof fetch = fetch,
): Promise<ConseilRestaurant> {
  const json = await appelerGemini(cle, corpsRestaurant(d, c), fetchFn);
  const candidat = json?.candidates?.[0];
  if (!candidat) throw new ErreurAnalyse(json?.promptFeedback?.blockReason ? 'La photo a été refusée par le service.' : 'Réponse vide, réessaie.');
  const brut: string = (candidat.content?.parts ?? []).map((p: any) => p.text ?? '').join('');
  try {
    return nettoyerConseil(JSON.parse(brut), c.regime);
  } catch {
    throw new ErreurAnalyse('Réponse illisible, réessaie.');
  }
}
