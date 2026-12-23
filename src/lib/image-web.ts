// Choix et réduction d'une photo dans Safari (iPhone).
// On dessine directement à la taille finale : les iPhone récents font des photos de 24 à 48 Mpx,
// trop grandes pour être copiées entières dans un « canvas » Safari (l'image sortirait noire).
import * as ImagePicker from 'expo-image-picker';

export async function choisirPhotoReduite(camera: boolean, largeur: number, qualite: number): Promise<string | null> {
  const res = camera
    ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
    : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  if (res.canceled || !res.assets[0]) return null;
  const { uri } = res.assets[0];
  try {
    return await reduire(uri, largeur, qualite);
  } finally {
    URL.revokeObjectURL(uri);
  }
}

async function reduire(uri: string, largeur: number, qualite: number): Promise<string> {
  const img = new Image();
  img.src = uri;
  await img.decode();
  const echelle = Math.min(1, largeur / img.naturalWidth);
  const toile = document.createElement('canvas');
  toile.width = Math.round(img.naturalWidth * echelle);
  toile.height = Math.round(img.naturalHeight * echelle);
  const ctx = toile.getContext('2d');
  if (!ctx) throw new Error('canvas indisponible');
  ctx.drawImage(img, 0, 0, toile.width, toile.height);
  const donnees = toile.toDataURL('image/jpeg', qualite);
  toile.width = 0; // libère la mémoire tout de suite (Safari la garde sinon)
  toile.height = 0;
  if (!donnees.startsWith('data:image/jpeg')) throw new Error('photo illisible');
  return donnees;
}
