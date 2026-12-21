// Analyse d'une photo de repas avec l'API Gemini (Google), utilisable gratuitement
// avec une clé Google AI Studio (quota gratuit limité par jour).
import { ErreurAnalyse, ErreurQuota, lireQuota, SYSTEME } from './ia-texte.ts';
import { nettoyerAnalyse, type AnalysePhoto } from './photo-logic.ts';

// Modèles principaux, essayés dans l'ordre : si un modèle n'existe pas (404), on passe au suivant.
export const MODELES_GEMINI = ['gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-2.5-flash'];
// Mode secours : modèles « lite », plus légers, avec leur propre quota gratuit.
export const MODELES_SECOURS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite'];

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
const URL = (modele: string, flux = false) => `${BASE}${modele}:${flux ? 'streamGenerateContent?alt=sse' : 'generateContent'}`;

export interface TourGemini {
  role: 'user' | 'model';
  parts: ({ text: string } | { inline_data: { mime_type: string; data: string } })[];
}

const N = { type: 'NUMBER' } as const;
const S = { type: 'STRING' } as const;

export const SCHEMA_GEMINI = {
  type: 'OBJECT',
  properties: {
    aliments: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          nom: S,
          grammes: N,
          grammesMin: N,
          grammesMax: N,
          cuisson: S,
          kcal100g: N,
          proteines100g: N,
          lipides100g: N,
          glucides100g: N,
          confiance: N,
        },
        required: ['nom', 'grammes', 'grammesMin', 'grammesMax', 'cuisson', 'kcal100g', 'proteines100g', 'lipides100g', 'glucides100g', 'confiance'],
      },
    },
    questions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { id: S, question: S, options: { type: 'ARRAY', items: S } },
        required: ['id', 'question', 'options'],
      },
    },
    remarque: S,
  },
  required: ['aliments', 'questions', 'remarque'],
};

export function corpsRequete(historique: TourGemini[]) {
  return {
    system_instruction: { parts: [{ text: SYSTEME }] },
    contents: historique,
    generationConfig: { response_mime_type: 'application/json', response_schema: SCHEMA_GEMINI },
  };
}

/** Extrait le JSON de la réponse Gemini (texte du premier candidat). */
export function lireReponse(json: any): { texte: string; analyse: AnalysePhoto } {
  const candidat = json?.candidates?.[0];
  if (!candidat) {
    const raison = json?.promptFeedback?.blockReason;
    throw new ErreurAnalyse(raison ? 'La photo a été refusée par le service.' : 'Réponse vide, réessaie.');
  }
  if (candidat.finishReason && !['STOP', 'MAX_TOKENS'].includes(candidat.finishReason)) {
    throw new ErreurAnalyse('L’analyse a été interrompue, réessaie.');
  }
  const texte: string = (candidat.content?.parts ?? []).map((p: any) => p.text ?? '').join('');
  let brut: AnalysePhoto;
  try {
    brut = JSON.parse(texte);
  } catch {
    throw new ErreurAnalyse('Réponse illisible, réessaie.');
  }
  return { texte, analyse: nettoyerAnalyse(brut) };
}

/** Erreurs passagères côté Google (surcharge, panne courte) : on réessaie. */
const PASSAGERES = [500, 502, 503, 504, 529];
/** Attente avant chaque nouvel essai sur un même modèle (ms). */
export const DELAIS_REESSAI_MS = [2000];

export type Attente = (ms: number) => Promise<void>;
const dormir: Attente = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Mémoire pendant que l'appli tourne : le dernier modèle qui a répondu (on le réessaie en premier,
 * pour ne pas perdre de temps sur des 404), et les modèles en pause jusqu'à telle heure (429).
 */
const memoire = { prefere: null as string | null, pause: new Map<string, { jusqua: number; parJour: boolean }>() };

export function oublierMemoireGemini() {
  memoire.prefere = null;
  memoire.pause.clear();
}

export interface OptionsAppel {
  /** Réflexion courte : réponse plus rapide (coach). */
  rapide?: boolean;
  /** Reçoit le texte au fur et à mesure (réponse en flux). */
  flux?: (texteJusquIci: string) => void;
  /** Autoriser les modèles « lite » si les principaux sont à court de quota ou surchargés (oui par défaut). */
  secours?: boolean;
  maintenant?: () => number;
}

export interface ResultatAppel {
  json: any;
  modele: string;
  /** Réponse venue d'un modèle « lite » (mode secours). */
  secours: boolean;
  /** Limite gratuite atteinte sur les modèles principaux (même si le secours a répondu). */
  limite?: { jusqua: number; parJour: boolean };
}

/** Réglage de la réflexion : les modèles 3.x prennent un niveau, les 2.5 un budget. */
function reflexion(modele: string): Record<string, unknown> {
  if (modele.startsWith('gemini-2.5')) return { thinkingBudget: 0 };
  return { thinkingLevel: 'low' };
}

function avecReflexion(corps: any, modele: string): any {
  return { ...corps, generationConfig: { ...(corps?.generationConfig ?? {}), thinkingConfig: reflexion(modele) } };
}

