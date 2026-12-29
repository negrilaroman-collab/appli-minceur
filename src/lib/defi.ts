// Défi entre amis : score de précision (à quel point on colle à son objectif kcal), médailles,
// code de score à partager par WhatsApp/SMS et comparaison avec un ami.
// Pas de serveur : seuls des pourcentages voyagent dans le message (ni kcal, ni poids).
// Logique pure, testable avec `npm test`.
import { decalerJour } from './suivi.ts';

/**
 * Score du jour, de 0 à 100 : 100 = pile sur l'objectif.
 * L'écart compte pareil au-dessus et en dessous : manger 80 % de son objectif donne 80, comme 120 %.
 * Personne ne gagne donc en mangeant trop peu. null = journée pas notée (aucun repas, boissons seules).
 */
export function scoreJour(kcal: number, objectif: number): number | null {
  if (!(kcal > 0) || !(objectif > 0)) return null;
  const ecart = Math.abs(kcal - objectif) / objectif;
  return Math.max(0, Math.round(100 * (1 - ecart)));
}

export interface Medaille {
  cle: 'diamant' | 'or' | 'argent' | 'bronze' | 'aucune';
  emoji: string;
  nom: string;
}

/** Paliers : 97 diamant, 90 or, 75 argent, 60 bronze. */
export const PALIERS: { min: number; medaille: Medaille }[] = [
  { min: 97, medaille: { cle: 'diamant', emoji: '💎', nom: 'Diamant' } },
  { min: 90, medaille: { cle: 'or', emoji: '🥇', nom: 'Or' } },
  { min: 75, medaille: { cle: 'argent', emoji: '🥈', nom: 'Argent' } },
  { min: 60, medaille: { cle: 'bronze', emoji: '🥉', nom: 'Bronze' } },
];
const SANS_MEDAILLE: Medaille = { cle: 'aucune', emoji: '💪', nom: 'Pas de médaille' };

export function medaille(score: number | null): Medaille {
  if (score === null) return SANS_MEDAILLE;
  return PALIERS.find((p) => score >= p.min)?.medaille ?? SANS_MEDAILLE;
}

export const NB_JOURS = 7;

/** Moyenne sur les 7 jours. Un jour pas noté compte 0 : on ne peut pas cacher une mauvaise journée. */
export function moyenneSemaine(scores: (number | null)[]): number {
  if (!scores.length) return 0;
  return Math.round(scores.reduce<number>((s, x) => s + (x ?? 0), 0) / scores.length);
}

/** Scores des `nb` jours finissant à `finISO` (du plus ancien au plus récent). */
export function scoresJours(
  repas: { date: string; kcal: number; moment?: string }[],
  objectif: number,
  finISO: string,
  nb = NB_JOURS,
): (number | null)[] {
  return Array.from({ length: nb }, (_, i) => {
    const date = decalerJour(finISO, i - nb + 1);
    const duJour = repas.filter((r) => r.date === date);
    // Une boisson seule ne suffit pas pour dire que la journée a été notée.
    if (!duJour.some((r) => r.moment !== 'boisson')) return null;
    return scoreJour(duJour.reduce((s, r) => s + r.kcal, 0), objectif);
  });
}

/** Nombre de médailles de chaque sorte (pour le compteur). */
export function compterMedailles(scores: (number | null)[]): Record<Medaille['cle'], number> {
  const c = { diamant: 0, or: 0, argent: 0, bronze: 0, aucune: 0 };
  for (const s of scores) if (s !== null) c[medaille(s).cle]++;
  return c;
}

// ---------- Code de score partagé ----------

export interface CodeDefi {
  prenom: string;
  /** Dernier jour du code (journée terminée, en général hier). */
  date: string;
  /** Scores des 7 jours finissant à `date`, null = pas noté. */
  scores: (number | null)[];
}

const PREFIXE = 'DEFI1';

export const nettoyerPrenom = (p: string) => p.replace(/[|\n\r]/g, ' ').trim().slice(0, 20) || 'Anonyme';

export function creerCode(c: CodeDefi): string {
  return [PREFIXE, nettoyerPrenom(c.prenom), c.date, c.scores.map((s) => (s === null ? '-' : String(s))).join(',')].join('|');
}

