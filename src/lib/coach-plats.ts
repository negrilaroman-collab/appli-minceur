// Plats et questions rapides cachés dans les réponses du coach.
// Gemini termine son message par des lignes « [[REPAS|…]] », « [[SUITE|…]] » et « [[RETENIR|…]] » : l'appli les
// retire du texte et en fait des boutons ou des souvenirs. Du simple texte (et pas du JSON), pour garder la réponse qui s'écrit au fil de l'eau.
import type { Repas } from './donnees.ts';

export interface PlatCoach {
  nom: string;
  kcal: number;
  proteinesG: number;
  glucidesG: number;
  lipidesG: number;
  /** Moment indiqué par la personne (« ce midi j'ai mangé… »), sinon absent. */
  moment?: Repas['moment'];
}

export interface ReponseLue {
  texte: string;
  plats: PlatCoach[];
  suites: string[];
  /** Choses à retenir sur la personne (allergie, goût, habitude). */
  souvenirs: string[];
}

export const MAX_PLATS = 4;
export const MAX_SUITES = 3;
const KCAL_MAX = 5000;
const MOMENTS_CONNUS: Repas['moment'][] = ['petit-dej', 'dejeuner', 'diner', 'collation', 'boisson'];

const BALISE = /\[\[\s*(REPAS|SUITE|RETENIR)\s*\|([^\]]*)\]\]/gi;

/** « 450 », « 450 kcal », « 1 200 » ou « 400-500 » (milieu de la fourchette) → nombre entier. */
function nombre(s: string | undefined): number {
  const trouves = (s ?? '').replace(/(\d)[\s\u00a0\u202f](?=\d{3}(?!\d))/g, '$1').match(/\d+(?:[.,]\d+)?/g);
  if (!trouves) return 0;
  const [a, b] = trouves.map((x) => Number(x.replace(',', '.')));
  return Math.round(b !== undefined && b > a ? (a + b) / 2 : a);
}

const enleverGras = (t: string) => t.replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/^#{1,4}\s+/gm, '').replace(/^(\s*)\*\s+/gm, '$1- ');
const ranger = (t: string) => enleverGras(t).replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();

function lirePlat(contenu: string): PlatCoach | null {
  const cases = contenu.split('|').map((x) => x.trim());
  if (cases.length === 5 && /^\d/.test(cases[1])) cases.splice(1, 0, ''); // moment oublié : les kcal ne doivent pas se décaler
  const [nom, moment, kcal, p, g, l] = cases;
  const plat: PlatCoach = { nom: nom ?? '', kcal: nombre(kcal), proteinesG: nombre(p), glucidesG: nombre(g), lipidesG: nombre(l) };
  if (!plat.nom || plat.kcal <= 0 || plat.kcal > KCAL_MAX) return null;
  const connu = MOMENTS_CONNUS.find((m) => m === moment?.toLowerCase());
  return connu ? { ...plat, moment: connu } : plat;
}

/** Sépare le texte à afficher, les plats à ajouter au journal et les questions rapides. */
export function lireReponseCoach(brut: string): ReponseLue {
  const plats: PlatCoach[] = [];
  const suites: string[] = [];
  const souvenirs: string[] = [];
  const sans = brut.replace(BALISE, (_tout, type: string, contenu: string) => {
    if (type.toUpperCase() === 'REPAS') {
      const plat = lirePlat(contenu);
      if (plat && plats.length < MAX_PLATS && !plats.some((x) => x.nom === plat.nom)) plats.push(plat);
    } else if (type.toUpperCase() === 'RETENIR') {
      const s = contenu.trim();
      if (s && souvenirs.length < MAX_SUITES) souvenirs.push(s);
    } else {
      const s = contenu.trim();
      if (s && suites.length < MAX_SUITES && !suites.includes(s)) suites.push(s);
    }
    return '';
  });
  const texte = ranger(couperBaliseOuverte(sans));
  return { texte, plats: plats.length ? plats : platsDuTexte(texte), suites, souvenirs };
}

/** Balise pas encore fermée (réponse en train d'arriver, ou coupée) : on ne montre rien à partir de là. */
function couperBaliseOuverte(t: string): string {
  return t.replace(/\[\[[\s\S]*$/, '').replace(/\[$/, '');
}

/** Texte à montrer pendant que la réponse s'écrit. */
export function texteEnCours(brut: string): string {
  return ranger(couperBaliseOuverte(brut.replace(BALISE, '')));
}

/** Remet les balises dans l'historique envoyé à Gemini, pour qu'il garde l'habitude de les écrire. */
export function avecBalises(r: { texte: string; plats?: PlatCoach[]; suites?: string[] }): string {
  const lignes = [
    ...(r.plats ?? []).map((p) => `[[REPAS|${[p.nom, p.moment ?? '', p.kcal, p.proteinesG, p.glucidesG, p.lipidesG].join('|')}]]`),
    ...(r.suites ?? []).map((s) => `[[SUITE|${s}]]`),
  ];
  return lignes.length ? `${r.texte}\n\n${lignes.join('\n')}` : r.texte;
}

/**
 * Filet de sécurité quand il n'y a pas de balise (anciens messages, réponse sans IA) :
 * lit les lignes de liste « - Omelette aux légumes : environ 400 kcal, 28 g de protéines ».
 */
export function platsDuTexte(texte: string): PlatCoach[] {
  const plats: PlatCoach[] = [];
  for (const ligne of texte.split('\n')) {
    const m = ligne.match(/^\s*(?:[-•]|\d+[.)])\s*(.{3,90}?)\s*(?::|\(|—|–|,)\s*(?:environ|env\.?|~|≈)?\s*((?:\d[\d\s\u00a0\u202f]*)(?:\s*(?:-|–|à)\s*\d[\d\s\u00a0\u202f]*)?)\s*kcal/i);
    if (!m || /objectif|reste|total|par jour|budget|maximum|minimum/i.test(m[1])) continue;
    const prot = ligne.match(/(\d+)\s*g\s*(?:de\s+)?prot/i);
    const plat = lirePlat([m[1].replace(/\|/g, ' '), '', m[2], prot?.[1] ?? '', '', ''].join('|'));
    if (plat && plats.length < MAX_PLATS) plats.push(plat);
  }
  return plats;
}

/** Valeurs du journal pour la quantité mangée (0,5 = la moitié, 2 = double portion). */
export function platPourJournal(plat: PlatCoach, quantite: number) {
  const r = (x: number) => Math.round(x * quantite);
  const suffixe = quantite === 1 ? '' : quantite === 0.5 ? ' (moitié)' : ` (×${String(quantite).replace('.', ',')})`;
  return { nom: `${plat.nom}${suffixe}`, kcal: r(plat.kcal), proteinesG: r(plat.proteinesG), glucidesG: r(plat.glucidesG), lipidesG: r(plat.lipidesG) };
}

/** Questions proposées quand la conversation est vide, selon l'heure et ce qu'il reste à manger. */
export function suggestionsDuMoment(heure: number, reste: number): string[] {
  const repas =
    heure < 11 ? 'Idée de petit-déj riche en protéines' : heure < 15 ? 'Qu’est-ce que je mange ce midi ?' : heure < 18 ? 'Une collation qui cale sans exploser les kcal ?' : 'Qu’est-ce que je mange ce soir ?';
  return [
    repas,
    reste < 0 ? 'J’ai dépassé mon objectif, je fais quoi ?' : 'Fais le point sur ma journée',
    'Quelle est ma prochaine séance de sport ?',
    'J’ai mangé un kebab frites, combien ?',
    'J’ai faim entre les repas, que faire ?',
  ];
}
