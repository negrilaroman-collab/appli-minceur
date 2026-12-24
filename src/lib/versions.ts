// Version de l'appli vue par les utilisateurs, et ce qu'elle apporte (la plus récente en premier).
// Sortir une version : ajouter une entrée ici et mettre le même numéro dans app.config.js (un test le vérifie).
export interface VersionAppli {
  numero: string;
  nouveautes: string[];
}

export const VERSIONS: VersionAppli[] = [
  {
    numero: '1.1',
    nouveautes: [
      '🔔 Rappels pour noter tes repas, faire ta séance et te peser (Android, dans Profil)',
      '💬 Le coach connaît maintenant ta semaine de sport, tes dernières séances et tes records',
      '⭐ Repas favoris, et copie des repas de la veille en deux gestes',
      '🍚 Aliments courants sans IA, budget conseillé pour chaque repas, portions en un geste',
      '🏷️ Scanner : alerte allergies et produits déjà scannés, même sans internet',
      '🎯 4 objectifs du jour, série avec joker, calendrier et trophées sur l’accueil',
      '🧠 Le coach se souvient de tes goûts, et tu choisis son ton',
      '📅 Menus réglables : frigo, budget, temps, recettes préférées et mode cuisine',
      '🛒 Liste de courses à cocher, avec tes propres articles',
      '🏆 Défi entre amis : classement du groupe et défi de la semaine',
      '📈 « Mon suivi » : semaines comparées, pesées à corriger, mensurations, photos à glisser',
      '🏖️ Pause fêtes ou vacances : objectif au maintien, puis retour automatique',
      '🏋️ Le programme de sport avance à ton rythme, plus avec le calendrier',
      '⏸ Séance interrompue ? Reprends-la où tu en étais, ou passe un exercice',
      '🩹 J’ai mal quelque part : le programme évite la zone qui fait mal',
      '⏱ Repos court, normal ou long entre les séries',
      '💾 L’accueil te prévient quand ta sauvegarde est trop vieille',
      '👋 Premier lancement guidé, étape par étape',
    ],
  },
];

export const VERSION = VERSIONS[0].numero;
