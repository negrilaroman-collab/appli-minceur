// Ce qu'il faut envoyer à Health Connect, ou en retirer (sans module natif, pour pouvoir le tester).
import type { SeanceNotee } from './journal-sport.ts';

export type Enregistrement =
  | { cle: string; type: 'poids'; date: string; kg: number }
  | { cle: string; type: 'seance'; titre: string; genre: SeanceNotee['type']; debut: string; fin: string };

/** Ce qui est déjà dans Health Connect : clé → contenu envoyé. */
export type Envoyes = Record<string, string>;

export const contenu = (e: Enregistrement) => (e.type === 'poids' ? String(e.kg) : `${e.titre}|${e.debut}|${e.fin}`);

/** Heure de fin d'une séance : celle où elle a été notée (début de l'identifiant), sinon midi. */
function finSeance(s: SeanceNotee): Date {
  const notee = new Date(Number(s.id.split('-')[0]));
  const midi = new Date(`${s.date}T12:00:00`);
  return Number.isFinite(notee.getTime()) && notee.toDateString() === midi.toDateString() ? notee : midi;
}

/**
 * Compare les données de l'appli (depuis `depuis`) à ce qui est déjà envoyé.
 * `pris` : jours où une balance ou une autre appli a déjà mis un poids (on ne le met pas en double).
 */
export function changementsSante(
  d: { pesees: { date: string; poidsKg: number }[]; journalSport?: SeanceNotee[] },
  envoyes: Envoyes,
  depuis: string,
  pris: Set<string>,
): { ajouter: Enregistrement[]; retirer: string[] } {
  const voulus: Enregistrement[] = [
    ...d.pesees.filter((p) => p.date >= depuis && !pris.has(p.date)).map((p) => ({ cle: `poids-${p.date}`, type: 'poids' as const, date: p.date, kg: p.poidsKg })),
    ...(d.journalSport ?? [])
      .filter((s) => s.date >= depuis)
      .map((s) => {
        const fin = finSeance(s);
        return { cle: `seance-${s.id}`, type: 'seance' as const, titre: s.titre, genre: s.type, debut: new Date(fin.getTime() - s.dureeMin * 60_000).toISOString(), fin: fin.toISOString() };
      }),
  ];
  const cles = new Set(voulus.map((e) => e.cle));
  // Une pesée trop ancienne sort de `voulus` sans avoir été effacée : on ne la retire pas de Health Connect.
  const existe = new Set([...d.pesees.map((p) => `poids-${p.date}`), ...(d.journalSport ?? []).map((s) => `seance-${s.id}`)]);
  return {
    ajouter: voulus.filter((e) => envoyes[e.cle] !== contenu(e)),
    retirer: Object.keys(envoyes).filter(
      // Effacé dans l'appli, ou pesée déjà mise par une balance le même jour.
      (c) => (!cles.has(c) && !existe.has(c)) || (c.startsWith('poids-') && pris.has(c.slice(6))),
    ),
  };
}
