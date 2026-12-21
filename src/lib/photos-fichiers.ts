// Fichiers des photos de progression sur Android : rangés dans le dossier privé de l'appli
// (invisible dans la galerie et pour les autres applis), jamais envoyés ailleurs.
import { Directory, File, Paths } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';

export type PhotoPrise = { uri: string } | { erreur: string } | null;

function dossier(): Directory {
  const d = new Directory(Paths.document, 'photos-progression');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

/** Prend une photo (ou la choisit dans la galerie) et la range dans le dossier privé. */
export async function prendrePhoto(camera: boolean, id: string): Promise<PhotoPrise> {
  try {
    if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return { erreur: "Autorise l'accès à l'appareil photo." };
    const res = camera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (res.canceled || !res.assets[0]) return null;
    const petite = await ImageManipulator.manipulateAsync(res.assets[0].uri, [{ resize: { width: 1080 } }], {
      compress: 0.8,
      format: ImageManipulator.SaveFormat.JPEG,
    });
    const cible = new File(dossier(), `${id}.jpg`);
    if (cible.exists) cible.delete();
    new File(petite.uri).moveSync(cible);
    return { uri: cible.uri };
  } catch {
    return { erreur: camera ? "Impossible d'ouvrir l'appareil photo." : "Impossible d'ouvrir la photo." };
  }
}

export function supprimerFichierPhoto(uri: string): void {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // Déjà supprimée : rien à faire.
  }
}

/** Ouvre le menu Partager pour une photo choisie par la personne (pour la garder ailleurs). */
export async function partagerPhoto(uri: string): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', dialogTitle: 'Où garder cette photo ?' });
  return true;
}
