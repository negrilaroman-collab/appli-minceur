// Safari n'a pas de lecteur de codes-barres : expo-camera utilise ZXing (WebAssembly), qu'il va chercher
// sur un serveur tiers. On prend plutôt la copie livrée avec l'appli (copiée par scripts/construire-web.mjs).
import { setZXingModuleOverrides } from 'barcode-detector';

export function preparerLecteurCode(): void {
  if (__DEV__) return; // en développement, la copie locale n'existe pas
  setZXingModuleOverrides({ locateFile: (fichier: string) => `${process.env.EXPO_BASE_URL ?? ''}/${fichier}` });
}
