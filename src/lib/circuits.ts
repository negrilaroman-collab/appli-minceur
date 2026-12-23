// Séances minutées : échauffement, étirements, bonus, cardio guidé et séances créées soi-même.
// Tout devient une suite de segments (effort / repos) que le lecteur déroule. Sans React, pour les tests.
import type { PlanCardio } from './training.ts';

export interface Bloc {
  nom: string; // nom d'un exercice du catalogue
  secondes: number;
  precision?: string; // « jambe gauche »
}

export type Categorie = 'echauffement' | 'renfo' | 'cardio' | 'souplesse';

export interface Circuit {
  id: string;
  icone: string;
  titre: string;
  detail: string;
  niveau: 'Doux' | 'Moyen' | 'Intense';
  categorie: Categorie;
  tours: number;
  reposS: number;
  blocs: Bloc[];
}

/** Séance créée par l'utilisateur, enregistrée sur le téléphone. */
export interface CircuitPerso {
  id: string;
  titre: string;
  exercices: string[];
  effortS: number;
  reposS: number;
  tours: number;
}

export interface Segment {
  type: 'pret' | 'effort' | 'repos';
  nom: string;
  secondes: number;
  precision?: string;
  tour?: number;
}

const b = (secondes: number, ...noms: string[]): Bloc[] => noms.map((nom) => ({ nom, secondes }));

export const ECHAUFFEMENT: Circuit = {
  id: 'echauffement', icone: '🔥', titre: 'Échauffement', detail: 'Avant chaque séance, pour préparer les articulations', niveau: 'Doux', categorie: 'echauffement', tours: 1, reposS: 0,
  blocs: b(45, 'Marche sur place', 'Cercles de bras', 'Bird dog', 'Squat au poids du corps', 'Pont fessier', 'Montées de genoux'),
};

export const ETIREMENTS: Circuit = {
  id: 'etirements', icone: '🧘', titre: 'Étirements', detail: 'Après la séance ou avant de dormir', niveau: 'Doux', categorie: 'souplesse', tours: 1, reposS: 5,
  blocs: [
    { nom: 'Étirement arrière des cuisses', secondes: 40 },
    { nom: 'Étirement avant des cuisses', secondes: 30, precision: 'jambe droite' },
    { nom: 'Étirement avant des cuisses', secondes: 30, precision: 'jambe gauche' },
    { nom: 'Étirement des hanches', secondes: 30, precision: 'côté droit' },
    { nom: 'Étirement des hanches', secondes: 30, precision: 'côté gauche' },
    { nom: 'Posture du cobra', secondes: 30 },
    { nom: 'Posture de l’enfant', secondes: 50 },
  ],
};

export const BONUS: Circuit[] = [
  ECHAUFFEMENT,
  { id: 'reveil', icone: '☀️', titre: 'Réveil en douceur', detail: 'Pour les jours sans énergie', niveau: 'Doux', categorie: 'souplesse', tours: 1, reposS: 10, blocs: b(40, 'Marche sur place', 'Cercles de bras', 'Posture de l’enfant', 'Posture du cobra', 'Bird dog', 'Pont fessier') },
  { id: 'abdos', icone: '🎯', titre: 'Abdos et gainage', detail: 'Ventre et dos solides', niveau: 'Moyen', categorie: 'renfo', tours: 2, reposS: 15, blocs: b(30, 'Gainage planche', 'Crunch', 'Bird dog', 'Russian twist', 'Mountain climbers') },
  { id: 'jambes', icone: '🍑', titre: 'Jambes et fessiers', detail: 'Sans matériel, à la maison', niveau: 'Moyen', categorie: 'renfo', tours: 3, reposS: 15, blocs: b(35, 'Squat au poids du corps', 'Pont fessier', 'Fentes alternées', 'Montées sur pointes') },
  { id: 'dos', icone: '🪑', titre: 'Dos après le bureau', detail: 'Quand tu es resté assis longtemps', niveau: 'Doux', categorie: 'souplesse', tours: 2, reposS: 10, blocs: b(30, 'Bird dog', 'Superman au sol', 'Posture du cobra', 'Posture de l’enfant') },
  { id: 'cardio-doux', icone: '💧', titre: 'Cardio sans saut', detail: 'Pas de bruit pour les voisins', niveau: 'Moyen', categorie: 'cardio', tours: 3, reposS: 20, blocs: b(30, 'Marche sur place', 'Squat au poids du corps', 'Burpees sans saut', 'Pont fessier') },
  { id: 'hiit', icone: '⚡', titre: 'Cardio intense', detail: 'Court et costaud : échauffe-toi avant', niveau: 'Intense', categorie: 'cardio', tours: 4, reposS: 20, blocs: b(30, 'Montées de genoux', 'Burpees sans saut', 'Mountain climbers', 'Squat au poids du corps') },
  ETIREMENTS,
];

