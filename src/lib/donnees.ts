// Forme des données de l'appli (sans React, pour pouvoir la tester).
import type { Profil } from './nutrition.ts';
import type { AmiDefi } from './defi.ts';
import type { Lieu, Niveau } from './training.ts';
import type { TourTaille } from './seance-guidee.ts';

export interface ProfilComplet extends Profil {
  niveauSport: Niveau;
  lieuSport: Lieu;
  joursSport: number;
  debutProgramme: string; // ISO date
}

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
  charges?: Record<string, ChargeExo>; // dernière charge notée par exercice (séance guidée)
}

export interface ChargeExo {
  kg: number; // charge utilisée la dernière fois
  prochaineKg: number; // charge conseillée pour la prochaine fois
  date: string; // YYYY-MM-DD
}

export const DONNEES_VIDES: Donnees = { profil: null, repas: [], pesees: [], bilans: [], seancesFaites: [], eauMl: {}, pas: {}, santeConnectee: false };
