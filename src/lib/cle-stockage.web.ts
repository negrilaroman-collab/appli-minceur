// Version iPhone (web) : expo-secure-store n'existe pas dans Safari. La clé est rangée dans
// l'espace privé de l'appli web, sur le téléphone, mais sans chiffrement propre à l'appli.
const PREFIXE = 'appli-minceur.secret.';

export const lire = async (nom: string): Promise<string | null> => localStorage.getItem(PREFIXE + nom);
export const ecrire = async (nom: string, valeur: string): Promise<void> => localStorage.setItem(PREFIXE + nom, valeur);
export const effacer = async (nom: string): Promise<void> => localStorage.removeItem(PREFIXE + nom);
