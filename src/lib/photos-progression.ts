// Photos de progression : calculs sans React (dates, poids du jour de la photo, rappel, comparaison).
// Les photos restent sur le téléphone : ni envoyées à l'IA, ni mises dans le fichier de sauvegarde.
import type { Pesee } from './donnees.ts';

export type Angle = 'face' | 'profil' | 'dos';
export type Cadence = 7 | 14 | 30; // jours entre deux photos

export interface PhotoProgression {
  id: string;
  date: string; // YYYY-MM-DD
  angle: Angle;
  uri: string; // fichier dans le dossier privé de l'appli
  poidsKg: number | null; // poids connu au moment de l'ajout (secours si aucune pesée ce jour-là)
}

export interface AlbumPhotos {
  cadence: Cadence;
  photos: PhotoProgression[];
}

export const ALBUM_VIDE: AlbumPhotos = { cadence: 7, photos: [] };

export const ANGLES: { valeur: Angle; texte: string }[] = [
  { valeur: 'face', texte: 'Face' },
  { valeur: 'profil', texte: 'Profil' },
  { valeur: 'dos', texte: 'Dos' },
];

export const CADENCES: { valeur: Cadence; texte: string }[] = [
  { valeur: 7, texte: 'Chaque semaine' },
  { valeur: 14, texte: 'Toutes les 2 semaines' },
  { valeur: 30, texte: 'Chaque mois' },
];

const estDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const jourMs = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));

export function joursEntre(debut: string, fin: string): number {
  return Math.round((jourMs(fin) - jourMs(debut)) / 864e5);
}

export function ajouterJours(date: string, n: number): string {
  return new Date(jourMs(date) + n * 864e5).toISOString().slice(0, 10);
}

/** Photos de la plus ancienne à la plus récente (à date égale, l'ordre d'ajout est gardé). */
export function trierPhotos(photos: PhotoProgression[]): PhotoProgression[] {
  return [...photos].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Poids le jour de la photo : dernière pesée faite ce jour-là ou avant. Sinon la première pesée des 7 jours suivants. */
export function poidsALaDate(pesees: Pesee[], date: string): number | null {
  let avant: Pesee | null = null;
  let apres: Pesee | null = null;
  for (const p of pesees) {
    if (p.date <= date) {
      if (!avant || p.date >= avant.date) avant = p;
    } else if (joursEntre(date, p.date) <= 7 && (!apres || p.date < apres.date)) apres = p;
  }
  return avant?.poidsKg ?? apres?.poidsKg ?? null;
}

export function poidsPhoto(photo: PhotoProgression, pesees: Pesee[]): number | null {
  return poidsALaDate(pesees, photo.date) ?? photo.poidsKg;
}

/** Jours avant la prochaine photo (0 ou moins = c'est le moment). null s'il n'y a encore aucune photo. */
export function joursAvantProchaine(album: AlbumPhotos, aujourdhui: string): number | null {
  if (album.photos.length === 0) return null;
  const derniere = album.photos.reduce((d, p) => (p.date > d ? p.date : d), album.photos[0].date);
  return album.cadence - joursEntre(derniere, aujourdhui);
}

/** Avant / après proposés par défaut : la plus ancienne et la plus récente du même angle. */
export function paireParDefaut(photos: PhotoProgression[], angle: Angle): [PhotoProgression, PhotoProgression] | null {
  const liste = trierPhotos(photos.filter((p) => p.angle === angle));
  if (liste.length < 2) return null;
  return [liste[0], liste[liste.length - 1]];
}

/** Angle à montrer en premier dans la comparaison : celui qui a le plus de photos (face si égalité). */
export function angleParDefaut(photos: PhotoProgression[]): Angle {
  let meilleur: Angle = 'face';
  let max = -1;
  for (const { valeur } of ANGLES) {
    const n = photos.filter((p) => p.angle === valeur).length;
    if (n > max) [meilleur, max] = [valeur, n];
  }
  return meilleur;
}

const kg = (v: number) => v.toFixed(1).replace('.', ',');

export function dureeTexte(jours: number): string {
  if (jours <= 0) return 'le même jour';
  if (jours < 14) return `${jours} jour${jours > 1 ? 's' : ''}`;
  if (jours < 60) return `${Math.round(jours / 7)} semaines`;
  return `${Math.round(jours / 30.4)} mois`;
}

/** Phrase sous la comparaison, par exemple « −4,2 kg en 8 semaines ». */
export function resumeComparaison(avant: PhotoProgression, apres: PhotoProgression, pesees: Pesee[]): string {
  const duree = dureeTexte(joursEntre(avant.date, apres.date));
  const pa = poidsPhoto(avant, pesees);
  const pb = poidsPhoto(apres, pesees);
  if (pa === null || pb === null) return `${duree} d’écart entre les deux photos.`;
  const diff = pb - pa;
  if (Math.abs(diff) < 0.05) return `Même poids en ${duree} : regarde plutôt la silhouette, le muscle compte aussi.`;
  if (diff < 0) return `−${kg(-diff)} kg en ${duree}. Bravo, continue comme ça !`;
  return `+${kg(diff)} kg en ${duree}. Le poids bouge, mais la photo montre souvent mieux le vrai changement.`;
}

export function dateCourte(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
}

/** « 21/12/2026 » ou « 21/12/26 » → « 2026-12-21 ». null si la date n'existe pas. */
export function lireDate(texte: string): string | null {
  const m = texte.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (!m) return null;
  const an = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const iso = `${an}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return ajouterJours(iso, 0) === iso ? iso : null;
}

/** Relit l'album enregistré, en ignorant ce qui est abîmé. */
export function lireAlbum(brut: string | null): AlbumPhotos {
  if (!brut) return ALBUM_VIDE;
  try {
    const v = JSON.parse(brut) as Partial<AlbumPhotos>;
    const cadence = CADENCES.some((c) => c.valeur === v.cadence) ? (v.cadence as Cadence) : 7;
    const photos = Array.isArray(v.photos)
      ? v.photos.filter(
          (p): p is PhotoProgression =>
            !!p &&
            typeof p.id === 'string' &&
            typeof p.uri === 'string' &&
            estDate(p.date) &&
            ANGLES.some((a) => a.valeur === p.angle) &&
            (p.poidsKg === null || typeof p.poidsKg === 'number'),
        )
      : [];
    return { cadence, photos };
  } catch {
    return ALBUM_VIDE;
  }
}
