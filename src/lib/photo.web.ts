// Version iPhone (web) : photo réduite à 1024 px en JPEG base64, pour l'IA.
import { choisirPhotoReduite } from './image-web';

export type ResultatImage = { uri: string; base64: string } | { erreur: string } | null;

export async function choisirImage(camera: boolean): Promise<ResultatImage> {
  try {
    const donnees = await choisirPhotoReduite(camera, 1024, 0.7);
    if (!donnees) return null;
    // Adresse temporaire pour l'affichage : garder l'image en texte remplirait le stockage du coach.
    const blob = await (await fetch(donnees)).blob();
    return { uri: URL.createObjectURL(blob), base64: donnees.slice(donnees.indexOf(',') + 1) };
  } catch {
    return { erreur: camera ? "Impossible d'ouvrir l'appareil photo." : "Impossible d'ouvrir la photo." };
  }
}
