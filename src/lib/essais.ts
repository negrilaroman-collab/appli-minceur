// Modifications à valider dans « Minceur ESSAI » avant de sortir la version pour tout le monde.
// Ajouter une ligne par modification ; ne pas changer un `id` déjà publié (l'avis donné y est attaché).
export const VALIDATIONS_MINIMUM = 10;

/** Modifications notées 👎 : seulement dans l'appli d'essai, tant qu'elles ne sont pas revues (voir `disponible`). */
export const EN_ATTENTE = ['demarrage', 'reussie', 'modifier', 'photo', 'oubli', 'menus-reglages'] as const;
export type EnAttente = (typeof EN_ATTENTE)[number];

export interface Essai {
  id: string;
  titre: string;
  comment: string; // comment l'essayer, en une phrase
}

/** Rangées par partie de l'appli : la liste est longue. */
export const THEMES: { cle: string; nom: string; essais: Essai[] }[] = [
  {
    cle: 'accueil',
    nom: '🏠 Accueil',
    essais: [
      { id: 'demarrage', titre: 'Premier lancement guidé', comment: 'Les 4 étapes vues en ouvrant l’appli d’essai la première fois.' },
      { id: 'nouveautes', titre: '« Quoi de neuf » et numéro de version', comment: 'Bandeau de l’accueil, et tout en bas du Profil.' },
      { id: 'objectifs', titre: 'Objectifs du jour', comment: 'Accueil : 4 ronds à remplir. Touche « Eau » pour ajouter un verre.' },
      { id: 'reussie', titre: 'Journée réussie', comment: 'Remplis 3 objectifs sur 4 : des confettis, une fois par jour.' },
      { id: 'joker', titre: 'Joker de série', comment: 'Oublie un jour : ta flamme 🔥 continue (un joker tous les 7 jours).' },
      { id: 'regularite', titre: 'Ma régularité et son calendrier', comment: 'Touche la flamme en haut de l’accueil, puis un jour.' },
      { id: 'trophees', titre: 'Trophées', comment: 'En bas de « Ma régularité » : 12 trophées à gagner.' },
      { id: 'conseil', titre: 'Conseil qui s’adapte', comment: 'En bas de l’accueil : le soir, une idée de plat s’il te manque des protéines.' },
      { id: 'personnaliser', titre: 'Personnaliser l’accueil', comment: 'Tout en bas de l’accueil : masque les blocs inutiles.' },
      { id: 'rappels', titre: 'Rappels', comment: 'Profil › Rappels : active le dîner, puis envoie un rappel d’essai.' },
      { id: 'sauvegarde', titre: 'Rappel de sauvegarde', comment: 'Sur l’accueil, quand la dernière sauvegarde a plus de 14 jours.' },
    ],
  },
  {
    cle: 'telephone',
    nom: '📱 Téléphone',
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
  {
    cle: 'repas',
    nom: '🍽️ Repas',
    essais: [
      { id: 'aliments', titre: 'Aliments sans IA', comment: 'Repas › Aliments : tape « riz », règle la quantité et ajoute l’assiette.' },
      { id: 'budget', titre: 'Budget du repas', comment: 'En haut de Repas : ce qu’il reste, et combien viser pour ce repas.' },
      { id: 'annuler', titre: 'Annuler un ajout ou une suppression', comment: 'Ajoute ou supprime un repas, puis touche « Annuler » en bas (7 secondes).' },
      { id: 'portions', titre: 'Portions en un geste', comment: 'Touche un repas récent ou un favori : moitié, 1, 1,5 ou 2.' },
      { id: 'modifier', titre: 'Modifier un repas', comment: 'Touche un repas noté : quantité, changement de jour, copie.' },
      { id: 'favoris', titre: 'Repas favoris', comment: 'Repas : touche l’étoile d’un repas récent, il reste en tête.' },
      { id: 'copie', titre: 'Copier les repas d’hier', comment: 'Repas › « Copier les repas d’hier ».' },
      { id: 'semaines', titre: 'Semaines passées et restaurants', comment: 'Flèches ‹ › en haut de Repas. En mode restaurant, tes dernières adresses.' },
      { id: 'boissons', titre: 'Boissons dans Repas', comment: 'Choisis « Boisson » : eau et 14 boissons avec leur quantité.' },
      { id: 'photo', titre: 'Photo plus juste', comment: 'Après une photo : tape les grammes, choisis la part mangée.' },
      { id: 'oubli', titre: 'Aliment oublié sur la photo', comment: 'Après une photo : « + Un aliment oublié ».' },
      { id: 'etiquette', titre: 'Étiquette pour 100 g', comment: 'Repas › Manuel › « Étiquette (100 g) ».' },
      { id: 'allergies', titre: 'Alerte allergies au scanner', comment: 'Remplis « Régime ou allergies » dans Profil, puis scanne un produit.' },
      { id: 'scannes', titre: 'Produits déjà scannés', comment: 'Repas › Scanner : les 20 derniers sont gardés, même sans internet.' },
    ],
  },
  {
    cle: 'coach',
    nom: '💬 Coach',
    essais: [
      { id: 'coach-sport', titre: 'Coach qui connaît ton sport', comment: 'Demande au coach : « Quelle est ma prochaine séance ? »' },
      { id: 'ton', titre: 'Ton du coach', comment: 'Coach › Mon coach : Doux, Direct ou Drôle, puis pose une question.' },
      { id: 'memoire', titre: 'Mémoire du coach', comment: 'Écris « j’ai un airfryer et je n’aime pas le poisson » : « 🧠 Retenu » s’affiche.' },
      { id: 'autre', titre: 'Autre réponse', comment: 'Touche « 🔄 Autre » sous la dernière réponse du coach.' },
      { id: 'garder', titre: 'Réponses gardées', comment: 'Touche « 📌 Garder » sous une réponse, puis ouvre Mon coach.' },
      { id: 'coach-menus', titre: 'Coach qui connaît tes menus', comment: 'Prépare une semaine de menus, puis demande « je mange quoi ce soir ? ».' },
      { id: 'menus-reglages', titre: 'Réglages de la semaine', comment: 'Coach › Menus : frigo, nombre de personnes, temps de cuisine, petit budget.' },
      { id: 'menus-changer', titre: 'Changer un plat avec une raison', comment: 'Dans les menus, « 🔄 Changer » : plus rapide, moins cher, sans viande, sans cuisson.' },
      { id: 'preferees', titre: 'Recettes préférées', comment: 'Touche ♡ sur un plat des menus, puis ouvre « Préférées ».' },
      { id: 'echanger', titre: 'Échanger deux jours', comment: 'Dans les menus, « 🔄 Changer », puis un jour marqué ⇄.' },
      { id: 'cuisine', titre: 'Mode cuisine', comment: 'Ouvre une recette des menus › « 🍳 Cuisiner pas à pas ».' },
      { id: 'menus-annuler', titre: 'Annuler « Je mange ça »', comment: 'Dans les menus, touche « Je mange ça », puis « Annuler ».' },
      { id: 'courses', titre: 'Liste de courses à cocher', comment: 'Coach › Courses : coche des articles, puis « Masquer les cochés ».' },
      { id: 'courses-ajout', titre: 'Ajouter ses articles', comment: 'Dans Courses, écris « café, éponges » puis +.' },
      { id: 'courses-jour', titre: 'Courses à jour et partage du reste', comment: 'Change un plat, regarde « Plats changés », puis partage ce qui reste.' },
      { id: 'oeufs', titre: 'Allergie aux œufs reconnue', comment: 'Écris « allergie aux œufs » dans Profil, puis prépare une semaine de menus.' },
    ],
  },
  {
    cle: 'sport',
    nom: '🏋️ Sport',
    essais: [
      { id: 'rythme', titre: 'Sport à ton rythme', comment: 'Onglet Sport : tu es sur ta vraie semaine. Coche toutes les séances pour passer à la suivante.' },
      { id: 'reprise', titre: 'Reprendre une séance', comment: 'Lance une séance guidée, fais une série, quitte : Sport te propose de la reprendre.' },
      { id: 'passer', titre: 'Passer un exercice', comment: 'Pendant une séance guidée, touche « Passer cet exercice ».' },
      { id: 'gene', titre: 'J’ai mal quelque part', comment: 'Sport › « J’ai mal quelque part » : choisis une zone, les exercices changent.' },
      { id: 'repos', titre: 'Repos court, normal ou long', comment: 'Sous la séance, change le temps de repos : la durée suit.' },
    ],
  },
  {
    cle: 'defi',
    nom: '🏆 Défi',
    essais: [
      { id: 'classement', titre: 'Classement entre amis', comment: 'Défi entre amis : colle le score d’un ami, le classement apparaît.' },
      { id: 'groupe', titre: 'Un message pour tout le groupe', comment: 'Avec 2 amis ou plus : « Envoyer le classement ».' },
      { id: 'defi-semaine', titre: 'Défi de la semaine', comment: 'En haut du défi : un objectif commun qui change chaque lundi.' },
      { id: 'duel', titre: 'Duel jour par jour', comment: 'Touche un ami du classement pour comparer vos 7 jours.' },
      { id: 'relancer', titre: 'Relancer un ami', comment: 'Si son score est ancien : « Demander son score à… ».' },
    ],
  },
  {
    cle: 'suivi',
    nom: '📈 Suivi',
    essais: [
      { id: 'suivi', titre: 'Écran « Mon suivi »', comment: 'Accueil › carte Poids › « Voir tout mon suivi » : départ, objectif, prochaine étape.' },
      { id: 'courbe', titre: 'Courbe de poids tactile', comment: 'Touche la courbe pour lire une pesée. Essaie aussi « 6 mois ».' },
      { id: 'pesees', titre: 'Toutes mes pesées', comment: 'Mon suivi › Poids, en bas : ajoute, corrige ou efface une pesée.' },
      { id: 'comparer', titre: 'Semaines comparées', comment: 'Mon suivi › Semaines : poids, kcal, protéines, séances, avec l’écart.' },
      { id: 'detail-jour', titre: 'Détail d’un jour passé', comment: 'Mon suivi › Semaines : touche une barre pour revoir les repas.' },
      { id: 'jour-dur', titre: 'Ton jour le plus dur', comment: 'Mon suivi › Semaines, en bas, après 14 jours de repas notés.' },
      { id: 'mensurations', titre: 'Mensurations et leur courbe', comment: 'Mon suivi › Corps : tour de taille, poitrine, hanches, cuisse, bras.' },
      { id: 'trophees-poids', titre: 'Trophées de poids', comment: 'Mon suivi › Trophées.' },
      { id: 'partager', titre: 'Partager mes progrès', comment: 'Mon suivi › Trophées, en bas. Ton poids n’y est que si tu le choisis.' },
      { id: 'photos-glisser', titre: 'Photos avant/après à glisser', comment: 'Photos de progression › Comparer › « Glisser » (2 photos du même côté).' },
      { id: 'bilan', titre: 'Bilan de la semaine plus complet', comment: 'Sur l’accueil, 7 jours après le dernier bilan.' },
      { id: 'pause', titre: 'Pause fêtes ou vacances', comment: 'Profil, sous « Enregistrer » : 3, 7 ou 14 jours au maintien, retour tout seul.' },
      { id: 'profil', titre: 'Profil plus clair', comment: 'Profil : change une valeur, l’effet sur tes kcal s’affiche avant d’enregistrer.' },
    ],
  },
];

export const ESSAIS: Essai[] = THEMES.flatMap((t) => t.essais);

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
