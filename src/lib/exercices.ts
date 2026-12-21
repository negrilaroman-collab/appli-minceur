// Consignes courtes pour chaque exercice du programme, pour les débutants.

const CONSIGNES: Record<string, string> = {
  'Squat au poids du corps': 'Pieds largeur d’épaules, descends comme pour t’asseoir sur une chaise, dos droit, genoux dans l’axe des pieds. Talons au sol.',
  'Fentes alternées': 'Grand pas en avant, descends jusqu’à ce que les deux genoux fassent un angle droit. Buste droit, genou avant au-dessus de la cheville.',
  'Pont fessier': 'Allongé sur le dos, genoux pliés. Pousse dans les talons pour monter les fesses, serre-les 1 s en haut, redescends lentement.',
  'Pompes (genoux si besoin)': 'Mains un peu plus larges que les épaules, corps bien droit de la tête aux genoux (ou aux pieds). Descends la poitrine près du sol.',
  'Rowing avec une serviette ou sous une table': 'Sous une table solide, tire ta poitrine vers le bord en serrant les omoplates. Corps gainé. Si la table bouge, utilise une serviette dans une porte fermée.',
  'Superman au sol': 'À plat ventre, lève en même temps bras et jambes de quelques centimètres, tiens 2 s, redescends. Regarde le sol pour protéger la nuque.',
  'Gainage planche': 'Sur les avant-bras et la pointe des pieds, corps bien aligné, ventre et fesses serrés. Ne laisse pas le bas du dos se creuser. Respire normalement.',
  'Mountain climbers': 'En position de pompe, ramène un genou vers la poitrine puis l’autre, en alternant vite. Garde les hanches basses.',
  'Goblet squat': 'Tiens un haltère contre la poitrine, coudes vers le bas. Descends en gardant le buste droit et les genoux dans l’axe des pieds.',
  'Fentes avec haltères': 'Un haltère dans chaque main, bras le long du corps. Grand pas en avant, descends le genou arrière près du sol, remonte en poussant sur le talon avant.',
  'Soulevé de terre roumain haltères': 'Jambes presque tendues, pousse les fesses en arrière en gardant le dos plat, haltères le long des cuisses. Remonte en serrant les fesses.',
  'Pompes': 'Mains un peu plus larges que les épaules, corps droit de la tête aux pieds. Descends la poitrine près du sol, coudes à 45° du corps.',
  'Rowing haltère un bras': 'Une main et un genou sur un banc ou une chaise, dos plat. Tire l’haltère vers la hanche en serrant l’omoplate, redescends lentement.',
  'Développé épaules haltères': 'Assis ou debout, haltères à hauteur d’oreilles. Pousse vers le haut sans cambrer le dos, redescends contrôlé.',
  'Russian twist': 'Assis, buste un peu penché en arrière, pieds au sol (ou levés si c’est facile). Tourne le buste d’un côté puis de l’autre, dos droit.',
  'Squat barre ou presse': 'Barre sur le haut du dos (ou presse), pieds largeur d’épaules. Descends au moins jusqu’à cuisses parallèles, dos droit, genoux dans l’axe.',
  'Soulevé de terre roumain': 'Barre contre les cuisses, jambes presque tendues. Pousse les fesses en arrière dos plat, la barre glisse le long des jambes. Remonte en serrant les fesses.',
  'Leg curl': 'Sur la machine, ramène les talons vers les fesses sans décoller les hanches, redescends lentement (2-3 s).',
  'Développé couché': 'Allongé, omoplates serrées, pieds au sol. Descends la barre au milieu de la poitrine, pousse vers le haut. Demande quelqu’un pour t’assurer si c’est lourd.',
  'Tirage vertical': 'Tire la barre vers le haut de la poitrine en abaissant les coudes, sans te balancer. Remonte en contrôlant.',
  'Rowing assis': 'Dos droit, tire la poignée vers le ventre en serrant les omoplates, coudes près du corps. Ne te penche pas en arrière.',
  'Relevés de genoux': 'Suspendu ou sur la chaise romaine, monte les genoux vers la poitrine sans balancer, redescends lentement.',
};

export function consigneExercice(nom: string): string {
  return CONSIGNES[nom] ?? 'Mouvement lent et contrôlé, dos droit. Arrête si tu as mal (douleur vive, pas juste la fatigue).';
}

/** Recherche YouTube en français pour voir l'exercice en vidéo (pas de clé, pas de frais). */
export function lienVideo(nom: string): string {
  const termes = nom.replace(/\(.*?\)/g, '').trim();
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${termes} exercice technique`)}`;
}

/** Texte « 1:05 » pour un nombre de secondes. */
export function formatMinuteur(secondes: number): string {
  const s = Math.max(0, Math.ceil(secondes));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
