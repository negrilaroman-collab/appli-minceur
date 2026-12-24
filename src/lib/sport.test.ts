/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { animationExercice, EXERCICES_ANIMES } from './animations-exercices.ts';
import { alternatives, CATALOGUE, faisable } from './catalogue.ts';
import { BONUS, circuitDepuisPerso, dureeTotale, minutesCircuit, segmentAuTemps, segmentsCardio, segmentsCircuit } from './circuits.ts';
import { DONNEES_VIDES, extraireDonnees, type Donnees } from './donnees.ts';
import { consigneExercice } from './exercices.ts';
import { ajouterPointCharge, datesSeances, kcalEffort, lundiDe, records, semainesSport, serieSemaines, type SeanceNotee } from './journal-sport.ts';
import { creerSauvegarde, lireSauvegarde } from './sauvegarde.ts';
import { avecCharge } from './seance-guidee.ts';
import { dureeEstimee, genererProgramme, semaineRythme, versionExpress, type Lieu } from './training.ts';

const LIEUX: Lieu[] = ['maison', 'halteres', 'salle'];

test('catalogue, animations et consignes vont ensemble', () => {
  assert.deepEqual(Object.keys(CATALOGUE).sort(), [...EXERCICES_ANIMES].sort());
  for (const nom of Object.keys(CATALOGUE)) assert.ok(animationExercice(nom) && !consigneExercice(nom).startsWith('Mouvement lent'), nom);
  for (const c of BONUS) for (const b of c.blocs) assert.ok(faisable(b.nom, 'maison'), `${c.titre} : ${b.nom}`);
});

test('remplacements : même zone, faisables ici, pas déjà dans la séance', () => {
  const choix = alternatives('Fentes alternées', 'maison', ['Squat au poids du corps']);
  assert.ok(choix.includes('Pont fessier') && !choix.includes('Squat au poids du corps') && !choix.includes('Leg curl'));
  for (const lieu of LIEUX) {
    for (const s of genererProgramme({ niveau: 'debutant', lieu, joursParSemaine: 4 }).flatMap((x) => x.seances)) {
      for (const e of s.exercices) assert.ok(alternatives(e.nom, lieu, s.exercices.map((x) => x.nom)).length > 0, `${lieu} ${e.nom}`);
    }
  }
});

test('programme avec un exercice remplacé', () => {
  const opts = { niveau: 'debutant', lieu: 'maison', joursParSemaine: 4 } as const;
  const prog = genererProgramme({ ...opts, remplacements: { 'Fentes alternées': 'Chaise contre le mur' } });
  const e = prog[0].seances[0].exercices[2];
  assert.deepEqual([e.nom, e.original, e.reps], ['Chaise contre le mur', 'Fentes alternées', '20-30 s']);
  // Pas de doublon : si l'exercice choisi est déjà dans la séance, on garde celui prévu.
  const double = genererProgramme({ ...opts, remplacements: { 'Fentes alternées': 'Pont fessier' } });
  for (const s of double.flatMap((x) => x.seances)) assert.equal(new Set(s.exercices.map((x) => x.nom)).size, s.exercices.length);
  // Exercice de salle choisi, mais on s'entraîne à la maison : ignoré.
  const maison = genererProgramme({ ...opts, remplacements: { 'Gainage planche': 'Relevés de genoux' } });
  assert.ok(!JSON.stringify(maison).includes('Relevés de genoux'));
  assert.deepEqual(genererProgramme({ ...opts, remplacements: {} }), genererProgramme(opts));
});

test('changer de lieu garde les mêmes séances (les cases cochées restent justes)', () => {
  const titres = LIEUX.map((lieu) => genererProgramme({ niveau: 'avance', lieu, joursParSemaine: 5 }).map((s) => s.seances.map((x) => x.titre)));
  assert.deepEqual(titres[0], titres[1]);
  assert.deepEqual(titres[0], titres[2]);
});

test('version express plus courte', () => {
  for (const s of genererProgramme({ niveau: 'debutant', lieu: 'salle', joursParSemaine: 4 }).flatMap((x) => x.seances)) {
    if (!s.exercices.length) continue;
    const x = versionExpress(s);
    assert.ok(x.exercices.length <= 4 && x.exercices.every((e) => e.series <= 2 && e.reposS <= 45));
    assert.ok(dureeEstimee(x) <= dureeEstimee(s) && dureeEstimee(x) <= 20);
  }
});

test('charges : seulement les exercices avec matériel', () => {
  assert.ok(avecCharge('Curl biceps haltères', 'halteres') && avecCharge('Russian twist', 'halteres') && avecCharge('Leg curl', 'salle'));
  assert.ok(!avecCharge('Pont fessier', 'salle') && !avecCharge('Relevés de genoux', 'salle') && !avecCharge('Dips sur chaise', 'halteres'));
});

test('circuits : déroulé et position', () => {
  const s = segmentsCircuit(circuitDepuisPerso({ id: 'x', titre: 'T', exercices: ['Pompes', 'Crunch'], effortS: 30, reposS: 10, tours: 2 }));
  assert.deepEqual(s.map((x) => x.type), ['pret', 'effort', 'repos', 'effort', 'repos', 'effort', 'repos', 'effort']);
  assert.equal(dureeTotale(s), 8 + 4 * 30 + 3 * 10);
  assert.deepEqual(segmentAuTemps(s, 0), { indice: 0, reste: 8, debut: 0 });
  assert.equal(segmentAuTemps(s, 8)!.indice, 1);
  assert.equal(segmentAuTemps(s, 47)!.indice, 2);
  assert.equal(segmentAuTemps(s, 158), null);
  assert.deepEqual(segmentsCircuit({ tours: 3, reposS: 10, blocs: [] }), []);
  for (const c of BONUS) assert.ok(minutesCircuit(c) >= 3 && minutesCircuit(c) <= 15, c.titre);
});

