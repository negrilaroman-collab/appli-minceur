// Catalogue des exercices : zone travaillée, muscles, matériel. Sert à proposer des remplacements
// et à créer ses propres séances. Pas de React ici pour pouvoir tester avec `npm test`.
import type { Lieu } from './training.ts';

export type Zone = 'bas' | 'pousser' | 'tirer' | 'abdos' | 'cardio' | 'souplesse';

export const ZONES: { valeur: Zone; texte: string }[] = [
  { valeur: 'bas', texte: 'Jambes et fessiers' },
  { valeur: 'pousser', texte: 'Pecs et épaules' },
  { valeur: 'tirer', texte: 'Dos et biceps' },
  { valeur: 'abdos', texte: 'Abdos' },
  { valeur: 'cardio', texte: 'Cardio' },
  { valeur: 'souplesse', texte: 'Souplesse' },
];

export interface FicheExo {
  zone: Zone;
  muscles: string;
  /** Matériel minimum : rien, des haltères, ou les machines de la salle. */
  materiel: 'rien' | 'halteres' | 'salle';
  /** Tenu en secondes plutôt que compté en répétitions. */
  enSecondes?: boolean;
  /** Petit repère pour choisir (ex. « doux pour les genoux »). */
  note?: string;
}

const DOUX = 'doux pour les genoux';

export const CATALOGUE: Record<string, FicheExo> = {
  'Squat au poids du corps': { zone: 'bas', muscles: 'cuisses, fessiers', materiel: 'rien' },
  'Fentes alternées': { zone: 'bas', muscles: 'cuisses, fessiers', materiel: 'rien' },
  'Pont fessier': { zone: 'bas', muscles: 'fessiers, arrière des cuisses', materiel: 'rien', note: DOUX },
  'Chaise contre le mur': { zone: 'bas', muscles: 'cuisses', materiel: 'rien', enSecondes: true },
  'Montées sur pointes': { zone: 'bas', muscles: 'mollets', materiel: 'rien', note: DOUX },
  'Goblet squat': { zone: 'bas', muscles: 'cuisses, fessiers', materiel: 'halteres' },
  'Fentes avec haltères': { zone: 'bas', muscles: 'cuisses, fessiers', materiel: 'halteres' },
  'Soulevé de terre roumain haltères': { zone: 'bas', muscles: 'fessiers, arrière des cuisses', materiel: 'halteres', note: DOUX },
  'Squat barre ou presse': { zone: 'bas', muscles: 'cuisses, fessiers', materiel: 'salle' },
  'Soulevé de terre roumain': { zone: 'bas', muscles: 'fessiers, arrière des cuisses', materiel: 'salle', note: DOUX },
  'Leg curl': { zone: 'bas', muscles: 'arrière des cuisses', materiel: 'salle' },

  'Pompes (genoux si besoin)': { zone: 'pousser', muscles: 'pecs, triceps', materiel: 'rien', note: 'plus facile sur les genoux' },
  Pompes: { zone: 'pousser', muscles: 'pecs, triceps', materiel: 'rien' },
  'Dips sur chaise': { zone: 'pousser', muscles: 'triceps, épaules', materiel: 'rien' },
  'Développé épaules haltères': { zone: 'pousser', muscles: 'épaules, triceps', materiel: 'halteres' },
  'Développé couché': { zone: 'pousser', muscles: 'pecs, triceps', materiel: 'salle' },

  'Rowing avec une serviette ou sous une table': { zone: 'tirer', muscles: 'dos, biceps', materiel: 'rien' },
  'Superman au sol': { zone: 'tirer', muscles: 'bas du dos, fessiers', materiel: 'rien' },
  'Rowing haltère un bras': { zone: 'tirer', muscles: 'dos, biceps', materiel: 'halteres' },
  'Curl biceps haltères': { zone: 'tirer', muscles: 'biceps', materiel: 'halteres' },
  'Tirage vertical': { zone: 'tirer', muscles: 'dos, biceps', materiel: 'salle' },
  'Rowing assis': { zone: 'tirer', muscles: 'dos, biceps', materiel: 'salle' },

  'Gainage planche': { zone: 'abdos', muscles: 'ventre, dos', materiel: 'rien', enSecondes: true },
  'Bird dog': { zone: 'tirer', muscles: 'bas du dos, ventre', materiel: 'rien', note: 'idéal pour débuter' },
  Crunch: { zone: 'abdos', muscles: 'abdos', materiel: 'rien' },
  'Russian twist': { zone: 'abdos', muscles: 'abdos sur les côtés', materiel: 'rien' },
  'Relevés de genoux': { zone: 'abdos', muscles: 'bas du ventre', materiel: 'salle' },
  'Mountain climbers': { zone: 'abdos', muscles: 'ventre, souffle', materiel: 'rien', enSecondes: true },

  'Marche sur place': { zone: 'cardio', muscles: 'souffle, tout doux', materiel: 'rien', enSecondes: true },
  'Montées de genoux': { zone: 'cardio', muscles: 'souffle, cuisses', materiel: 'rien', enSecondes: true },
  'Burpees sans saut': { zone: 'cardio', muscles: 'tout le corps', materiel: 'rien' },

  'Cercles de bras': { zone: 'souplesse', muscles: 'épaules', materiel: 'rien', enSecondes: true },
  'Étirement arrière des cuisses': { zone: 'souplesse', muscles: 'arrière des cuisses, dos', materiel: 'rien', enSecondes: true },
  'Étirement avant des cuisses': { zone: 'souplesse', muscles: 'avant des cuisses', materiel: 'rien', enSecondes: true },
  'Étirement des hanches': { zone: 'souplesse', muscles: 'hanches', materiel: 'rien', enSecondes: true },
  'Posture de l’enfant': { zone: 'souplesse', muscles: 'dos, épaules', materiel: 'rien', enSecondes: true },
  'Posture du cobra': { zone: 'souplesse', muscles: 'ventre, dos', materiel: 'rien', enSecondes: true },
};

const RANG = { rien: 0, halteres: 1, salle: 2 };
const RANG_LIEU: Record<Lieu, number> = { maison: 0, halteres: 1, salle: 2 };

/** Vrai si l'exercice est faisable avec le matériel de ce lieu. */
export function faisable(nom: string, lieu: Lieu): boolean {
  const f = CATALOGUE[nom];
  return !!f && RANG[f.materiel] <= RANG_LIEU[lieu];
}

/** Exercices de la même zone, faisables ici, qui ne sont pas déjà dans la séance. */
export function alternatives(nom: string, lieu: Lieu, dejaDansLaSeance: string[] = []): string[] {
  const f = CATALOGUE[nom];
  if (!f) return [];
  return Object.keys(CATALOGUE).filter((n) => n !== nom && CATALOGUE[n].zone === f.zone && faisable(n, lieu) && !dejaDansLaSeance.includes(n));
}