/** Message complet à envoyer (WhatsApp, SMS…). Le code est sur la dernière ligne. */
export function messagePartage(c: CodeDefi, defi?: string): string {
  const hier = c.scores[c.scores.length - 1];
  const m = medaille(hier);
  const moy = moyenneSemaine(c.scores);
  return [
    '🏆 Défi Appli Minceur',
    `${nettoyerPrenom(c.prenom)} : ${hier === null ? 'pas noté' : `${hier} %`} le ${jourCourt(c.date)}${hier === null ? '' : ` ${m.emoji}`}, ${moy} % sur 7 jours.`,
    ...(defi ? [defi] : []),
    'Copie tout ce message et colle-le dans l’appli (Aujourd’hui → Défi entre amis) pour comparer !',
    '',
    creerCode(c),
  ].join('\n');
}

/** Retrouve un code de défi dans un message collé (même avec du texte autour). */
export function lireCode(texte: string): CodeDefi | null {
  const m = texte.match(/DEFI1\|([^|\n]{1,40})\|(\d{4}-\d{2}-\d{2})\|([0-9,\-]+)/);
  if (!m) return null;
  const morceaux = m[3].split(',');
  if (morceaux.length !== NB_JOURS) return null;
  const scores = morceaux.map((x) => (x === '-' ? null : Number(x)));
  if (scores.some((s) => s !== null && !(Number.isInteger(s) && s >= 0 && s <= 100))) return null;
  return { prenom: nettoyerPrenom(m[1]), date: m[2], scores };
}

// ---------- Comparaison ----------

export type Issue = 'moi' | 'ami' | 'egalite';

export interface Duel {
  /** Jour comparé (le dernier jour du code de l'ami). */
  date: string;
  monScore: number | null;
  sonScore: number | null;
  maMoyenne: number;
  saMoyenne: number;
  issueJour: Issue;
  issueSemaine: Issue;
  /** Les deux à 90 % ou plus sur le jour : récompense « duo de choc ». */
  duoDeChoc: boolean;
  titre: string;
  message: string;
}

/** Même score = égalité ; un seul point d'écart suffit pour gagner (97 contre 98 : 98 gagne). */
function issue(moi: number, ami: number): Issue {
  if (moi === ami) return 'egalite';
  return moi > ami ? 'moi' : 'ami';
}

/**
 * Compare mes scores avec le code d'un ami, sur les mêmes jours que lui.
 * `mesScores` : mes scores des 7 jours finissant à `code.date`.
 */
export function comparer(mesScores: (number | null)[], code: CodeDefi): Duel {
  const monScore = mesScores[mesScores.length - 1] ?? null;
  const sonScore = code.scores[code.scores.length - 1] ?? null;
  const maMoyenne = moyenneSemaine(mesScores);
  const saMoyenne = moyenneSemaine(code.scores);
  const issueJour = issue(monScore ?? 0, sonScore ?? 0);
  const issueSemaine = issue(maMoyenne, saMoyenne);
  const duoDeChoc = monScore !== null && sonScore !== null && monScore >= 90 && sonScore >= 90;
  const ami = code.prenom;
  const pct = (s: number | null) => (s === null ? 'pas noté' : `${s} %`);

  let titre: string;
  let message: string;
  if (monScore === null && sonScore === null) {
    titre = 'Personne n’a noté ce jour-là';
    message = `Ni toi ni ${ami} n’avez noté vos repas. On remet ça demain ?`;
  } else if (duoDeChoc) {
    titre = issueJour === 'egalite' ? '🤝 Duo de choc, ex æquo !' : '🔥 Duo de choc !';
    message =
      issueJour === 'egalite'
        ? `${pct(monScore)} pour toi, ${pct(sonScore)} pour ${ami} : vous êtes tous les deux au top. Médaille d’équipe 🏅 !`
        : `Vous êtes tous les deux au-dessus de 90 % (${pct(monScore)} contre ${pct(sonScore)}). ${issueJour === 'moi' ? 'Tu gagnes d’un cheveu' : `${ami} gagne d’un cheveu`}, mais vous méritez tous les deux la médaille d’équipe 🏅 !`;
  } else if (issueJour === 'egalite') {
    titre = '🤝 Égalité !';
    message = `${pct(monScore)} contre ${pct(sonScore)} : impossible de vous départager. Continuez comme ça, le prochain jour fera la différence !`;
  } else if (issueJour === 'moi') {
    titre = '🏆 Tu gagnes la journée !';
    message =
      sonScore === null
        ? `${ami} n’a pas noté ses repas ce jour-là. Victoire facile, envoie-lui ton code pour le motiver !`
        : `${pct(monScore)} contre ${pct(sonScore)} : tu as été plus proche de ton objectif que ${ami}. Bien joué !`;
  } else {
    titre = `👏 ${ami} gagne la journée`;
    message =
      monScore === null
        ? `Tu n’as pas noté tes repas ce jour-là, ${ami} prend la victoire. Note tout aujourd’hui pour la revanche !`
        : `${pct(sonScore)} contre ${pct(monScore)} : ${ami} a fait un peu mieux. Ce n’est pas manger moins qui fait gagner, c’est viser juste. Revanche demain !`;
  }
  return { date: code.date, monScore, sonScore, maMoyenne, saMoyenne, issueJour, issueSemaine, duoDeChoc, titre, message };
}

