// Version iPhone (web) : la photo est gardée en texte (data URL) dans l'album, rangé dans IndexedDB.
import { partageAnnule, partagerOuTelecharger } from './fichier-web';
import { choisirPhotoReduite } from './image-web';

export type PhotoPrise = { uri: string } | { erreur: string } | null;

export async function prendrePhoto(camera: boolean, _id: string): Promise<PhotoPrise> {
  try {
    const uri = await choisirPhotoReduite(camera, 800, 0.8);
    return uri ? { uri } : null;
  } catch {
    return { erreur: "Impossible d'ouvrir la photo." };
  }
}

export function supprimerFichierPhoto(_uri: string): void {}

export async function partagerPhoto(uri: string): Promise<boolean> {
  try {
    const blob = await (await fetch(uri)).blob();
    await partagerOuTelecharger(new File([blob], 'photo-progression.jpg', { type: 'image/jpeg' }));
    return true;
  } catch (e) {
    return partageAnnule(e);
  }
}
