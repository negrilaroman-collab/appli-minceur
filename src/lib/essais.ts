// Modifications à valider dans « Minceur ESSAI » avant de sortir la version pour tout le monde.
// Ajouter une ligne par modification ; ne pas changer un `id` déjà publié (l'avis donné y est attaché).
export const VALIDATIONS_MINIMUM = 10;

export interface Essai {
  id: string;
  titre: string;
  comment: string; // comment l'essayer, en une phrase
}

export const ESSAIS: Essai[] = [
  { id: 'rythme', titre: 'Sport à ton rythme', comment: 'Onglet Sport : tu es sur ta vraie semaine. Coche toutes les séances pour passer à la suivante.' },
  { id: 'reprise', titre: 'Reprendre une séance', comment: 'Lance une séance guidée, fais une série, quitte : Sport te propose de la reprendre.' },
  { id: 'gene', titre: 'J’ai mal quelque part', comment: 'Sport › « J’ai mal quelque part » : choisis une zone, les exercices changent.' },
  { id: 'repos', titre: 'Repos court, normal ou long', comment: 'Sous la séance, change le temps de repos : la durée suit.' },
  { id: 'passer', titre: 'Passer un exercice', comment: 'Pendant une séance guidée, touche « Passer cet exercice ».' },
  { id: 'rappels', titre: 'Rappels', comment: 'Profil › Rappels : active le dîner, puis envoie un rappel d’essai.' },
  { id: 'coach-sport', titre: 'Coach qui connaît ton sport', comment: 'Demande au coach : « Quelle est ma prochaine séance ? »' },
  { id: 'favoris', titre: 'Repas favoris', comment: 'Repas : touche l’étoile d’un repas récent, il reste en tête.' },
  { id: 'copie', titre: 'Copier les repas d’hier', comment: 'Repas › « Copier les repas d’hier ».' },
  { id: 'sauvegarde', titre: 'Rappel de sauvegarde', comment: 'Sur l’accueil, quand la dernière sauvegarde a plus de 14 jours.' },
  { id: 'demarrage', titre: 'Premier lancement guidé', comment: 'Les 4 étapes vues en ouvrant l’appli d’essai la première fois.' },
  { id: 'nouveautes', titre: '« Quoi de neuf » et numéro de version', comment: 'Bandeau de l’accueil, et tout en bas du Profil.' },
];

export type Avis = Record<string, 'oui' | 'non'>;

export const nbValides = (avis: Avis) => ESSAIS.filter((e) => avis[e.id] === 'oui').length;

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
