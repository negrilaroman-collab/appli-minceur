export type PartageRecu = { type: 'photo'; uri: string; base64: string } | { type: 'texte'; texte: string } | { type: 'erreur'; message: string };
/** Safari ne laisse pas une appli web recevoir un partage. */
export const lirePartage = async (): Promise<PartageRecu | null> => null;
