// Clé Gemini, gardée sur le téléphone (chiffrée sur Android, voir cle-stockage).
import * as stockage from './cle-stockage';

export const LIEN_CLE_GEMINI = 'https://aistudio.google.com/apikey';
const CLE_STOCKAGE = 'gemini_api_key';

export async function lireCleApi(): Promise<string | null> {
  try {
    return await stockage.lire(CLE_STOCKAGE);
  } catch {
    return null;
  }
}

export async function enregistrerCleApi(cle: string): Promise<void> {
  if (cle.trim()) await stockage.ecrire(CLE_STOCKAGE, cle.trim());
  else await stockage.effacer(CLE_STOCKAGE);
}

export { ErreurAnalyse, ErreurQuota, formatHeure, quandCaRemarche, SYSTEME, textePremierTour, texteReponses } from './ia-texte';
