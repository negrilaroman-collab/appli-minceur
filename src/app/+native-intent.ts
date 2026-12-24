// Appelé par expo-router avec l'adresse qui ouvre l'appli (Android).
// Un partage depuis la galerie ou une autre appli arrive avec l'adresse « …://expo-sharing ».
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return /:\/\/\/?expo-sharing/.test(path) ? `/repas?partage=${Date.now()}` : path;
}
