// Fabrique un fichier de sauvegarde réaliste (dates autour d'aujourd'hui) pour les tests automatiques.
// Usage : node qa/sauvegarde-exemple.ts chemin/du/fichier.json
import { writeFileSync } from 'node:fs';

import { DONNEES_VIDES, type Donnees } from '../src/lib/donnees.ts';
import { INGREDIENTS_CUISINE } from '../src/lib/recettes.ts';
import { creerSauvegarde } from '../src/lib/sauvegarde.ts';

const jour = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const plats = [
  ['petit-dej', 'Flocons d’avoine et banane', 380, 12, 8, 62],
  ['dejeuner', 'Poulet riz brocolis', 620, 45, 14, 70],
  ['diner', 'Omelette et salade', 450, 28, 30, 10],
  ['collation', 'Yaourt grec', 150, 15, 5, 8],
] as const;

const donnees: Donnees = {
  ...DONNEES_VIDES,
  profil: {
    sexe: 'homme', age: 34, tailleCm: 178, poidsKg: 87.6, poidsCibleKg: 80, activite: 'leger', rythme: 'normal',
    niveauSport: 'debutant', lieuSport: 'maison', joursSport: 3, debutProgramme: jour(24),
  },
  repas: Array.from({ length: 7 }, (_, j) =>
    plats.map(([moment, nom, kcal, p, l, g], i) => ({ id: `ex-${j}-${i}`, date: jour(j), moment, nom, kcal: kcal + j * 10, proteinesG: p, lipidesG: l, glucidesG: g })),
  ).flat(),
  pesees: [24, 20, 17, 13, 10, 6, 3, 0].map((n, i) => ({ date: jour(n), poidsKg: Math.round((90.2 - i * 0.37) * 10) / 10 })),
  seancesFaites: [`${jour(24)}:1:0`, `${jour(24)}:1:1`, `${jour(24)}:2:0`],
  // Encore cachées dans la version publique : jouées par qa/android/essai/.
  historiqueReps: {
    'Pompes (genoux si besoin)': [[21, 6], [14, 8], [7, 11]].map(([j, n]) => ({ date: jour(j), n, ressenti: 'bien' as const })),
  },
  recettesMaison: [
    { id: 'ex-recette', nom: 'Curry de lentilles', parts: 4, ingredients: INGREDIENTS_CUISINE.slice(0, 3).map((aliment) => ({ aliment, grammes: 200 })) },
  ],
  eauMl: { [jour(0)]: 1250, [jour(1)]: 2000 },
};

writeFileSync(process.argv[2] ?? 'appli-minceur-sauvegarde-test.json', creerSauvegarde(donnees));
