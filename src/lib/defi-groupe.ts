// Défi à plusieurs : classement du groupe, un seul message pour tout le monde et défi de la semaine.
// Pas de serveur : le classement voyage dans un message, avec le code de chacun.
import { codeAmi, creerCode, lireCode, medaille, NB_JOURS, nettoyerPrenom, type AmiDefi, type CodeDefi } from './defi.ts';
import { lundiDe } from './journal-sport.ts';
import { decalerJour, ecartJours } from './suivi.ts';

export interface Classe {
  /** Place (1, 2, 3…), les ex æquo partagent la même ; null = aucun score reçu sur la période. */
  rang: number | null;
  prenom: string;
  moi: boolean;
  moyenne: number | null;
  /** Dernier jour reçu, null pour moi. */
  dernierJour: string | null;
}

/**
 * Classement sur les 7 jours finissant à `hier`. Un jour pas noté compte 0 ; un jour dont on n'a pas
 * encore reçu le score ne compte pas (sinon un ami serait puni parce que son message n'est pas arrivé).
 */
export function classement(mesScores: (number | null)[], amis: Record<string, AmiDefi>, hier: string): Classe[] {
  const moyenne = (l: (number | null)[]) => (l.length ? Math.round(l.reduce<number>((s, x) => s + (x ?? 0), 0) / l.length) : null);
  const jours = Array.from({ length: NB_JOURS }, (_, i) => decalerJour(hier, i - NB_JOURS + 1));
  const lignes: Omit<Classe, 'rang'>[] = [
    { prenom: 'Toi', moi: true, moyenne: moyenne(mesScores), dernierJour: null },
    ...Object.entries(amis).map(([prenom, a]) => ({
      prenom,
      moi: false,
      moyenne: moyenne(jours.filter((d) => d in a.scores).map((d) => a.scores[d])),
      dernierJour: a.dernierJour,
    })),
  ];
  lignes.sort((a, b) => (b.moyenne ?? -1) - (a.moyenne ?? -1) || Number(b.moi) - Number(a.moi) || a.prenom.localeCompare(b.prenom));
  return lignes.map((l) => ({ ...l, rang: l.moyenne === null ? null : 1 + lignes.filter((x) => x.moyenne !== null && x.moyenne > l.moyenne!).length }));
}

export const place = (rang: number) => (rang === 1 ? '1er' : `${rang}e`);

/** Message avec le classement et le code de chacun : celui qui le colle reçoit tout le groupe d'un coup. */
export function messageGroupe(moi: CodeDefi, amis: Record<string, AmiDefi>, defi?: string): string {
  const lignes = classement(moi.scores, amis, moi.date);
  return [
    '🏆 Défi Appli Minceur, le classement sur 7 jours :',
    ...lignes.map((l) => (l.rang === null ? `… ${l.prenom} : on attend son score` : `${place(l.rang)} ${l.moi ? moi.prenom : l.prenom} : ${l.moyenne} % ${medaille(l.moyenne).emoji}`)),
    ...(defi ? [defi] : []),
    'Copie tout ce message et colle-le dans l’appli (Aujourd’hui → Défi entre amis).',
    '',
    // Mon code en premier : les anciennes versions de l'appli ne lisent que celui-là.
    creerCode(moi),
    ...Object.entries(amis).map(([prenom, a]) => creerCode(codeAmi(prenom, a))),
  ].join('\n');
}

/** Tous les codes d'un message collé (le premier est celui de l'expéditeur). */
export function lireCodes(texte: string): CodeDefi[] {
  return texte.split('\n').flatMap((l) => lireCode(l) ?? []);
}

/**
 * Codes à garder dans un message de groupe : pas le mien, et pour les autres amis seulement
 * les scores plus récents que ceux déjà reçus d'eux.
 */
export function codesUtiles(codes: CodeDefi[], monPrenom: string, amis: Record<string, AmiDefi>): CodeDefi[] {
  // Nettoyé comme dans le code envoyé (20 lettres au plus), sinon on ne reconnaît pas le sien.
  const moi = nettoyerPrenom(monPrenom).toLowerCase();
  return codes.filter((c, i) => {
    if (c.prenom.toLowerCase() === moi) return false;
    const connu = amis[c.prenom];
    return i === 0 || !connu || c.date > connu.dernierJour;
  });
}

// ---------- Défi de la semaine ----------

/** Ce qu'on sait d'une journée pour compter les défis. */
export interface JourDefi {
  note: boolean;
  /** Score kcal, null si pas noté ou si la journée n'est pas finie. */
  score: number | null;
  eau: boolean;
  proteines: boolean;
  bouger: boolean;
  reussi: boolean;
}

export interface DefiSemaine {
  icone: string;
  titre: string;
  but: number;
  compte: (j: JourDefi) => boolean;
}

export const DEFIS_SEMAINE: DefiSemaine[] = [
  { icone: '📝', titre: 'Noter ses repas 6 jours', but: 6, compte: (j) => j.note },
  { icone: '💧', titre: 'Atteindre son objectif d’eau 5 jours', but: 5, compte: (j) => j.eau },
  { icone: '🥇', titre: 'Gagner 3 médailles d’or ou mieux', but: 3, compte: (j) => (j.score ?? 0) >= 90 },
  { icone: '👟', titre: 'Bouger 4 jours (séance ou 8 000 pas)', but: 4, compte: (j) => j.bouger },
  { icone: '🥩', titre: 'Atteindre ses protéines 5 jours', but: 5, compte: (j) => j.proteines },
  { icone: '⭐', titre: 'Réussir 4 journées (3 objectifs sur 4)', but: 4, compte: (j) => j.reussi },
];

export interface AvanceeDefi {
  defi: DefiSemaine;
  fait: number;
  reussi: boolean;
  /** Jours restants, aujourd'hui compris (0 si la semaine est finie). */
  joursRestants: number;
}

/** Défi de la semaine du jour donné. Il dépend seulement de la date : tout le monde a le même. */
export function defiSemaine(jour: string, lire: (date: string) => JourDefi, aujourdhui = jour): AvanceeDefi {
  const lundi = lundiDe(jour);
  const semaine = Math.round(ecartJours('2026-01-05', lundi) / 7);
  const defi = DEFIS_SEMAINE[((semaine % DEFIS_SEMAINE.length) + DEFIS_SEMAINE.length) % DEFIS_SEMAINE.length];
  const jours = Array.from({ length: 7 }, (_, i) => decalerJour(lundi, i)).filter((d) => d <= aujourdhui);
  const fait = jours.filter((d) => defi.compte(lire(d))).length;
  return { defi, fait: Math.min(fait, defi.but), reussi: fait >= defi.but, joursRestants: Math.max(0, 7 - ecartJours(lundi, aujourdhui)) };
}

export const phraseDefi = (a: AvanceeDefi) => `${a.defi.icone} Défi de la semaine : ${a.defi.titre} → ${a.fait}/${a.defi.but}${a.reussi ? ' ✅' : ''}`;
