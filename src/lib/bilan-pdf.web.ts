// Safari ne crée pas de fichier PDF depuis une appli web installée.
export const PDF_POSSIBLE = false;
export async function partagerPdf(_html: string, _nom: string): Promise<void> {}