/** Déroule un circuit : 8 s pour se préparer, puis effort / repos, sans repos après le dernier effort. */
export function segmentsCircuit(c: Pick<Circuit, 'tours' | 'reposS' | 'blocs'>): Segment[] {
  const segments: Segment[] = [];
  for (let tour = 1; tour <= c.tours; tour++) {
    c.blocs.forEach((bloc) => {
      if (segments.length && c.reposS > 0) segments.push({ type: 'repos', nom: 'Repos', secondes: c.reposS, tour });
      segments.push({ type: 'effort', ...bloc, tour });
    });
  }
  return segments.length ? [{ type: 'pret', nom: 'Prépare-toi', secondes: 8 }, ...segments] : [];
}

/** Cardio du programme : échauffement, effort, retour au calme. La durée totale est celle annoncée. */
export function segmentsCardio(p: PlanCardio): Segment[] {
  if (p.type === 'continu') {
    return [
      { type: 'effort', nom: 'Échauffement', precision: 'allure tranquille', secondes: 180 },
      { type: 'effort', nom: 'Allure régulière', precision: 'tu dois pouvoir parler', secondes: (p.minutes - 5) * 60 },
      { type: 'repos', nom: 'Retour au calme', precision: 'ralentis doucement', secondes: 120 },
    ];
  }
  const tours = Array.from({ length: p.tours }, (_, i): Segment[] => [
    { type: 'effort', nom: 'Rapide !', precision: `accélération ${i + 1} sur ${p.tours}`, secondes: p.rapideS },
    { type: 'repos', nom: 'Lent', precision: 'récupère en bougeant', secondes: p.lentS },
  ]).flat();
  return [
    { type: 'effort', nom: 'Échauffement', precision: 'allure tranquille', secondes: 300 },
    ...tours,
    { type: 'repos', nom: 'Retour au calme', precision: 'ralentis doucement', secondes: 180 },
  ];
}

export function circuitDepuisPerso(p: CircuitPerso): Circuit {
  return {
    id: p.id, icone: '⭐', titre: p.titre, detail: `${p.exercices.length} exercice${p.exercices.length > 1 ? 's' : ''} · ${p.tours} tour${p.tours > 1 ? 's' : ''}`,
    niveau: 'Moyen', categorie: 'renfo', tours: p.tours, reposS: p.reposS, blocs: b(p.effortS, ...p.exercices),
  };
}

export const dureeTotale = (segments: Segment[]) => segments.reduce((t, s) => t + s.secondes, 0);
export const minutesCircuit = (c: Pick<Circuit, 'tours' | 'reposS' | 'blocs'>) => Math.max(1, Math.round(dureeTotale(segmentsCircuit(c)) / 60));

/** Segment en cours après `ecoule` secondes, et secondes restantes. null quand tout est fini. */
export function segmentAuTemps(segments: Segment[], ecoule: number): { indice: number; reste: number; debut: number } | null {
  let debut = 0;
  for (let indice = 0; indice < segments.length; indice++) {
    const fin = debut + segments[indice].secondes;
    if (ecoule < fin) return { indice, reste: fin - ecoule, debut };
    debut = fin;
  }
  return null;
}
