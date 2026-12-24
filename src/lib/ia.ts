// Point d'entrée unique de l'IA (Gemini, gratuit) : estimation des repas et coach.
import { fetch as fetchExpo } from 'expo/fetch';

import { reponseHorsLigne } from './coach-hors-ligne';
import { avecBalises, lireReponseCoach, texteEnCours, type PlatCoach } from './coach-plats';
import { analyserGemini, discuterGeminiDetaille, premierTourGemini, type TourGemini } from './gemini';
import { ErreurAnalyse, lireCleApi, textePremierTour, texteReponses } from './ia-commun';
import { ErreurQuota, systemeCoach, type ContexteCoach } from './ia-texte';
import type { AnalysePhoto } from './photo-logic';

export { ErreurAnalyse, ErreurQuota, quandCaRemarche } from './ia-commun';

export interface Session {
  cle: string;
  historique: TourGemini[];
}

async function executer(s: Session): Promise<{ analyse: AnalysePhoto; session: Session }> {
  const r = await analyserGemini(s.cle, s.historique);
  return { analyse: r.analyse, session: { ...s, historique: r.historique } };
}

async function cle(): Promise<string> {
  const c = await lireCleApi();
  if (!c) throw new ErreurAnalyse('Ajoute ta clé Gemini gratuite dans l’onglet Profil pour utiliser l’IA.');
  return c;
}

/** Démarre une estimation à partir d'une photo, ou d'une simple description si base64Jpeg est null. */
export async function demarrerAnalyse(base64Jpeg: string | null, contexte: string) {
  const texte = textePremierTour(contexte, base64Jpeg !== null);
  return executer({ cle: await cle(), historique: [premierTourGemini(base64Jpeg, texte)] });
}

export async function repondreQuestions(s: Session, reponses: { question: string; reponse: string }[]) {
  return executer({ ...s, historique: [...s.historique, { role: 'user', parts: [{ text: texteReponses(reponses) }] }] });
}

// ---------- Coach (conversation libre) ----------

export interface MessageCoach {
  role: 'utilisateur' | 'coach';
  texte: string;
  imageBase64?: string;
  /** Plats proposés ou estimés par le coach, à ajouter au journal en un geste. */
  plats?: PlatCoach[];
  /** Questions rapides proposées sous la réponse. */
  suites?: string[];
}

/** D'où vient la réponse du coach : IA normale, IA plus légère (secours) ou sans IA (hors ligne). */
export type ModeCoach = 'normal' | 'secours' | 'hors-ligne';

export interface ReponseCoach {
  texte: string;
  plats: PlatCoach[];
  suites: string[];
  /** Choses à retenir sur la personne. */
  souvenirs: string[];
  mode: ModeCoach;
  /** Limite gratuite atteinte : moment où l'IA complète devrait remarcher. */
  limite?: { jusqua: number; parJour: boolean };
}

/** Nombre de messages renvoyés à Gemini : assez pour suivre la discussion, sans alourdir la requête. */
export const MESSAGES_ENVOYES = 12;

export async function demanderCoach(
  conversation: MessageCoach[],
  contexte: ContexteCoach,
  surTexte?: (texteJusquIci: string) => void,
): Promise<ReponseCoach> {
  const recents = conversation.slice(-MESSAGES_ENVOYES);
  // On ne renvoie que la photo la plus récente, pour limiter la taille des requêtes.
  const avecPhoto = recents.map((m) => !!m.imageBase64).lastIndexOf(true);
  const historique: TourGemini[] = recents.map((m, i) =>
    m.role === 'coach'
      ? { role: 'model', parts: [{ text: avecBalises(m) }] }
      : premierTourGemini(i === avecPhoto ? m.imageBase64 ?? null : null, m.texte || 'Que me conseilles-tu avec ça ?'),
  );
  const cleApi = await cle();
  try {
    const r = await discuterGeminiDetaille(cleApi, systemeCoach(contexte), nettoyerHistorique(historique), fetchExpo as unknown as typeof fetch, undefined, {
      rapide: true,
      flux: surTexte && ((brut) => surTexte(texteEnCours(brut))),
    });
    const lue = lireReponseCoach(r.texte);
    if (!lue.texte && !lue.plats.length) throw new ErreurAnalyse('Réponse vide, réessaie.');
    return { ...lue, texte: lue.texte || 'Voilà mon estimation :', mode: r.secours ? 'secours' : 'normal', limite: r.limite };
  } catch (e) {
    // Plus d'IA du tout (quota, surcharge, pas d'internet) : réponse simple calculée sur le téléphone.
    const derniere = [...conversation].reverse().find((m) => m.role === 'utilisateur')?.texte ?? '';
    const passager = e instanceof ErreurQuota || (e instanceof ErreurAnalyse && /surchargé|connexion|internet/i.test(e.message));
    if (!passager) throw e;
    // La limite est déjà annoncée par le bandeau du coach ; les autres raisons sont rappelées ici.
    const pourquoi = e instanceof ErreurQuota ? '' : `\n\n(${(e as Error).message})`;
    return {
      ...lireReponseCoach(reponseHorsLigne(derniere, contexte) + pourquoi),
      mode: 'hors-ligne',
      limite: e instanceof ErreurQuota ? { jusqua: e.jusqua, parJour: e.parJour } : undefined,
    };
  }
}

export { testerCleGemini } from './gemini';

/** Gemini attend des tours qui alternent et commencent par l'utilisateur : on fusionne et on coupe si besoin. */
export function nettoyerHistorique(h: TourGemini[]): TourGemini[] {
  const fusion: TourGemini[] = [];
  for (const t of h) {
    const dernier = fusion[fusion.length - 1];
    if (dernier && dernier.role === t.role) fusion[fusion.length - 1] = { role: t.role, parts: [...dernier.parts, ...t.parts] };
    else fusion.push(t);
  }
  while (fusion.length && fusion[0].role !== 'user') fusion.shift();
  return fusion;
}
