// Séance guidée interrompue (appli fermée, appel…) : on garde la place pour pouvoir la reprendre.
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Lieu, Seance } from './training';

const CLE = 'appli-minceur/seance-en-cours';
const VALABLE_MS = 12 * 3600_000;

export interface SeanceEnCours {
  lancee: { seance: Seance; numero: number; cle: string; lieu: Lieu };
  /** Prochaine série à faire (numéro dans le déroulé), et nombre total. */
  etape: number;
  total: number;
  /** Temps déjà passé sur la séance. */
  faitMs: number;
  le: number; // date de la dernière série (ms)
}

export async function lireSeanceEnCours(): Promise<SeanceEnCours | null> {
  try {
    const s: SeanceEnCours | null = JSON.parse((await AsyncStorage.getItem(CLE)) ?? 'null');
    return s && Date.now() - s.le < VALABLE_MS && s.etape < s.total ? s : null;
  } catch {
    return null;
  }
}

export const garderSeanceEnCours = (s: SeanceEnCours | null): Promise<void> =>
  (s ? AsyncStorage.setItem(CLE, JSON.stringify(s)) : AsyncStorage.removeItem(CLE)).catch(() => {});
