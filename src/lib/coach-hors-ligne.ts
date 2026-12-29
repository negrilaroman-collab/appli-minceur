// Réponses du coach sans IA : quand Gemini est à court de quota, surchargé ou sans internet.
// Moins fin qu'une vraie IA, mais toujours utile : kcal restantes et idées de repas adaptées.
import type { ContexteCoach } from './ia-texte.ts';
import { alertesRepas, famillesInterdites } from './planning.ts';

type Moment = 'matin' | 'midi' | 'gouter' | 'soir';

interface Idee {
  nom: string;
  kcal: number;
  proteinesG: number;
  moments: Moment[];
  ingredients: string[];
}

export const IDEES_REPAS: Idee[] = [
  { nom: 'Fromage blanc 0 % + flocons d’avoine + fruits rouges', kcal: 300, proteinesG: 22, moments: ['matin', 'gouter'], ingredients: ['fromage blanc', 'avoine', 'fruits rouges'] },
  { nom: 'Omelette 3 œufs + pain complet', kcal: 380, proteinesG: 24, moments: ['matin', 'soir'], ingredients: ['oeuf', 'pain complet'] },
  { nom: 'Skyr + banane + amandes', kcal: 280, proteinesG: 20, moments: ['matin', 'gouter'], ingredients: ['skyr', 'banane', 'amande'] },
  { nom: 'Tartines de pain complet + jambon blanc + tomate', kcal: 330, proteinesG: 20, moments: ['matin', 'midi'], ingredients: ['pain complet', 'jambon', 'tomate'] },
  { nom: 'Poulet grillé + riz + haricots verts', kcal: 520, proteinesG: 42, moments: ['midi', 'soir'], ingredients: ['poulet', 'riz', 'haricots verts'] },
  { nom: 'Pavé de saumon + pommes de terre vapeur + brocolis', kcal: 560, proteinesG: 36, moments: ['midi', 'soir'], ingredients: ['saumon', 'pomme de terre', 'brocoli'] },
  { nom: 'Salade thon, lentilles, tomates, œuf dur', kcal: 450, proteinesG: 38, moments: ['midi', 'soir'], ingredients: ['thon', 'lentilles', 'tomate', 'oeuf'] },
  { nom: 'Pâtes complètes + sauce tomate + steak haché 5 %', kcal: 600, proteinesG: 40, moments: ['midi', 'soir'], ingredients: ['pâtes', 'tomate', 'steak haché', 'boeuf'] },
  { nom: 'Chili sin carne (haricots rouges, maïs, riz)', kcal: 500, proteinesG: 22, moments: ['midi', 'soir'], ingredients: ['haricots rouges', 'maïs', 'riz'] },
  { nom: 'Wok de tofu + légumes + nouilles de riz', kcal: 480, proteinesG: 24, moments: ['midi', 'soir'], ingredients: ['tofu', 'soja', 'légumes', 'nouilles de riz'] },
  { nom: 'Soupe de légumes + 2 œufs durs', kcal: 300, proteinesG: 16, moments: ['soir'], ingredients: ['légumes', 'oeuf'] },
  { nom: 'Cabillaud au four + courgettes + quinoa', kcal: 420, proteinesG: 35, moments: ['midi', 'soir'], ingredients: ['cabillaud', 'poisson', 'courgette', 'quinoa'] },
  { nom: 'Wrap poulet, crudités, sauce yaourt', kcal: 450, proteinesG: 32, moments: ['midi'], ingredients: ['tortilla', 'poulet', 'crudités', 'yaourt'] },
  { nom: 'Pomme + 20 g d’amandes', kcal: 200, proteinesG: 5, moments: ['gouter'], ingredients: ['pomme', 'amande'] },
  { nom: 'Yaourt grec nature + miel', kcal: 180, proteinesG: 10, moments: ['gouter', 'matin'], ingredients: ['yaourt grec', 'miel'] },
  { nom: 'Bâtonnets de carotte + houmous', kcal: 150, proteinesG: 5, moments: ['gouter'], ingredients: ['carotte', 'houmous', 'pois chiches'] },
];

export function momentDe(heure: number): Moment {
  if (heure < 10) return 'matin';
  if (heure < 15) return 'midi';
  if (heure < 18) return 'gouter';
  return 'soir';
}

