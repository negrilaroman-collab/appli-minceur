// Ce que le coach sait du sport : semaine en cours, prochaine séance, dernières séances, records.
// Pas de React ici pour pouvoir tester avec `npm test`.
import type { ChargeExo } from './donnees.ts';
import { GENES, type Gene } from './genes.ts';
import { records, type PointCharge, type SeanceNotee } from './journal-sport.ts';
import { ecartJours } from './suivi.ts';
import { recordsReps, texteReps, type HistoriqueReps } from './reps.ts';
import type { Lieu, Niveau, Semaine } from './training.ts';

export interface SportCoach {
  /** Une ligne par information, prête pour les consignes de l'IA. */
  lignes: string[];
  /** Titre et exercices de la prochaine séance (sert aussi aux réponses sans IA). */
  prochaine?: { titre: string; exercices: string[] };
  faites: number;
  prevues: number;
}

const NIVEAUX: Record<Niveau, string> = { debutant: 'débutant', intermediaire: 'intermédiaire', avance: 'avancé' };
const LIEUX: Record<Lieu, string> = { maison: 'à la maison sans matériel', halteres: 'à la maison avec haltères', salle: 'en salle' };
const kg = (n: number) => `${String(n).replace('.', ',')} kg`;

const ilYa = (date: string, jour: string) => {
  const n = ecartJours(date, jour);
  return n <= 0 ? 'aujourd’hui' : n === 1 ? 'hier' : `il y a ${n} jours`;
};

export function sportPourCoach(o: {
  niveau: Niveau;
  lieu: Lieu;
  semaine: Semaine;
  estFaite: (seance: number) => boolean;
  journal?: SeanceNotee[];
  historique?: Record<string, PointCharge[]>;
  charges?: Record<string, ChargeExo>;
  reps?: HistoriqueReps;
  genes?: Gene[];
  jour: string;
}): SportCoach {
  const { semaine, jour } = o;
  const faites = semaine.seances.filter((_, i) => o.estFaite(i)).length;
  const suivante = semaine.seances.find((_, i) => !o.estFaite(i));
  const prochaine = suivante && { titre: suivante.titre, exercices: suivante.exercices.map((e) => `${e.nom} ${e.series} × ${e.reps}`) };
  const lignes = [
    `Programme : semaine ${semaine.numero} sur 12 (${semaine.bloc}), niveau ${NIVEAUX[o.niveau]}, ${LIEUX[o.lieu]}. ${faites} séance(s) faite(s) sur ${semaine.seances.length} cette semaine de programme.`,
  ];
  if (prochaine) lignes.push(`Prochaine séance : ${prochaine.titre}${prochaine.exercices.length ? ` (${prochaine.exercices.join(' ; ')})` : ''}.`);
  const dernieres = [...(o.journal ?? [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  lignes.push(
    dernieres.length
      ? `Dernières séances : ${dernieres.map((s) => `${s.titre} ${ilYa(s.date, jour)} (${s.dureeMin} min, ~${s.kcal} kcal)`).join(' ; ')}.`
      : 'Dernières séances : aucune notée.',
  );
  const meilleurs = records(o.historique ?? {}, o.charges ?? {}).slice(0, 5);
  if (meilleurs.length) lignes.push(`Records : ${meilleurs.map((r) => `${r.nom} ${kg(r.record.kg)}${r.progresKg > 0 ? ` (+${kg(r.progresKg)} depuis le début)` : ''}`).join(' ; ')}.`);
  const series = recordsReps(o.reps ?? {}).slice(0, 5);
  if (series.length) lignes.push(`Meilleures séries sans matériel : ${series.map((r) => `${r.nom} ${texteReps(r.nom, r.record.n)}${r.progres > 0 ? ` (+${r.progres} depuis le début)` : ''}`).join(' ; ')}.`);
  if (o.genes?.length) lignes.push(`Zones qui font mal (n'y propose pas d'effort) : ${GENES.filter((g) => o.genes!.includes(g.valeur)).map((g) => g.texte.toLowerCase()).join(', ')}.`);
  return { lignes, prochaine, faites, prevues: semaine.seances.length };
}
