// Appels à Gemini (gratuit) pour préparer et retoucher le planning de la semaine.
import { appelerGemini, type Attente } from './gemini.ts';
import { ErreurAnalyse } from './ia-texte.ts';
import {
  demandePlanning,
  demandeRemplacement,
  jourVoulu,
  MOMENTS_PLANNING,
  nettoyerPlanning,
  nettoyerRepas,
  repasEnAlerte,
  SCHEMA_PLANNING,
  SCHEMA_REPAS,
  systemePlanning,
  totalJour,
  verifierPlanning,
  type ContextePlanning,
  type JourPlanifie,
  type Planning,
  type RepasPlanifie,
} from './planning.ts';
import { ajusterArticle, ajusterJour, FACTEUR_MAX, FACTEUR_MIN, TOLERANCE } from './portions.ts';

function texteReponse(json: any): string {
  const candidat = json?.candidates?.[0];
  if (!candidat) throw new ErreurAnalyse('Réponse vide, réessaie.');
  if (candidat.finishReason === 'MAX_TOKENS') throw new ErreurAnalyse('Le menu était trop long pour l’IA, réessaie.');
  if (candidat.finishReason && candidat.finishReason !== 'STOP') throw new ErreurAnalyse('La préparation a été interrompue, réessaie.');
  return (candidat.content?.parts ?? []).map((p: any) => p.text ?? '').join('');
}

function lireJson(json: any): any {
  try {
    return JSON.parse(texteReponse(json));
  } catch (e) {
    if (e instanceof ErreurAnalyse) throw e;
    throw new ErreurAnalyse('Réponse illisible, réessaie.');
  }
}

const corps = (systeme: string, demande: string, schema: unknown) => ({
  system_instruction: { parts: [{ text: systeme }] },
  contents: [{ role: 'user', parts: [{ text: demande }] }],
  generationConfig: { response_mime_type: 'application/json', response_schema: schema, maxOutputTokens: 32000 },
});

/** Enlève les repas que la personne ne prend pas. */
const garderMoments = (j: JourPlanifie, c: ContextePlanning): JourPlanifie => ({ ...j, repas: j.repas.filter((r) => jourVoulu(c, j.date).moments.includes(r.moment)) });

/** Un repas manque, ou le jour est trop loin de l'objectif pour être rattrapé par les portions. */
function aRefaire(j: JourPlanifie, c: ContextePlanning): boolean {
  const kcal = totalJour(j).kcal;
  const voulu = jourVoulu(c, j.date);
  return j.repas.length < voulu.moments.length || kcal * FACTEUR_MAX < voulu.kcal || kcal * FACTEUR_MIN > voulu.kcal;
}

/** L'IA bâcle parfois la fin de la semaine : on redemande ces jours-là, tous en une seule fois. */
async function completer(cle: string, c: ContextePlanning, jours: JourPlanifie[], fetchFn: typeof fetch, attendre?: Attente): Promise<JourPlanifie[]> {
  const dates = jours.filter((j) => aRefaire(j, c)).map((j) => j.date);
  if (!dates.length || dates.length === jours.length) return jours;
  try {
    const seconde = { ...c, dates, frigo: undefined };
    const brut = lireJson(await appelerGemini(cle, corps(systemePlanning(seconde), demandePlanning(seconde), SCHEMA_PLANNING), fetchFn, attendre));
    const refaits = nettoyerPlanning(brut, dates).jours.map((j) => garderMoments(j, c));
    return jours.map((j) => {
      const nouveau = refaits.find((x) => x.date === j.date);
      return nouveau && !aRefaire(nouveau, c) ? { ...nouveau, repas: nouveau.repas.map((r) => ({ ...r, remplace: true })) } : j;
    });
  } catch {
    return jours; // on garde la première réponse, l'écran signale les jours incomplets
  }
}