/** Décode de l'UTF-8 (sans dépendre de TextDecoder, absent de certains moteurs). */
export function utf8(octets: Uint8Array): string {
  let s = '';
  for (let i = 0; i < octets.length; ) {
    const a = octets[i++];
    let cp = a;
    if (a >= 0xf0) cp = ((a & 7) << 18) | ((octets[i++] & 63) << 12) | ((octets[i++] & 63) << 6) | (octets[i++] & 63);
    else if (a >= 0xe0) cp = ((a & 15) << 12) | ((octets[i++] & 63) << 6) | (octets[i++] & 63);
    else if (a >= 0xc0) cp = ((a & 31) << 6) | (octets[i++] & 63);
    s += String.fromCodePoint(cp);
  }
  return s;
}

/** Lit une réponse en flux (SSE) et la remet sous la forme d'une réponse classique. */
async function lireFlux(rep: Response, surTexte: (t: string) => void): Promise<any> {
  let texte = '';
  let finishReason: string | undefined;
  let promptFeedback: unknown;
  const ligne = (l: string) => {
    if (!l.startsWith('data:')) return;
    let morceau: any;
    try {
      morceau = JSON.parse(l.slice(5).trim());
    } catch {
      return;
    }
    if (morceau?.promptFeedback) promptFeedback = morceau.promptFeedback;
    const c = morceau?.candidates?.[0];
    if (!c) return;
    if (c.finishReason) finishReason = c.finishReason;
    const ajout = (c.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('');
    if (ajout) {
      texte += ajout;
      surTexte(texte);
    }
  };
  const lecteur = (rep.body as any)?.getReader?.();
  if (!lecteur) {
    (await rep.text()).split(/\r?\n/).forEach(ligne);
  } else {
    let reste = new Uint8Array(0);
    for (;;) {
      const { done, value } = await lecteur.read();
      if (done) break;
      const tout = new Uint8Array(reste.length + value.length);
      tout.set(reste);
      tout.set(value, reste.length);
      // On ne découpe qu'aux retours à la ligne : jamais au milieu d'un caractère.
      let debut = 0;
      for (let i = 0; i < tout.length; i++) {
        if (tout[i] === 10) {
          ligne(utf8(tout.subarray(debut, i)).replace(/\r$/, ''));
          debut = i + 1;
        }
      }
      reste = tout.slice(debut);
    }
    if (reste.length) ligne(utf8(reste));
  }
  if (!texte && !finishReason) return { promptFeedback };
  return { candidates: [{ finishReason: finishReason ?? 'STOP', content: { role: 'model', parts: [{ text: texte }] } }], promptFeedback };
}

/**
 * Appelle Gemini et renvoie le détail (modèle utilisé, secours, limite).
 * Si un modèle est absent (404), surchargé (503…) ou à court de quota (429), on réessaie puis on
 * passe au suivant ; en dernier recours, les modèles « lite » (mode secours).
 */
export async function appelerGeminiDetaille(
  apiKey: string,
  corps: unknown,
  fetchFn: typeof fetch = fetch,
  attendre: Attente = dormir,
  options: OptionsAppel = {},
): Promise<ResultatAppel> {
  const maintenant = options.maintenant ?? Date.now;
  const principaux = memoire.prefere && MODELES_GEMINI.includes(memoire.prefere)
    ? [memoire.prefere, ...MODELES_GEMINI.filter((m) => m !== memoire.prefere)]
    : MODELES_GEMINI;
  const liste = options.secours === false ? principaux : [...principaux, ...MODELES_SECOURS];
  let derniere = '';
  let surcharge = false;
  let limite: { jusqua: number; parJour: boolean } | undefined;
  let limiteSecours: { jusqua: number; parJour: boolean } | undefined;
  const noterLimite = (modele: string, l: { jusqua: number; parJour: boolean }) => {
    const estSecours = MODELES_SECOURS.includes(modele);
    const actuelle = estSecours ? limiteSecours : limite;
    // On retient le moment le plus proche où un modèle redevient disponible.
    const garde = !actuelle || l.jusqua < actuelle.jusqua ? l : actuelle;
    if (estSecours) limiteSecours = garde;
    else limite = garde;
  };

  for (const modele of liste) {
    const pause = memoire.pause.get(modele);
    if (pause && pause.jusqua > maintenant()) {
      noterLimite(modele, pause); // déjà à court de quota : on ne perd pas de temps à le redemander
      continue;
    }
    let reflexionActive = !!options.rapide;
    for (let essai = 0; ; essai++) {
      let rep: Response;
      try {
        rep = await fetchFn(URL(modele, !!options.flux), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify(reflexionActive ? avecReflexion(corps, modele) : corps),
        });
      } catch {
        throw new ErreurAnalyse('Pas de connexion internet.');
      }
      if (rep.ok) {
        let json: any;
        try {
          json = options.flux ? await lireFlux(rep, options.flux) : await rep.json();
        } catch {
          throw new ErreurAnalyse('La connexion a coupé pendant la réponse, réessaie.');
        }
        memoire.pause.delete(modele);
        if (!MODELES_SECOURS.includes(modele)) memoire.prefere = modele;
        return { json, modele, secours: MODELES_SECOURS.includes(modele), limite };
      }
      if (rep.status === 400 || rep.status === 401 || rep.status === 403) {
        const txt = await rep.text();
        if (/API key|API_KEY|permission/i.test(txt)) throw new ErreurAnalyse('Clé Gemini refusée : vérifie-la dans l’onglet Profil.');
        if (/location|region|not supported/i.test(txt) && !/thinking/i.test(txt)) throw new ErreurAnalyse('Gemini gratuit n’est pas disponible dans ton pays.');
        if (reflexionActive && /thinking/i.test(txt)) {
          reflexionActive = false; // ce modèle ne connaît pas ce réglage : on réessaie sans
          continue;
        }
        if (rep.status === 400 && MODELES_SECOURS.includes(modele)) break; // un « lite » plus ancien peut refuser : suivant
        throw new ErreurAnalyse(`Requête refusée (${rep.status}).`);
      }
      if (PASSAGERES.includes(rep.status) && essai < DELAIS_REESSAI_MS.length) {
        await attendre(DELAIS_REESSAI_MS[essai]);
        continue; // même modèle, après une petite pause
      }
      if (PASSAGERES.includes(rep.status)) surcharge = true;
      else if (rep.status === 429) {
        const l = lireQuota(await rep.text().catch(() => ''), maintenant());
        memoire.pause.set(modele, l);
        noterLimite(modele, l);
      } else if (rep.status !== 404) throw new ErreurAnalyse(`Erreur du service Gemini (${rep.status}). Réessaie.`);
      derniere = modele;
      break; // modèle suivant
    }
  }
  const pire = limite && limiteSecours ? (limiteSecours.jusqua < limite.jusqua ? limiteSecours : limite) : limite ?? limiteSecours;
  if (pire && (!surcharge || limite)) throw new ErreurQuota(pire.jusqua, pire.parJour, maintenant());
  if (surcharge) throw new ErreurAnalyse('Gemini est surchargé en ce moment (erreur 503, ça ne vient pas de toi). Réessaie dans une minute.');
  throw new ErreurAnalyse(`Aucun modèle Gemini disponible (dernier essayé : ${derniere}).`);
}