/** 2 ou 3 idées qui tiennent dans les kcal restantes et respectent le régime / les allergies. */
export function ideesPour(reste: number, moment: Moment, regime?: string): Idee[] {
  const familles = famillesInterdites(regime);
  const permises = IDEES_REPAS.filter((i) => alertesRepas(i, familles).length === 0);
  const duMoment = permises.filter((i) => i.moments.includes(moment));
  const tiennent = duMoment.filter((i) => i.kcal <= Math.max(reste, 150));
  const choix = (tiennent.length ? tiennent : duMoment.sort((a, b) => a.kcal - b.kcal)).sort((a, b) => b.proteinesG / b.kcal - a.proteinesG / a.kcal);
  return choix.slice(0, 3);
}

const ENCAS = [
  { nom: 'un fruit', ingredients: [] },
  { nom: 'un yaourt nature', ingredients: ['yaourt'] },
  { nom: 'quelques amandes', ingredients: ['amande'] },
];

/** « un fruit, un yaourt nature ou quelques amandes », sans ce que la personne ne peut pas manger. */
function encasPermis(regime?: string): string {
  const familles = famillesInterdites(regime);
  const noms = ENCAS.filter((e) => !alertesRepas(e, familles).length).map((e) => e.nom);
  return noms.length > 1 ? `${noms.slice(0, -1).join(', ')} ou ${noms.at(-1)}` : noms[0];
}

/** Réponse simple, sans IA, à partir de la question et de la journée. */
export function reponseHorsLigne(question: string, c: ContexteCoach, heure: number = new Date().getHours()): string {
  const q = question.toLowerCase();
  const reste = Math.round(c.objectifKcal - c.kcalMangees);
  const resteProt = Math.max(0, Math.round(c.proteinesG - c.proteinesMangees));
  const lignes: string[] = [];
  const bonjour = c.prenom ? `${c.prenom}, ` : '';

  lignes.push(
    reste >= 0
      ? `${bonjour}il te reste environ ${reste} kcal aujourd’hui${resteProt ? `, dont ${resteProt} g de protéines à aller chercher` : ''}.`
      : `${bonjour}tu as dépassé ton objectif de ${-reste} kcal aujourd’hui. Pas grave : reste léger ce soir et reprends normalement demain.`,
  );

  if (/faim|grignot|craque|envie/.test(q)) {
    lignes.push(
      'Contre la faim entre les repas :',
      '- Un grand verre d’eau ou un thé, puis attends 10 minutes.',
      `- Si la faim reste : ${encasPermis(c.regime)}.`,
      '- Aux repas, mets plus de protéines et de légumes : ça cale plus longtemps.',
    );
  } else if (/combien|kcal|calorie/.test(q) && !/reste|ce soir|manger/.test(q)) {
    lignes.push(
      'Sans l’IA, je ne peux pas estimer ce plat précisément.',
      '- Pour un produit emballé, utilise le scanner dans l’onglet Repas (il marche sans IA).',
      '- Sinon, repose ta question quand l’IA remarche.',
    );
  } else if (/sport|séance|seance|muscu|courir|cardio/.test(q)) {
    lignes.push(
      'Pour le sport :',
      ...(c.sport?.prochaine
        ? [
            `- Ta prochaine séance : ${c.sport.prochaine.titre} (${c.sport.faites} sur ${c.sport.prevues} faites cette semaine).`,
            ...(c.sport.prochaine.exercices.length ? [`- Au programme : ${c.sport.prochaine.exercices.join(', ')}.`] : []),
            '- Lance-la depuis l’onglet Sport.',
          ]
        : ['- Suis la séance du jour dans l’onglet Sport.']),
      '- Mange des protéines dans les 2 heures après l’effort.',
      '- Bois bien, avant et après.',
    );
  } else if (reste > 0) {
    const moment = momentDe(heure);
    const idees = ideesPour(reste, moment, c.regime);
    if (idees.length) {
      lignes.push(idees.every((i) => i.kcal <= reste) ? 'Quelques idées qui rentrent dans ton budget :' : 'Les idées les plus proches (elles dépassent ce qu’il te reste, prends une plus petite part) :');
      for (const i of idees) lignes.push(`- ${i.nom} : environ ${i.kcal} kcal, ${i.proteinesG} g de protéines`);
    }
  }
  const texte = lignes.join('\n');
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}
