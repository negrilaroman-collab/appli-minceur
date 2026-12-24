// Blocs de l'accueil que chacun peut masquer. Les kcal, les raccourcis et le poids restent toujours là.
export const BLOCS_ACCUEIL = [
  { cle: 'objectifs', nom: '🎯 Objectifs du jour' },
  { cle: 'eau', nom: '💧 Eau et pas' },
  { cle: 'sport', nom: '🏋️ Prochaine séance' },
  { cle: 'defi', nom: '🏆 Défi entre amis' },
  { cle: 'tour-taille', nom: '📏 Tour de taille' },
  { cle: 'photos', nom: '📸 Photos de progression' },
  { cle: 'conseil', nom: '💡 Conseil' },
] as const;

export type BlocAccueil = (typeof BLOCS_ACCUEIL)[number]['cle'];

/** Garde seulement les blocs connus (sauvegarde venue d'une autre version). */
export function lireMasques(v: unknown): BlocAccueil[] {
  return Array.isArray(v) ? BLOCS_ACCUEIL.map((b) => b.cle).filter((c) => v.includes(c)) : [];
}
