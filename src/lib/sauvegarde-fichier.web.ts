// Version iPhone (web) : menu Partager (« Enregistrer dans Fichiers », WhatsApp…) et sélecteur de fichier.
import * as DocumentPicker from 'expo-document-picker';

import { partageAnnule, partagerOuTelecharger } from './fichier-web';

export async function partagerFichier(nom: string, contenu: string): Promise<'ok' | 'annule' | 'impossible'> {
  try {
    await partagerOuTelecharger(new File([contenu], nom, { type: 'application/json' }));
    return 'ok';
  } catch (e) {
    if (partageAnnule(e)) return 'annule';
    throw e;
  }
}

export async function choisirFichier(): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: '*/*' });
  if (res.canceled || !res.assets?.length) return null;
  const a = res.assets[0];
  return a.file ? a.file.text() : (await fetch(a.uri)).text();
}
