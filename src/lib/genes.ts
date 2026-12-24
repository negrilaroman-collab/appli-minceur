// Gênes physiques : exercices à éviter quand une zone fait mal. Pas de React ici pour pouvoir tester.
// Repère prudent et général, pas un avis médical.
export type Gene = 'genoux' | 'dos' | 'epaules' | 'poignets';

export const GENES: { valeur: Gene; texte: string }[] = [
  { valeur: 'genoux', texte: 'Genoux' },
  { valeur: 'dos', texte: 'Bas du dos' },
  { valeur: 'epaules', texte: 'Épaules' },
  { valeur: 'poignets', texte: 'Poignets' },
];

const A_EVITER: Record<Gene, string[]> = {
  genoux: ['Squat au poids du corps', 'Fentes alternées', 'Chaise contre le mur', 'Goblet squat', 'Fentes avec haltères', 'Squat barre ou presse', 'Mountain climbers', 'Montées de genoux', 'Burpees sans saut'],
  dos: ['Soulevé de terre roumain haltères', 'Soulevé de terre roumain', 'Squat barre ou presse', 'Superman au sol', 'Rowing avec une serviette ou sous une table', 'Rowing haltère un bras', 'Russian twist', 'Crunch', 'Relevés de genoux', 'Burpees sans saut'],
  epaules: ['Pompes (genoux si besoin)', 'Pompes', 'Dips sur chaise', 'Développé épaules haltères', 'Développé couché', 'Tirage vertical', 'Mountain climbers', 'Burpees sans saut'],
  poignets: ['Pompes (genoux si besoin)', 'Pompes', 'Dips sur chaise', 'Bird dog', 'Mountain climbers', 'Burpees sans saut'],
};

export const EXERCICES_SENSIBLES = A_EVITER;

/** Vrai si l'exercice sollicite une des zones qui font mal. */
export const aEviter = (nom: string, genes: Gene[] = []): boolean => genes.some((g) => A_EVITER[g].includes(nom));

export const lireGenes = (v: unknown): Gene[] => (Array.isArray(v) ? GENES.map((g) => g.valeur).filter((g) => v.includes(g)) : []);
