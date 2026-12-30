// Modifications à valider dans « Minceur ESSAI » avant de sortir la version pour tout le monde.
// Ajouter une ligne par modification ; ne pas changer un `id` déjà publié (l'avis donné y est attaché).
export const VALIDATIONS_MINIMUM = 10;

/**
 * Pas encore validées : seulement dans l'appli d'essai (voir `disponible`).
 * Une modification reprise après un 👎 reçoit un nouvel `id` (« -2 »), pour repartir sans avis.
 */
export const EN_ATTENTE: string[] = ['recettes-maison', 'reps-sans-materiel', 'gros-repas', 'menus-gros-repas'];

export interface Essai {
  id: string;
  titre: string;
  comment: string; // comment l'essayer, en une phrase
}

/**
 * Rangées par partie de l'appli. À la sortie d'une version, retirer d'ici ce qu'elle contient :
 * la liste ne montre que ce qui attend un avis.
 * `sorti` : déjà chez tout le monde sans avoir été essayé, donc ne compte pas pour la prochaine version.
 */
export interface Theme {
  cle: string;
  nom: string;
  sorti?: boolean;
  essais: Essai[];
}
export const THEMES: Theme[] = [
  {
    cle: 'repas',
    nom: 'Repas',
    essais: [
      {
        id: 'recettes-maison',
        titre: 'Mes recettes maison',
        comment: 'Repas, Aliments, « Créer une recette » : mets les ingrédients et le nombre de parts, puis touche la recette pour noter ta part.',
      },
      {
        id: 'gros-repas',
        titre: 'Gros repas prévu',
        comment: 'Repas, « Gros repas prévu ? » : choisis le jour et la taille. Ce jour-là tu as plus de kcal, et les jours autour sont un peu allégés. L’accueil te le rappelle.',
      },
      {
        id: 'menus-gros-repas',
        titre: 'Les menus suivent le gros repas',
        comment: 'Annonce un gros repas, puis Coach, Menus : ce repas-là n’a rien à cuisiner, et chaque jour vise son propre objectif. Annule le gros repas : le plat revient.',
      },
    ],
  },
  {
    cle: 'sport',
    nom: 'Sport',
    essais: [
      {
        id: 'reps-sans-materiel',
        titre: 'Progresser sans matériel',
        comment: 'Sport, séance guidée à la maison : après un exercice, note ta meilleure série. La fois suivante, l’appli te dit combien viser. Tes records et leurs courbes sont dans Progrès.',
      },
    ],
  },
];

export const ESSAIS: Essai[] = THEMES.flatMap((t) => t.essais);

export type Avis = Record<string, 'oui' | 'non'>;

/** Les 👍 qui comptent pour sortir la prochaine version. */
export const nbValides = (avis: Avis, themes = THEMES) => themes.filter((t) => !t.sorti).flatMap((t) => t.essais).filter((e) => avis[e.id] === 'oui').length;

/** Texte à coller dans le projet pour donner son avis. */
export function texteAvis(avis: Avis, version: string, essais = ESSAIS): string {
  const liste = (v: 'oui' | 'non') => essais.filter((e) => avis[e.id] === v).map((e) => `- ${e.titre}`);
  const [oui, non] = [liste('oui'), liste('non')];
  const reste = essais.length - oui.length - non.length;
  return [
    `Mon avis sur l’appli d’essai v${version}`,
    ...(oui.length ? ['', `👍 Validé (${oui.length}) :`, ...oui] : []),
    ...(non.length ? ['', `👎 À revoir (${non.length}) :`, ...non] : []),
    ...(reste ? ['', `Pas encore essayé : ${reste}`] : []),
  ].join('\n');
}