test('cardio du programme : la durée guidée est celle annoncée', () => {
  for (const s of genererProgramme({ niveau: 'debutant', lieu: 'maison', joursParSemaine: 6 }).flatMap((x) => x.seances)) {
    if (s.planCardio) assert.equal(dureeTotale(segmentsCardio(s.planCardio)) / 60, dureeEstimee(s), s.cardio);
  }
});

const note = (id: string, date: string, plus: Partial<SeanceNotee> = {}): SeanceNotee => ({ id, date, titre: 'Corps entier', type: 'muscu', dureeMin: 30, kcal: 150, ...plus });

test('journal : semaines du lundi au dimanche, anciennes séances cochées comptées une seule fois', () => {
  assert.equal(lundiDe('2026-12-23'), '2026-12-21');
  assert.equal(lundiDe('2026-12-27'), '2026-12-21');
  assert.equal(kcalEffort(3.5, 90, 30), 160);
  const journal = [note('a', '2026-12-22', { cle: '2026-12-07:3:0' }), note('b', '2026-12-23', { type: 'souplesse', dureeMin: 5, kcal: 10 })];
  const faites = ['2026-12-07:1:0', '2026-12-07:1:1', '2026-12-07:2:0', '2026-12-07:2:1', '2026-12-07:3:0'];
  assert.deepEqual(datesSeances(journal, faites, '2026-12-23'), ['2026-12-07', '2026-12-08', '2026-12-14', '2026-12-15', '2026-12-22']);
  const s = semainesSport(journal, faites, '2026-12-23', 3);
  assert.deepEqual(s.map((x) => x.seances), [2, 2, 1]);
  assert.deepEqual([s[2].minutes, s[2].kcal], [35, 160]);
  assert.equal(serieSemaines(datesSeances(journal, faites, '2026-12-23'), '2026-12-23'), 2);
  assert.equal(serieSemaines([], '2026-12-23'), 0);
});

test('records de charge', () => {
  let l = ajouterPointCharge([], { date: '2026-12-01', kg: 10 });
  l = ajouterPointCharge(l, { date: '2026-12-08', kg: 12 });
  l = ajouterPointCharge(l, { date: '2026-12-15', kg: 11 });
  const r = records({ 'Goblet squat': l }, { 'Goblet squat': { kg: 11, prochaineKg: 11, date: '2026-12-15' }, 'Leg curl': { kg: 20, prochaineKg: 21, date: '2026-12-02' } });
  assert.deepEqual(r[0], { nom: 'Goblet squat', record: { date: '2026-12-08', kg: 12 }, progresKg: 2 });
  assert.deepEqual([r[1].record.kg, r[1].progresKg], [20, 0]);
});

test('sauvegarde : tout le sport, les amis et le tour de taille reviennent', () => {
  const donnees: Donnees = {
    ...DONNEES_VIDES,
    pesees: [{ date: '2026-12-01', poidsKg: 90 }],
    tourTaille: [{ date: '2026-12-01', cm: 100 }],
    charges: { 'Goblet squat': { kg: 12, prochaineKg: 13, date: '2026-12-08' } },
    historiqueCharges: { 'Goblet squat': [{ date: '2026-12-08', kg: 12 }] },
    journalSport: [note('a', '2026-12-22', { cle: 'x' })],
    remplacements: { 'Fentes alternées': 'Pont fessier' },
    circuitsPerso: [{ id: 'c', titre: 'Matin', exercices: ['Pompes'], effortS: 30, reposS: 15, tours: 3 }],
    semaineSport: { debut: '2026-12-01', numero: 2 },
    sansEchauffement: true,
  };
  // Le store contient aussi des fonctions : extraireDonnees ne garde que les données, toutes les données.
  const lu = lireSauvegarde(creerSauvegarde(extraireDonnees({ ...donnees, fonction: () => {} } as Donnees)));
  assert.ok(lu.ok);
  assert.deepEqual(lu.donnees, donnees);
  const abime = lireSauvegarde(creerSauvegarde({ ...donnees, remplacements: { 'Fentes alternées': 'Inconnu' }, circuitsPerso: [{ id: 'c' }] as never, journalSport: [{ id: 1 }] as never }));
  assert.ok(abime.ok && !abime.donnees.remplacements && !abime.donnees.circuitsPerso && !abime.donnees.journalSport);
});

test('la semaine avance au rythme des séances cochées', () => {
  const prog = genererProgramme({ niveau: 'debutant', lieu: 'maison', joursParSemaine: 3 });
  const n = (cochees: string[], minimum?: number) => semaineRythme(prog, (s, i) => cochees.includes(`${s}:${i}`), minimum);
  assert.equal(n([]), 1);
  assert.equal(n(['1:0', '1:1']), 1);
  assert.equal(n(['1:0', '1:1', '1:2']), 2);
  assert.equal(n(['1:0', '3:1']), 3); // déjà plus loin : on ne recule pas
  assert.equal(n([], 4), 4);
  assert.equal(n(['4:0', '4:1', '4:2'], 4), 5);
  assert.equal(n(prog[11].seances.map((_, i) => `12:${i}`)), 12);
});
