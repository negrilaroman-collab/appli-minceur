// Appels à Gemini (gratuit) pour préparer et retoucher le planning de la semaine.
import { appelerGemini, type Attente } from './gemini.ts';
import { ErreurAnalyse } from './ia-texte.ts';
import {
  demandePlanning,
  demandeRemplacement,
  nettoyerPlanning,
  nettoyerRepas,
  repasEnAlerte,
  SCHEMA_PLANNING,
  SCHEMA_REPAS,
  systemePlanning,
  verifierPlanning,
  type ContextePlanning,
  type JourPlanifie,
  type Planning,
  type RepasPlanifie,
} from './planning.ts';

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

/** Prépare les 7 jours. Les repas qui semblent contenir un aliment interdit sont refaits une fois. */
export async function genererPlanning(
  cle: string,
  c: ContextePlanning,
  creeLe: string,
  fetchFn: typeof fetch = fetch,
  attendre?: Attente,
): Promise<Planning> {
  const brut = lireJson(await appelerGemini(cle, corps(systemePlanning(c), demandePlanning(c), SCHEMA_PLANNING), fetchFn, attendre));
  const propre = nettoyerPlanning(brut, c.dates);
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
  const personnes = c.reglages?.personnes ?? 1;
  jours = jours.map((j) => ({ ...j, repas: j.repas.map((r) => ({ ...r, personnes })) }));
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

export function remplacerDans(jours: JourPlanifie[], date: string, repas: RepasPlanifie): JourPlanifie[] {
  return jours.map((j) => (j.date === date ? { ...j, repas: j.repas.map((r) => (r.moment === repas.moment ? repas : r)) } : j));
}

