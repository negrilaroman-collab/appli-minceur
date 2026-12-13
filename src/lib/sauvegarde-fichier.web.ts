// Version navigateur (sert aux tests) : téléchargement du fichier et sélecteur de fichier du navigateur.
import * as DocumentPicker from 'expo-document-picker';

export async function partagerFichier(nom: string, contenu: string): Promise<boolean> {
  const url = URL.createObjectURL(new Blob([contenu], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

export async function choisirFichier(): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: '*/*' });
  if (res.canceled || !res.assets?.length) return null;
  const a = res.assets[0];
  return a.file ? a.file.text() : (await fetch(a.uri)).text();
}
