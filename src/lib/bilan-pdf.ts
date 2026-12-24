// Crée le PDF sur le téléphone puis ouvre le menu « Partager » (Android).
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

export const PDF_POSSIBLE = true;

export async function partagerPdf(html: string, nom: string): Promise<void> {
  const { uri } = await Print.printToFileAsync({ html });
  // Un nom lisible : c'est celui que verra la personne qui le reçoit.
  const fichier = new File(Paths.cache, nom);
  if (fichier.exists) fichier.delete();
  new File(uri).moveSync(fichier);
  await Sharing.shareAsync(fichier.uri, { mimeType: 'application/pdf', dialogTitle: 'Envoyer mon bilan' });
}
