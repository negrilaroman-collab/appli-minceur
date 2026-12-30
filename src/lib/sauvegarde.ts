// Sauvegarde / restauration : transforme les données en fichier texte (JSON) et relit ce fichier.
// Pas de React ici pour pouvoir tester avec `npm test`.
import { lireMasques } from './accueil.ts';
import { lireAmis } from './defi.ts';
import { DONNEES_VIDES, type ChargeExo, type Donnees } from './donnees.ts';
import { lireCoachPerso } from './coach-perso.ts';
import type { CircuitPerso } from './circuits.ts';
import { CATALOGUE } from './catalogue.ts';
import type { PointCharge, SeanceNotee } from './journal-sport.ts';
import { lireMensurations } from './progres.ts';
import { lireGenes } from './genes.ts';
import { lireGrosRepas } from './gros-repas.ts';
import { lireReps } from './reps.ts';
import { lireProduitsGardes } from './produit.ts';
import { lireRappels } from './rappels.ts';
import { lireRecettes } from './recettes.ts';
import type { RepasFavori } from './repas-rapides.ts';
import type { TourTaille } from './seance-guidee.ts';

export const FORMAT_SAUVEGARDE = 'appli-minceur-sauvegarde';
export const VERSION_SAUVEGARDE = 1;

interface FichierSauvegarde {
  format: typeof FORMAT_SAUVEGARDE;
  version: number;
  creeLe: string; // date et heure ISO
  donnees: Donnees;
}

export interface Resume {
  repas: number;
  pesees: number;
  jours: number; // jours différents avec au moins un repas
  premierJour: string | null;
  dernierJour: string | null;
  aUnProfil: boolean;
}

export type Lecture = { ok: true; donnees: Donnees; creeLe: string; resume: Resume } | { ok: false; erreur: string };

export function nomFichierSauvegarde(date: string): string {
  return `appli-minceur-sauvegarde-${date}.json`;
}

/** Texte du fichier de sauvegarde. La clé Gemini n'y est jamais (elle reste dans le coffre du téléphone). */
export function creerSauvegarde(donnees: Donnees, maintenant: Date = new Date()): string {
  const fichier: FichierSauvegarde = {
    format: FORMAT_SAUVEGARDE,
    version: VERSION_SAUVEGARDE,
    creeLe: maintenant.toISOString(),
    donnees,
  };
  return JSON.stringify(fichier);
}

export function resumer(d: Donnees): Resume {
  const jours = [...new Set(d.repas.map((r) => r.date))].sort();
  const dates = [...jours, ...d.pesees.map((p) => p.date)].sort();
  return {
    repas: d.repas.length,
    pesees: d.pesees.length,
    jours: jours.length,
    premierJour: dates[0] ?? null,
    dernierJour: dates[dates.length - 1] ?? null,
    aUnProfil: !!d.profil,
  };
}

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const estDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const estNombre = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function tableNombres(v: unknown): Record<string, number> {
  if (!estObjet(v)) return {};
  return Object.fromEntries(Object.entries(v).filter(([k, n]) => estDate(k) && estNombre(n))) as Record<string, number>;
}

const MOMENTS_REPAS: Donnees['repas'][number]['moment'][] = ['petit-dej', 'dejeuner', 'diner', 'collation', 'boisson'];

const TYPES_SEANCE = ['muscu', 'cardio', 'souplesse', 'activite'];

