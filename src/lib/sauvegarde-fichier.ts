// Fichier de sauvegarde sur Android : on l'écrit dans le cache puis on ouvre le menu « Partager »
// (Drive, WhatsApp, Gmail…). Pour restaurer, on choisit le fichier avec le sélecteur du téléphone.
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** « impossible » si le téléphone ne sait pas partager de fichier. */
export async function partagerFichier(nom: string, contenu: string): Promise<'ok' | 'annule' | 'impossible'> {
  if (!(await Sharing.isAvailableAsync())) return 'impossible';
  const fichier = new File(Paths.cache, nom);
  if (fichier.exists) fichier.delete();
  fichier.create();
  await fichier.write(contenu);
  await Sharing.shareAsync(fichier.uri, { mimeType: 'application/json', dialogTitle: 'Où ranger ta sauvegarde ?', UTI: 'public.json' });
  return 'ok';
}

/** Texte du fichier choisi, ou null si la personne a annulé. */
export async function choisirFichier(): Promise<string | null> {
  // « */* » : un fichier reçu par WhatsApp ou Drive n'a pas toujours le bon type.
  const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  return new File(res.assets[0].uri).text();
}
