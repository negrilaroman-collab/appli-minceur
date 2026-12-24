// Modifications à valider dans « Minceur ESSAI » avant de sortir la version pour tout le monde.
// Ajouter une ligne par modification ; ne pas changer un `id` déjà publié (l'avis donné y est attaché).
export const VALIDATIONS_MINIMUM = 10;

/**
 * Pas encore validées : seulement dans l'appli d'essai (voir `disponible`).
 * Une modification reprise après un 👎 reçoit un nouvel `id` (« -2 »), pour repartir sans avis.
 */
export const EN_ATTENTE = ['demarrage-2', 'reussie-2', 'modifier-2', 'photo-2', 'oubli-2', 'menus-reglages-2', 'repas-habituels'] as const;
export type EnAttente = (typeof EN_ATTENTE)[number];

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
export const THEMES: { cle: string; nom: string; sorti?: boolean; essais: Essai[] }[] = [
  {
    cle: 'repas',
    nom: '🍽️ Repas',
    essais: [
      { id: 'modifier-2', titre: 'Modifier un repas (revu)', comment: 'Repas : touche un repas noté, change les kcal puis le nom. Les autres valeurs suivent, et tu peux les corriger.' },
      { id: 'repas-habituels', titre: 'Mes repas habituels', comment: 'Profil › Mes repas habituels : choisis les tiens, puis regarde le budget dans Repas.' },
      { id: 'photo-2', titre: 'Photo plus juste (revu)', comment: 'Repas › Photo : tape les grammes, choisis la part mangée. Change d’onglet : rien n’est perdu.' },
      { id: 'oubli-2', titre: 'Aliment oublié sur la photo (revu)', comment: 'Après une photo : « + Ajouter un aliment oublié ». L’IA l’estime s’il n’est pas dans la liste.' },
      { id: 'clavier', titre: 'Clavier qui ne cache plus les cases', comment: 'Modifier un repas, restaurant, séance guidée : écris dans une case du bas, elle reste visible.' },
    ],
  },
  {
    cle: 'accueil',
    nom: '🏠 Accueil',
    essais: [
      { id: 'reussie-2', titre: 'Confettis à chaque objectif (revu)', comment: 'Remplis un objectif, même depuis Repas : la fête grandit à chaque objectif.' },
      { id: 'demarrage-2', titre: 'Premier lancement guidé (revu)', comment: 'Touche « Essayer » : rien n’est enregistré. Nouveau : tu choisis les repas que tu prends.' },
      { id: 'objectif-repas', titre: 'Objectif Repas adapté', comment: 'Accueil › Objectifs du jour : le rond Repas suit tes repas habituels et n’impose plus 3 repas.' },
    ],
  },
  {
    cle: 'coach',
    nom: '💬 Coach',
    essais: [
      { id: 'menus-reglages-2', titre: 'Réglages de la semaine (revu)', comment: 'Coach › Menus › ⚙ Modifier : coche les repas que tu prends. Chaque jour atteint ton objectif, jusqu’à la fin de la semaine.' },
      { id: 'portions-menus', titre: 'Portions ajustées à ton objectif', comment: 'Coach › Menus déjà prêts : « Ajuster les portions », puis regarde le total de chaque jour.' },
    ],
  },
  {
    cle: 'telephone',
    nom: '📱 Téléphone',
    sorti: true,
    essais: [
      { id: 'widget', titre: 'Widgets', comment: 'Profil › « Sur ton téléphone » : ajoute « Petit » ou « Ma journée » à ton écran d’accueil.' },
      { id: 'partage-photo', titre: 'Partager une photo vers l’appli', comment: 'Dans ta galerie : une photo de plat › Partager › Minceur ESSAI.' },
      { id: 'verrou', titre: 'Verrou par empreinte', comment: 'Profil › « Verrouiller l’appli », puis ferme et rouvre l’appli.' },
      { id: 'voix', titre: 'Voix pendant les séances', comment: 'Lance une séance, touche « 🔇 Voix coupée » : elle annonce exercices et repos.' },
      { id: 'vibrations', titre: 'Petites vibrations', comment: 'Touche un bouton ou ajoute un repas : une vibration légère confirme.' },
      { id: 'pdf', titre: 'Bilan en PDF', comment: 'Mon suivi › Trophées, tout en bas : « 📄 Créer mon bilan ».' },
      { id: 'envoi-sante', titre: 'Envoi vers Health Connect', comment: 'Profil › « Envoyer vers Health Connect », puis regarde dans Samsung Health ou Google Fit.' },
    ],
  },
];

export const ESSAIS: Essai[] = THEMES.flatMap((t) => t.essais);

export type Avis = Record<string, 'oui' | 'non'>;

/** Les 👍 qui comptent pour sortir la prochaine version. */
export const nbValides = (avis: Avis) => THEMES.filter((t) => !t.sorti).flatMap((t) => t.essais).filter((e) => avis[e.id] === 'oui').length;

/** Texte à coller dans le projet pour donner son avis. */
export function texteAvis(avis: Avis, version: string): string {
  const liste = (v: 'oui' | 'non') => ESSAIS.filter((e) => avis[e.id] === v).map((e) => `- ${e.titre}`);
  const [oui, non] = [liste('oui'), liste('non')];
  const reste = ESSAIS.length - oui.length - non.length;
  return [
    `Mon avis sur l’appli d’essai v${version}`,
    ...(oui.length ? ['', `👍 Validé (${oui.length}) :`, ...oui] : []),
    ...(non.length ? ['', `👎 À revoir (${non.length}) :`, ...non] : []),
    ...(reste ? ['', `Pas encore essayé : ${reste}`] : []),
  ].join('\n');
}