/** « lun. 21/12 » à partir de « 2026-12-21 ». */
export function jourCourt(iso: string): string {
  const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  const d = new Date(`${iso}T12:00:00`);
  return `${JOURS[d.getDay()]} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

// ---------- Amis enregistrés et compteur de victoires ----------

/** Scores reçus d'un ami, jour par jour (YYYY-MM-DD → score, null = pas noté). */
export interface AmiDefi {
  scores: Record<string, number | null>;
  /** Dernier jour du dernier code reçu. */
  dernierJour: string;
}

/** Ajoute un code reçu : les jours déjà connus sont remplacés, sauf si le code est plus ancien que le dernier reçu. */
export function fusionnerCode(amis: Record<string, AmiDefi>, code: CodeDefi): Record<string, AmiDefi> {
  const avant = amis[code.prenom];
  const scores = { ...(avant?.scores ?? {}) };
  const ancien = !!avant && code.date < avant.dernierJour;
  code.scores.forEach((s, i) => {
    const jour = decalerJour(code.date, i - code.scores.length + 1);
    if (!ancien || !(jour in scores)) scores[jour] = s;
  });
  const dernierJour = avant && avant.dernierJour > code.date ? avant.dernierJour : code.date;
  return { ...amis, [code.prenom]: { scores, dernierJour } };
}

/** Reconstitue le code d'un ami à partir des scores enregistrés (7 jours finissant à son dernier jour). */
export function codeAmi(prenom: string, ami: AmiDefi): CodeDefi {
  return {
    prenom,
    date: ami.dernierJour,
    scores: Array.from({ length: NB_JOURS }, (_, i) => ami.scores[decalerJour(ami.dernierJour, i - NB_JOURS + 1)] ?? null),
  };
}

export interface Compteur {
  moi: number;
  ami: number;
  egalites: number;
  duosDeChoc: number;
}

/**
 * Compteur de victoires jour par jour contre un ami, sur tous les jours où on connaît son score.
 * `monScore(date)` donne mon score ce jour-là. Les jours où personne n'a noté ne comptent pas.
 */
export function compteurVictoires(ami: AmiDefi, monScore: (date: string) => number | null, avantLe: string): Compteur {
  const c: Compteur = { moi: 0, ami: 0, egalites: 0, duosDeChoc: 0 };
  for (const [date, sien] of Object.entries(ami.scores)) {
    if (date >= avantLe) continue; // on ne compare que des journées terminées
    const mien = monScore(date);
    if (mien === null && sien === null) continue;
    const r = issue(mien ?? 0, sien ?? 0);
    if (r === 'moi') c.moi++;
    else if (r === 'ami') c.ami++;
    else c.egalites++;
    if (mien !== null && sien !== null && mien >= 90 && sien >= 90) c.duosDeChoc++;
  }
  return c;
}

/** Valide les amis lus dans une sauvegarde ou dans le téléphone. */
export function lireAmis(v: unknown): Record<string, AmiDefi> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return {};
  const res: Record<string, AmiDefi> = {};
  for (const [prenom, a] of Object.entries(v as Record<string, unknown>)) {
    if (typeof a !== 'object' || a === null) continue;
    const { scores, dernierJour } = a as { scores?: unknown; dernierJour?: unknown };
    if (typeof dernierJour !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dernierJour) || typeof scores !== 'object' || scores === null) continue;
    const propres: Record<string, number | null> = {};
    for (const [d, s] of Object.entries(scores as Record<string, unknown>)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && (s === null || (typeof s === 'number' && s >= 0 && s <= 100))) propres[d] = s as number | null;
    }
    res[nettoyerPrenom(prenom)] = { scores: propres, dernierJour };
  }
  return res;
}
