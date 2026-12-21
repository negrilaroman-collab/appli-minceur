// Version navigateur (sert aux tests) : la photo est gardée en texte (data URL) dans le stockage du navigateur.
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export type PhotoPrise = { uri: string } | { erreur: string } | null;

export async function prendrePhoto(camera: boolean, _id: string): Promise<PhotoPrise> {
  try {
    const res = camera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (res.canceled || !res.assets[0]) return null;
    const petite = await ImageManipulator.manipulateAsync(res.assets[0].uri, [{ resize: { width: 480 } }], {
      compress: 0.7,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    });
    return petite.base64 ? { uri: `data:image/jpeg;base64,${petite.base64}` } : { erreur: 'Impossible de lire la photo.' };
  } catch {
    return { erreur: "Impossible d'ouvrir la photo." };
  }
}

export function supprimerFichierPhoto(_uri: string): void {}

export async function partagerPhoto(uri: string): Promise<boolean> {
  const a = document.createElement('a');
  a.href = uri;
  a.download = 'photo-progression.jpg';
  document.body.appendChild(a);
  a.click();
  a.remove();
  return true;
}
