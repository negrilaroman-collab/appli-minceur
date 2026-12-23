// Rangement de la clé Gemini sur Android : stockage chiffré du téléphone.
import * as SecureStore from 'expo-secure-store';

export const lire = (nom: string): Promise<string | null> => SecureStore.getItemAsync(nom);
export const ecrire = (nom: string, valeur: string): Promise<void> => SecureStore.setItemAsync(nom, valeur);
export const effacer = (nom: string): Promise<void> => SecureStore.deleteItemAsync(nom);
