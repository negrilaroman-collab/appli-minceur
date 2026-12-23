// Garde l'écran allumé pendant une séance (module livré avec Expo, déjà présent dans l'APK).
import { useKeepAwake } from 'expo-keep-awake';

export function useEcranAllume(): void {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
}
