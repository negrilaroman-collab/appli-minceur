/** Objectif d'eau : environ 30 ml par kg, entre 1,5 et 3 L. */
export function objectifEauMl(poidsKg: number): number {
  return Math.min(3000, Math.max(1500, Math.round((poidsKg * 30) / 250) * 250));
}
