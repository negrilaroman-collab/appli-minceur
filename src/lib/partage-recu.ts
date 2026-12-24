// Photo ou texte envoyé à l'appli avec « Partager » depuis une autre appli (Android).
import * as ImageManipulator from 'expo-image-manipulator';
import * as Sharing from 'expo-sharing';

export type PartageRecu = { type: 'photo'; uri: string; base64: string } | { type: 'texte'; texte: string } | { type: 'erreur'; message: string };

/** `null` s'il n'y a rien à lire. Le partage n'est lu qu'une fois. */
export async function lirePartage(): Promise<PartageRecu | null> {
  try {
    const [recu] = await Sharing.getResolvedSharedPayloadsAsync();
    if (!recu) return null;
    if (recu.shareType === 'text' || recu.shareType === 'url') return { type: 'texte', texte: recu.value.trim().slice(0, 1000) };
    // La bibliothèque donne « file:/data… » : il manque deux barres pour une adresse de fichier acceptée partout.
    const fichier = (recu.contentUri ?? recu.value).replace(/^file:\/(?!\/)/, 'file:///');
    const petite = await ImageManipulator.manipulateAsync(fichier, [{ resize: { width: 1024 } }], {
      compress: 0.7,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    });
    if (!petite.base64) throw new Error('image illisible');
    return { type: 'photo', uri: petite.uri, base64: petite.base64 };
  } catch (e) {
    console.warn('Partage reçu illisible', e);
    return { type: 'erreur', message: 'Impossible de lire ce qui a été partagé. Choisis la photo avec « Galerie ».' };
  } finally {
    Sharing.clearSharedPayloads();
  }
}