/** Partie sport : journal, historique des charges, exercices remplacés, séances créées. */
function lireSport(d: Record<string, unknown>, donnees: Donnees): void {
  const journal = (Array.isArray(d.journalSport) ? d.journalSport : []).filter(
    (s): s is SeanceNotee =>
      estObjet(s) && typeof s.id === 'string' && estDate(s.date) && typeof s.titre === 'string' && TYPES_SEANCE.includes(s.type as string) && estNombre(s.dureeMin) && estNombre(s.kcal),
  );
  if (journal.length) donnees.journalSport = journal;
  if (estObjet(d.historiqueCharges)) {
    const historique: Record<string, PointCharge[]> = {};
    for (const [nom, liste] of Object.entries(d.historiqueCharges)) {
      const points = (Array.isArray(liste) ? liste : []).filter((p): p is PointCharge => estObjet(p) && estDate(p.date) && estNombre(p.kg));
      if (points.length) historique[nom] = points;
    }
    if (Object.keys(historique).length) donnees.historiqueCharges = historique;
  }
  const reps = lireReps(d.historiqueReps);
  if (Object.keys(reps).length) donnees.historiqueReps = reps;
  if (estObjet(d.remplacements)) {
    const choix = Object.entries(d.remplacements).filter((r): r is [string, string] => r[0] in CATALOGUE && typeof r[1] === 'string' && r[1] in CATALOGUE);
    if (choix.length) donnees.remplacements = Object.fromEntries(choix);
  }
  const circuits = (Array.isArray(d.circuitsPerso) ? d.circuitsPerso : []).filter(
    (c): c is CircuitPerso =>
      estObjet(c) && typeof c.id === 'string' && typeof c.titre === 'string' && Array.isArray(c.exercices) && c.exercices.length > 0 &&
      c.exercices.every((e) => typeof e === 'string' && e in CATALOGUE) && estNombre(c.effortS) && estNombre(c.reposS) && estNombre(c.tours),
  );
  if (circuits.length) donnees.circuitsPerso = circuits;
  const semaine = d.semaineSport;
  if (estObjet(semaine) && typeof semaine.debut === 'string' && estNombre(semaine.numero)) donnees.semaineSport = { debut: semaine.debut, numero: semaine.numero };
  const genes = lireGenes(d.genes);
  if (genes.length) donnees.genes = genes;
  if (d.reposSport === 'court' || d.reposSport === 'long') donnees.reposSport = d.reposSport;
  if (d.sansEchauffement === true) donnees.sansEchauffement = true;
  if (d.voixSport === true) donnees.voixSport = true;
}

