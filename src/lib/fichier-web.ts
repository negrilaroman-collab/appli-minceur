// Menu Partager de l'iPhone pour un fichier ; téléchargement classique si le navigateur ne sait pas faire.
export async function partagerOuTelecharger(fichier: File): Promise<void> {
  if (navigator.canShare?.({ files: [fichier] })) {
    await navigator.share({ files: [fichier] });
    return;
  }
  const url = URL.createObjectURL(fichier);
  const a = document.createElement('a');
  a.href = url;
  a.download = fichier.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Vrai si la personne a simplement fermé le menu Partager. */
export const partageAnnule = (e: unknown): boolean => (e as { name?: string } | null)?.name === 'AbortError';
