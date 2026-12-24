// Verrou de l'appli (Android) : empreinte, visage ou code du téléphone. Rien ne quitte le téléphone.
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export const VERROU_POSSIBLE = Platform.OS === 'android';
const CLE = 'appli-minceur.verrou';

/** Lu de façon synchrone : l'appli doit être cachée dès le premier affichage. */
export function verrouActif(): boolean {
  try {
    return VERROU_POSSIBLE && SecureStore.getItem(CLE) === '1';
  } catch {
    return false;
  }
}

export const definirVerrou = (actif: boolean): void => SecureStore.setItem(CLE, actif ? '1' : '0');

/** « sans-protection » : le téléphone n'a ni empreinte ni code, il ne peut donc rien vérifier. */
export async function verifierIdentite(message: string): Promise<'ok' | 'refuse' | 'sans-protection'> {
  try {
    if ((await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE) return 'sans-protection';
    return (await LocalAuthentication.authenticateAsync({ promptMessage: message, cancelLabel: 'Annuler' })).success ? 'ok' : 'refuse';
  } catch {
    return 'refuse';
  }
}
