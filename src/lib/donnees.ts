// Forme des données de l'appli (sans React, pour pouvoir la tester).
import type { Profil } from './nutrition.ts';
import type { AmiDefi } from './defi.ts';
import type { BlocAccueil } from './accueil.ts';
import type { Lieu, Niveau, ReglageRepos } from './training.ts';
import type { TourTaille } from './seance-guidee.ts';
import type { CircuitPerso } from './circuits.ts';
import type { Mensurations } from './progres.ts';
import type { Gene } from './genes.ts';
import type { HistoriqueReps } from './reps.ts';
import type { Rappels } from './rappels.ts';
import type { CoachPerso } from './coach-perso.ts';
import type { RepasFavori } from './repas-rapides.ts';
import type { ProduitGarde } from './produit.ts';
import type { Recette } from './recettes.ts';
import type { PointCharge, SeanceNotee } from './journal-sport.ts';

export interface ProfilComplet extends Profil {
  niveauSport: Niveau;
  lieuSport: Lieu;
  joursSport: number;
  debutProgramme: string; // ISO date
  repasHabituels?: MomentRepas[]; // repas pris d'habitude ; absent = pas encore choisi (voir repasHabituels)
}

/** Un moment de repas, sans les boissons. */
export type MomentRepas = Exclude<Repas['moment'], 'boisson'>;

export interface Repas {
  id: string;
  date: string; // YYYY-MM-DD
  moment: 'petit-dej' | 'dejeuner' | 'diner' | 'collation' | 'boisson';
  nom: string;
  kcal: number;
  proteinesG: number;
  lipidesG: number;
  glucidesG: number;
}

export interface Pesee {
  date: string; // YYYY-MM-DD
  poidsKg: number;
}

export interface BilanEnregistre {
  date: string;
  kcalAvant: number;
  kcalApres: number;
  perteKg: number | null;
}

export interface Donnees {
  profil: ProfilComplet | null;
  repas: Repas[];
  pesees: Pesee[];
  bilans: BilanEnregistre[];
  seancesFaites: string[]; // clés « début du cycle:semaine:séance »
  eauMl: Record<string, number>; // eau bue par jour (YYYY-MM-DD → ml)
  pas: Record<string, number>; // pas par jour lus dans Health Connect
  santeConnectee: boolean;
  derniereSauvegarde?: string; // YYYY-MM-DD du dernier export
  amisDefi?: Record<string, AmiDefi>; // scores reçus des amis (défi), par prénom
  tourTaille?: TourTaille[]; // mesures du tour de taille, triées par date
  mensurations?: Mensurations; // poitrine, hanches, cuisse, bras
  charges?: Record<string, ChargeExo>; // dernière charge notée par exercice (séance guidée)
  historiqueCharges?: Record<string, PointCharge[]>; // toutes les charges notées, par exercice
  historiqueReps?: HistoriqueReps; // exercices sans charge : meilleure série de chaque jour
  journalSport?: SeanceNotee[]; // séances et activités faites, avec durée et kcal
  remplacements?: Record<string, string>; // exercice prévu → exercice choisi à la place
  circuitsPerso?: CircuitPerso[]; // séances créées par l'utilisateur
  semaineSport?: SemaineChoisie; // semaine choisie à la main (« Passer à la semaine… »)
  sansEchauffement?: boolean; // vrai si l'échauffement guidé est décoché
  genes?: Gene[]; // zones qui font mal : exercices adaptés
  reposSport?: ReglageRepos; // repos entre les séries (normal si absent)
  voixSport?: boolean; // vrai si la voix annonce les exercices
  favoris?: RepasFavori[]; // repas favoris, le dernier ajouté en premier
  rappels?: Rappels; // notifications choisies dans le Profil
  produitsScannes?: ProduitGarde[]; // derniers produits scannés, le plus récent en premier
  recettesMaison?: Recette[]; // plats cuisinés à la maison, le dernier créé en premier
  restos?: string[]; // derniers restaurants tapés, le plus récent en premier
  coach?: CoachPerso; // ton du coach, choses retenues, réponses et recettes gardées
  demarrage?: boolean; // vrai tant que « Pour bien démarrer » est affiché (nouveau profil)
  accueilMasque?: BlocAccueil[]; // blocs de l'accueil masqués par l'utilisateur
}

export interface SemaineChoisie {
  debut: string; // cycle concerné (debutProgramme) : un nouveau cycle repart de la semaine 1
  numero: number;
}

export interface ChargeExo {
  kg: number; // charge utilisée la dernière fois
  prochaineKg: number; // charge conseillée pour la prochaine fois
  date: string; // YYYY-MM-DD
}

/** Garde seulement les données (sans les fonctions du store) : c'est ce qui part dans la sauvegarde. */
export function extraireDonnees(d: Donnees): Donnees {
  const { profil, repas, pesees, bilans, seancesFaites, eauMl, pas, santeConnectee, derniereSauvegarde, amisDefi, tourTaille, charges, historiqueCharges, historiqueReps, journalSport, remplacements, circuitsPerso, semaineSport, sansEchauffement, favoris, rappels, produitsScannes, restos, demarrage, genes, reposSport, coach, accueilMasque, mensurations, voixSport, recettesMaison } = d;
  // `Required` : si on ajoute une donnée plus haut sans la mettre ici, TypeScript le signale.
  const toutes: { [K in keyof Required<Donnees>]: Donnees[K] } = { profil, repas, pesees, bilans, seancesFaites, eauMl, pas, santeConnectee, derniereSauvegarde, amisDefi, tourTaille, charges, historiqueCharges, historiqueReps, journalSport, remplacements, circuitsPerso, semaineSport, sansEchauffement, favoris, rappels, produitsScannes, restos, demarrage, genes, reposSport, coach, accueilMasque, mensurations, voixSport, recettesMaison };
  return toutes;
}

export const DONNEES_VIDES: Donnees = { profil: null, repas: [], pesees: [], bilans: [], seancesFaites: [], eauMl: {}, pas: {}, santeConnectee: false };
