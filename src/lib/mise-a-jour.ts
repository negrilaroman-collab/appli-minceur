// Vérifie si une nouvelle version de l'APK est publiée sur GitHub (release "apk").
const RELEASES = 'https://github.com/negrilaroman-collab/appli-minceur/releases/download';
const BASE = `${RELEASES}/apk`;
export const LIEN_APK = `${BASE}/appli-minceur.apk`;
/** APK de l'appli d'essai (release à part). */
export const LIEN_APK_ESSAI = `${RELEASES}/apk-essai/minceur-essai.apk`;

export interface VersionPubliee {
  versionCode: number;
  date?: string;
  empreinte?: string;
}

/** Lit le contenu de version.json ; null si invalide. */
export function lireVersion(json: unknown): VersionPubliee | null {
  if (!json || typeof json !== 'object') return null;
  const v = (json as Record<string, unknown>).versionCode;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) return null;
  const date = (json as Record<string, unknown>).date;
  return { versionCode: v, date: typeof date === 'string' ? date : undefined };
}

/**
 * Vrai s'il faut réinstaller l'APK. Si le code natif installé est le même que celui de l'APK publié
 * (même empreinte), les nouveautés arrivent par mise à jour à distance : pas besoin de réinstaller.
 * (Après une mise à jour à distance, le numéro de version lu par l'appli n'est plus celui de l'APK.)
 */
export function majDisponible(installee: number | undefined, publiee: VersionPubliee | null, empreinteInstallee?: string | null): boolean {
  if (!publiee || !installee) return false;
  if (publiee.empreinte && empreinteInstallee && publiee.empreinte === empreinteInstallee) return false;
  return publiee.versionCode > installee;
}

/** Récupère la version publiée (null si pas de réseau ou fichier absent). */
export async function versionPubliee(fetchFn: typeof fetch = fetch, essai = false): Promise<VersionPubliee | null> {
  const base = essai ? `${RELEASES}/apk-essai` : BASE;
  try {
    const rep = await fetchFn(`${base}/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!rep.ok) return null;
    const v = lireVersion(await rep.json());
    if (!v) return null;
    try {
      // Empreinte du code natif de l'APK publié (même valeur que le « runtimeVersion » d'expo-updates).
      const e = await fetchFn(`${base}/fingerprint.txt?t=${Date.now()}`, { cache: 'no-store' });
      const texte = e.ok ? (await e.text()).trim() : '';
      if (/^[0-9a-f]{20,}$/i.test(texte)) v.empreinte = texte;
    } catch {
      // sans empreinte, on compare seulement les numéros de version
    }
    return v;
  } catch {
    return null;
  }
}