/** Prépare les 7 jours. Les repas qui semblent contenir un aliment interdit sont refaits une fois. */
export async function genererPlanning(
  cle: string,
  semaine: ContextePlanning,
  creeLe: string,
  fetchFn: typeof fetch = fetch,
  attendre?: Attente,
): Promise<Planning> {
  // Un jour où le seul repas est un gros repas : rien à demander à l'IA.
  const c = { ...semaine, dates: semaine.dates.filter((d) => jourVoulu(semaine, d).moments.length) };
  if (!c.dates.length) throw new ErreurAnalyse('Tous tes repas de la semaine sont déjà prévus ailleurs.');
  const brut = lireJson(await appelerGemini(cle, corps(systemePlanning(c), demandePlanning(c), SCHEMA_PLANNING), fetchFn, attendre));
  const propre = nettoyerPlanning(brut, c.dates);
  propre.jours = await completer(cle, c, propre.jours.map((j) => garderMoments(j, c)), fetchFn, attendre);
  if (propre.jours.some((j) => j.repas.length === 0)) throw new ErreurAnalyse('Le menu reçu est incomplet, réessaie.');
  let jours = verifierPlanning(propre.jours, c.regime);

  // Filet de sécurité : on redemande les repas suspects (au plus 4, pour rester dans le quota gratuit).
  for (const { jour, repas } of repasEnAlerte(jours).slice(0, 4)) {
    try {
      const nouveau = await remplacerRepas(cle, c, jour, repas, fetchFn, attendre);
      jours = remplacerDans(jours, jour.date, nouveau);
    } catch {
      // On garde le repas avec son avertissement visible.
    }
  }
  // Les portions finissent le travail : chaque jour arrive à l'objectif, le dernier comme le premier.
  const kcalSemaine = (l: JourPlanifie[]) => l.reduce((s, j) => s + totalJour(j).kcal, 0);
  const avant = kcalSemaine(jours);
  jours = jours.map((j) => ajusterJour(j, jourVoulu(c, j.date).kcal));
  const facteur = avant ? kcalSemaine(jours) / avant : 1;
  // La liste de courses suit quand les portions grandissent, pour qu'il n'en manque pas.
  if (facteur > 1 + TOLERANCE) propre.courses = propre.courses.map((r) => ({ ...r, articles: r.articles.map((a) => ajusterArticle(a, facteur)) }));
  const personnes = c.reglages?.personnes ?? 1;
  jours = semaine.dates.map((date) => ({ date, repas: (jours.find((j) => j.date === date)?.repas ?? []).map((r) => ({ ...r, personnes })) }));
  return { creeLe, objectifKcal: c.objectifKcal, regime: c.regime, envies: c.envies, reglages: c.reglages, ...propre, jours, manges: [] };
}

/** Demande un autre repas pour le même moment de la journée. `voulu` : ce que la personne cherche (« plus rapide »…). */
export async function remplacerRepas(
  cle: string,
  c: ContextePlanning,
  jour: JourPlanifie,
  repas: RepasPlanifie,
  fetchFn: typeof fetch = fetch,
  attendre?: Attente,
  voulu?: string,
): Promise<RepasPlanifie> {
  const alerte = repas.alertes?.length ? `Attention : le précédent contenait ${repas.alertes.join(', ')}, ce qui est interdit.` : '';
  const raison = [voulu, alerte].filter(Boolean).join(' ') || undefined;
  const brut = lireJson(
    await appelerGemini(cle, corps(systemePlanning(c), demandeRemplacement(jour, repas, raison), SCHEMA_REPAS), fetchFn, attendre),
  );
  const nouveau = nettoyerRepas(brut, repas.moment);
  if (!nouveau) throw new ErreurAnalyse('Réponse illisible, réessaie.');
  const propre = { ...nouveau, moment: repas.moment, personnes: c.reglages?.personnes ?? 1, remplace: true };
  const [verifie] = verifierPlanning([{ date: jour.date, repas: [propre] }], c.regime)[0].repas;
  return verifie;
}

/** Met ce repas à la place de celui du même moment, ou l'ajoute s'il n'y en avait pas. */
export function remplacerDans(jours: JourPlanifie[], date: string, repas: RepasPlanifie): JourPlanifie[] {
  const ordre = (r: RepasPlanifie) => MOMENTS_PLANNING.indexOf(r.moment);
  return jours.map((j) => (j.date === date ? { ...j, repas: [...j.repas.filter((r) => r.moment !== repas.moment), repas].sort((a, b) => ordre(a) - ordre(b)) } : j));
}

