// Où est rangé l'album des photos de progression (Android : la liste seulement, les images sont des fichiers).
import AsyncStorage from '@react-native-async-storage/async-storage';

export const stockageAlbum: { getItem(cle: string): Promise<string | null>; setItem(cle: string, valeur: string): Promise<void> } = AsyncStorage;