/** Lit un fichier de sauvegarde. Refuse tout ce qui ne ressemble pas à une sauvegarde de l'appli. */
export function lireSauvegarde(texte: string): Lecture {
  let brut: unknown;
  try {
    brut = JSON.parse(texte.replace(/^﻿/, ''));
  } catch {
    return { ok: false, erreur: "Ce fichier n'est pas une sauvegarde de l'appli (il est illisible ou abîmé)." };
  }
  if (!estObjet(brut) || brut.format !== FORMAT_SAUVEGARDE || !estObjet(brut.donnees)) {
    return { ok: false, erreur: "Ce fichier n'est pas une sauvegarde de l'appli. Choisis un fichier « appli-minceur-sauvegarde-….json »." };
  }
  if (!estNombre(brut.version) || brut.version > VERSION_SAUVEGARDE) {
    return { ok: false, erreur: "Cette sauvegarde vient d'une version plus récente de l'appli. Mets l'appli à jour, puis réessaie." };
  }
  const d = brut.donnees;
  const repas = (Array.isArray(d.repas) ? d.repas : [])
    .filter((r): r is Donnees['repas'][number] => estObjet(r) && typeof r.id === 'string' && estDate(r.date) && typeof r.nom === 'string' && estNombre(r.kcal))
    .map((r) => ({
      ...r,
      moment: MOMENTS_REPAS.includes(r.moment) ? r.moment : ('collation' as const),
      proteinesG: estNombre(r.proteinesG) ? r.proteinesG : 0,
      glucidesG: estNombre(r.glucidesG) ? r.glucidesG : 0,
      lipidesG: estNombre(r.lipidesG) ? r.lipidesG : 0,
    }));
  const pesees = (Array.isArray(d.pesees) ? d.pesees : [])
    .filter((p): p is Donnees['pesees'][number] => estObjet(p) && estDate(p.date) && estNombre(p.poidsKg))
    .sort((a, b) => a.date.localeCompare(b.date));
  const bilans = (Array.isArray(d.bilans) ? d.bilans : []).filter(
    (b): b is Donnees['bilans'][number] => estObjet(b) && estDate(b.date) && estNombre(b.kcalAvant) && estNombre(b.kcalApres),
  );
  const profil = estObjet(d.profil) && estNombre(d.profil.poidsKg) && estNombre(d.profil.tailleCm) ? (d.profil as unknown as Donnees['profil']) : null;

  if (profil) {
    const grosRepas = lireGrosRepas(profil.grosRepas);
    if (grosRepas.length) profil.grosRepas = grosRepas;
    else delete profil.grosRepas;
  }

  const donnees: Donnees = {
    ...DONNEES_VIDES,
    profil,
    repas,
    pesees,
    bilans,
    seancesFaites: Array.isArray(d.seancesFaites) ? d.seancesFaites.filter((s): s is string => typeof s === 'string') : [],
    eauMl: tableNombres(d.eauMl),
    pas: tableNombres(d.pas),
    // Health Connect est une autorisation du téléphone : on la redemande sur le nouveau téléphone.
    santeConnectee: false,
    ...(estDate(d.derniereSauvegarde) ? { derniereSauvegarde: d.derniereSauvegarde } : {}),
    ...(Object.keys(lireAmis(d.amisDefi)).length ? { amisDefi: lireAmis(d.amisDefi) } : {}),
  };
  const tours = (Array.isArray(d.tourTaille) ? d.tourTaille : [])
    .filter((m): m is TourTaille => estObjet(m) && estDate(m.date) && estNombre(m.cm))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (tours.length) donnees.tourTaille = tours;
  if (estObjet(d.charges)) {
    const charges = Object.fromEntries(
      Object.entries(d.charges).filter(([, c]) => estObjet(c) && estNombre(c.kg) && estNombre(c.prochaineKg) && estDate(c.date)),
    ) as Record<string, ChargeExo>;
    if (Object.keys(charges).length) donnees.charges = charges;
  }
  lireSport(d, donnees);
  const favoris = (Array.isArray(d.favoris) ? d.favoris : []).filter(
    (f): f is RepasFavori => estObjet(f) && typeof f.nom === 'string' && estNombre(f.kcal) && estNombre(f.proteinesG) && estNombre(f.glucidesG) && estNombre(f.lipidesG),
  );
  if (favoris.length) donnees.favoris = favoris;
  const rappels = lireRappels(d.rappels);
  if (rappels) donnees.rappels = rappels;
  const mensurations = lireMensurations(d.mensurations);
  if (mensurations) donnees.mensurations = mensurations;
  const produits = lireProduitsGardes(d.produitsScannes);
  if (produits.length) donnees.produitsScannes = produits;
  const recettes = lireRecettes(d.recettesMaison);
  if (recettes.length) donnees.recettesMaison = recettes;
  const restos = (Array.isArray(d.restos) ? d.restos : []).filter((r): r is string => typeof r === 'string');
  if (restos.length) donnees.restos = restos;
  const coach = lireCoachPerso(d.coach);
  if (coach) donnees.coach = coach;
  const masques = lireMasques(d.accueilMasque);
  if (masques.length) donnees.accueilMasque = masques;
  if (!donnees.profil && !donnees.repas.length && !donnees.pesees.length) {
    return { ok: false, erreur: 'Cette sauvegarde est vide : il n’y a rien à restaurer.' };
  }
  return { ok: true, donnees, creeLe: typeof brut.creeLe === 'string' ? brut.creeLe : '', resume: resumer(donnees) };
}

/** « 14/12/2026 » à partir de « 2026-12-14 » (ou d'une date ISO complète). */
export function dateFr(iso: string): string {
  const [a, m, j] = iso.slice(0, 10).split('-');
  return j && m && a ? `${j}/${m}/${a}` : iso;
}

/** Phrase courte qui décrit le contenu d'une sauvegarde. */
export function phraseResume(r: Resume): string {
  const morceaux = [
    `${r.repas} repas sur ${r.jours} jour${r.jours > 1 ? 's' : ''}`,
    `${r.pesees} pesée${r.pesees > 1 ? 's' : ''}`,
  ];
  if (r.aUnProfil) morceaux.push('ton profil');
  const periode = r.premierJour && r.dernierJour ? ` (du ${dateFr(r.premierJour)} au ${dateFr(r.dernierJour)})` : '';
  return morceaux.join(', ') + periode;
}