/** Appelle Gemini et renvoie le JSON brut de la réponse. */
export async function appelerGemini(
  apiKey: string,
  corps: unknown,
  fetchFn: typeof fetch = fetch,
  attendre: Attente = dormir,
  options: OptionsAppel = {},
): Promise<any> {
  return (await appelerGeminiDetaille(apiKey, corps, fetchFn, attendre, options)).json;
}

export async function analyserGemini(
  apiKey: string,
  historique: TourGemini[],
  fetchFn: typeof fetch = fetch,
  attendre?: Attente,
): Promise<{ analyse: AnalysePhoto; historique: TourGemini[] }> {
  const { texte, analyse } = lireReponse(await appelerGemini(apiKey, corpsRequete(historique), fetchFn, attendre));
  return { analyse, historique: [...historique, { role: 'model', parts: [{ text: texte }] }] };
}

/** Conversation libre (coach) : renvoie le texte de la réponse, et d'où elle vient. */
export async function discuterGeminiDetaille(
  apiKey: string,
  systeme: string,
  historique: TourGemini[],
  fetchFn: typeof fetch = fetch,
  attendre?: Attente,
  options: OptionsAppel = {},
): Promise<Omit<ResultatAppel, 'json'> & { texte: string }> {
  const r = await appelerGeminiDetaille(apiKey, { system_instruction: { parts: [{ text: systeme }] }, contents: historique }, fetchFn, attendre, options);
  const candidat = r.json?.candidates?.[0];
  if (!candidat) throw new ErreurAnalyse('Réponse vide, réessaie.');
  const texte: string = (candidat.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('').trim();
  if (!texte) throw new ErreurAnalyse('Réponse vide, réessaie.');
  return { texte, modele: r.modele, secours: r.secours, limite: r.limite };
}

export async function discuterGemini(
  apiKey: string,
  systeme: string,
  historique: TourGemini[],
  fetchFn: typeof fetch = fetch,
  attendre?: Attente,
  options: OptionsAppel = {},
): Promise<string> {
  return (await discuterGeminiDetaille(apiKey, systeme, historique, fetchFn, attendre, options)).texte;
}

export function premierTourGemini(base64Jpeg: string | null, texte: string): TourGemini {
  const image = base64Jpeg ? [{ inline_data: { mime_type: 'image/jpeg', data: base64Jpeg } }] : [];
  return { role: 'user', parts: [...image, { text: texte }] };
}

/** Petit appel pour vérifier qu'une clé fonctionne. Lève ErreurAnalyse sinon. */
export async function testerCleGemini(apiKey: string, fetchFn: typeof fetch = fetch): Promise<void> {
  await discuterGemini(apiKey, 'Réponds seulement OK.', [{ role: 'user', parts: [{ text: 'Test' }] }], fetchFn);
}
