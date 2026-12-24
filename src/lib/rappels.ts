// Rappels (notifications) : réglages et calcul des prochains rappels. Pas de React ici pour pouvoir tester.
// On programme des rappels datés sur 14 jours, refaits à chaque ouverture de l'appli : ça permet de ne pas
// rappeler ce qui est déjà fait (déjeuner noté, séance faite…).

export type CleRappel = 'dejeuner' | 'diner' | 'sport' | 'pesee';

export interface Rappel {
  actif: boolean;
  heure: string; // « HH:MM »
  jours: number[]; // jours de la semaine, 0 = dimanche
}

export type Rappels = Record<CleRappel, Rappel>;

const TOUS = [0, 1, 2, 3, 4, 5, 6];
export const JOURS_A_VENIR = 14;

export const INFOS_RAPPELS: Record<CleRappel, { icone: string; nom: string; titre: string; page: '/' | '/repas' | '/sport' }> = {
  dejeuner: { icone: '🍽️', nom: 'Noter le déjeuner', titre: 'Tu as mangé quoi ce midi ?', page: '/repas' },
  diner: { icone: '🌙', nom: 'Noter le dîner', titre: 'Ton dîner est noté ?', page: '/repas' },
  sport: { icone: '💪', nom: 'Faire ma séance', titre: 'C’est l’heure de ta séance', page: '/sport' },
  pesee: { icone: '⚖️', nom: 'Me peser', titre: 'Petite pesée ce matin ?', page: '/' },
};
export const CLES_RAPPELS = Object.keys(INFOS_RAPPELS) as CleRappel[];

/** Jours de sport conseillés, répartis dans la semaine. */
export function joursSportConseilles(parSemaine: number): number[] {
  const parNombre: Record<number, number[]> = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] };
  return parNombre[Math.min(6, Math.max(2, Math.round(parSemaine)))];
}

export function rappelsParDefaut(joursSport = 3): Rappels {
  return {
    dejeuner: { actif: false, heure: '13:30', jours: TOUS },
    diner: { actif: false, heure: '20:30', jours: TOUS },
    sport: { actif: false, heure: '18:00', jours: joursSportConseilles(joursSport) },
    pesee: { actif: false, heure: '08:00', jours: [1] },
  };
}

/** « 13:30 » décalé de quelques minutes, en restant dans la même journée. */
export function decalerHeure(heure: string, minutes: number): string {
  const [h, m] = heure.split(':').map(Number);
  const t = (h * 60 + m + minutes + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

/** « 13 h 30 », « 18 h ». */
export function libelleHeure(heure: string): string {
  const [h, m] = heure.split(':');
  return `${Number(h)} h${m === '00' ? '' : ` ${m}`}`;
}

export interface EtatDuJour {
  /** Rappels déjà faits aujourd'hui : inutile de les envoyer. */
  faits: CleRappel[];
  /** Titre de la prochaine séance du programme. */
  seance?: string;
}

export interface RappelPrevu {
  cle: CleRappel;
  date: Date;
  titre: string;
  texte: string;
}

function texteRappel(cle: CleRappel, seance?: string): string {
  switch (cle) {
    case 'dejeuner':
      return 'Une photo suffit, ça prend 10 secondes.';
    case 'diner':
      return 'Note-le maintenant pour finir la journée avec le bon compte.';
    case 'sport':
      return seance ? `Au programme : ${seance}. Pas le temps ? La version express est plus courte.` : 'Même une séance courte compte.';
    case 'pesee':
      return 'À jeun, juste après le réveil. C’est la tendance qui compte, pas le chiffre du jour.';
  }
}

export function prochainsRappels(rappels: Rappels | undefined, etat: EtatDuJour, maintenant: Date, nbJours = JOURS_A_VENIR): RappelPrevu[] {
  if (!rappels) return [];
  const liste: RappelPrevu[] = [];
  for (const cle of CLES_RAPPELS) {
    const r = rappels[cle];
    if (!r?.actif) continue;
    const [h, m] = r.heure.split(':').map(Number);
    for (let i = 0; i < nbJours; i++) {
      // Construire la date jour par jour (et pas + 24 h) garde la bonne heure au changement d'heure.
      const date = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + i, h, m);
      if (date <= maintenant || !r.jours.includes(date.getDay()) || (i === 0 && etat.faits.includes(cle))) continue;
      liste.push({ cle, date, titre: `${INFOS_RAPPELS[cle].icone} ${INFOS_RAPPELS[cle].titre}`, texte: texteRappel(cle, etat.seance) });
    }
  }
  return liste.sort((a, b) => a.date.getTime() - b.date.getTime());
}

/** Relit les rappels d'une sauvegarde ; `undefined` si rien d'utilisable. */
export function lireRappels(v: unknown): Rappels | undefined {
  if (typeof v !== 'object' || v === null) return undefined;
  const lus = rappelsParDefaut();
  let trouve = false;
  for (const cle of CLES_RAPPELS) {
    const r = (v as Record<string, unknown>)[cle] as Partial<Rappel> | undefined;
    if (!r || typeof r.heure !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(r.heure) || !Array.isArray(r.jours)) continue;
    lus[cle] = { actif: r.actif === true, heure: r.heure, jours: r.jours.filter((j) => TOUS.includes(j)) };
    trouve = true;
  }
  return trouve ? lus : undefined;
}
