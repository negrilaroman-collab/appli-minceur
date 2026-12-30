// Phrases dites par la voix pendant une séance (sans React ni module natif, pour pouvoir les tester).

/** « 12-15 » → « 12 à 15 répétitions » ; « 30-45 s » → « tenir 30 à 45 secondes ». */
export function direReps(reps: string): string {
  const t = reps.replace(/(\d)\s*[-–]\s*(\d)/g, '$1 à $2').replace(/\s*\/\s*/g, ' par ');
  // « 15-25, descente lente (3 s) » : les 3 secondes sont une précision, pas un temps à tenir.
  if (/\bs\b/.test(t.split(',')[0])) return `tenir ${t.replace(/\bs\b/g, 'secondes')}`;
  if (/^\d+( à \d+)?$/.test(t)) return `${t} répétitions`;
  return t.replace(/\bs\b/g, 'secondes').replace(/^(\d+(?: à \d+)?)(?!\d)/, '$1 répétitions');
}

export const direSerie = (nom: string, serie: number, total: number, reps: string) => `${nom}. Série ${serie} sur ${total}. ${direReps(reps)}.`;

export function direRepos(secondes: number, ensuite: string): string {
  const min = Math.floor(secondes / 60);
  const s = secondes % 60;
  const duree = [min ? `${min === 1 ? 'une' : min} minute${min > 1 ? 's' : ''}` : '', s ? (min ? String(s) : `${s} secondes`) : ''].filter(Boolean).join(' ');
  return `Repos, ${duree}. Ensuite : ${ensuite}.`;
}

/** Étape d'une séance minutée. */
export function direEtape(etape: { type: 'pret' | 'effort' | 'repos'; nom: string; precision?: string; secondes: number }, ensuite?: string): string {
  if (etape.type === 'effort') return `${etape.nom}${etape.precision ? `, ${etape.precision}` : ''}. ${etape.secondes} secondes.`;
  const debut = etape.type === 'pret' ? 'Prépare-toi' : 'Repos';
  return ensuite ? `${debut}. Ensuite : ${ensuite}.` : `${debut}.`;
}
