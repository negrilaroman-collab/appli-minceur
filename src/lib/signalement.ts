// Texte du message « Signaler un problème » envoyé par un ami à Roman.
// Logique pure (testable sans téléphone) : l'écran fournit les infos de l'appareil.

export type InfosAppareil = {
  version?: string | null;
  versionCode?: number | null;
  marque?: string | null;
  modele?: string | null;
  systeme?: string | null;
  versionSysteme?: string | null;
};

const ou = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? '?' : String(v));

/** Date lisible en français, heure de Paris non forcée (heure du téléphone). */
export function dateLisible(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}h${p(d.getMinutes())}`;
}

export function messageSignalement(infos: InfosAppareil, maintenant: Date): string {
  const appareil = [infos.marque, infos.modele].filter(Boolean).join(' ') || '?';
  const version = infos.versionCode ? `${ou(infos.version)} (build ${infos.versionCode})` : ou(infos.version);
  return [
    '🐞 Problème dans l\'appli minceur',
    '',
    'Sur quel écran ? (Aujourd\'hui, Repas, Sport, Coach, Profil) :',
    '',
    'Ce que j\'ai fait :',
    '',
    'Ce qui s\'est passé :',
    '',
    'Ce que j\'attendais :',
    '',
    '(Tu peux ajouter une capture d\'écran au message.)',
    '',
    '— Infos automatiques, ne pas effacer —',
    `Version de l'appli : ${version}`,
    `Téléphone : ${appareil}`,
    `Système : ${ou(infos.systeme)} ${ou(infos.versionSysteme)}`,
    `Date : ${dateLisible(maintenant)}`,
  ].join('\n');
}
