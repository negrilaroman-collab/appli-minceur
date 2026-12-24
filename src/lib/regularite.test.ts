/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { lireMasques } from './accueil.ts';
import { creerCode, type CodeDefi } from './defi.ts';
import { classement, codesUtiles, DEFIS_SEMAINE, defiSemaine, lireCodes, messageGroupe, type JourDefi } from './defi-groupe.ts';
import { conseilDuMoment, nbFaits, objectifsJour, scoreDuJour, suiviJours, texteFete } from './objectifs-jour.ts';
import { calculerSerie, decalerMois, grilleMois, prochainPalier, tropheesRegularite } from './regularite.ts';
import { decalerJour } from './suivi.ts';

const suite = (fin: string, nb: number) => Array.from({ length: nb }, (_, i) => decalerJour(fin, -i));

test('série : un oubli par semaine est sauvé par un joker, deux de suite la cassent', () => {
  assert.deepEqual(calculerSerie([], '2026-12-24'), { jours: 0, record: 0, jokers: [], prochainJoker: null });
  // Rien noté aujourd'hui : la série attend.
  assert.equal(calculerSerie(suite('2026-12-23', 5), '2026-12-24').jours, 5);
  const oubli = calculerSerie([...suite('2026-12-18', 5), ...suite('2026-12-23', 4)], '2026-12-24');
  assert.deepEqual(oubli, { jours: 9, record: 9, jokers: ['2026-12-19'], prochainJoker: '2026-12-26' });
  const deux = calculerSerie([...suite('2026-12-17', 5), ...suite('2026-12-23', 4)], '2026-12-24');
  assert.deepEqual([deux.jours, deux.record], [4, 5]);
  // Deuxième oubli 3 jours après le premier : pas encore de joker.
  assert.equal(calculerSerie([...suite('2026-12-10', 3), '2026-12-12', '2026-12-13', ...suite('2026-12-24', 10)], '2026-12-24').jours, 10);
  // Deux oublis à 7 jours d'écart : deux jokers.
  assert.equal(calculerSerie([...suite('2026-12-10', 3), ...suite('2026-12-17', 6), ...suite('2026-12-24', 6)], '2026-12-24').jours, 15);
  // Les jours futurs (repas prévus) ne comptent pas.
  assert.equal(calculerSerie(['2026-12-24', '2026-12-25'], '2026-12-24').jours, 1);
  assert.deepEqual([0, 3, 7, 365, 420].map(prochainPalier), [3, 7, 14, 400, 500]);
});

test('calendrier : semaines du lundi au dimanche', () => {
  const g = grilleMois('2026-12');
  assert.equal(g.length, 5);
  assert.deepEqual(g[0], [null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
  assert.equal(g[4][3], '2026-12-31');
  assert.equal(grilleMois('2027-02').length, 4);
  assert.deepEqual([decalerMois('2026-12', 1), decalerMois('2026-01', -1)], ['2027-01', '2025-12']);
});

test('objectifs du jour : repas habituels, protéines à 90 %, eau, bouger', () => {
  const r = (moment: string, kcal: number, proteinesG: number) => ({ date: '2026-12-24', moment, kcal, proteinesG });
  const cibles = { repas: 3, proteinesG: 100, eauMl: 2000, pas: 8000 };
  const s = suiviJours({ repas: [r('dejeuner', 800, 50), r('dejeuner', 200, 20), r('diner', 700, 20), r('boisson', 100, 0)], eauMl: { '2026-12-24': 1000 }, pas: {}, seancesFaites: [], journalSport: [{ id: '1', date: '2026-12-24', titre: 'x', type: 'muscu', dureeMin: 20, kcal: 100 }] }, '2026-12-24');
  const o = objectifsJour(s, cibles, '2026-12-24');
  assert.deepEqual(o.map((x) => [x.cle, x.fait, x.detail]), [['repas', false, '2/3'], ['proteines', true, '90 g'], ['eau', false, '1 L'], ['bouger', true, 'sport']]);
  assert.equal(nbFaits(o), 2);
  // Deux repas par jour suffisent à qui en prend deux, et un repas de plus ne pénalise pas.
  assert.deepEqual([2, 1].map((repas) => objectifsJour(s, { ...cibles, repas }, '2026-12-24')[0].detail), ['2/2', '1/1']);
  assert.equal(scoreDuJour(s, 2000, '2026-12-24'), 90);
  assert.equal(scoreDuJour(s, 2000, '2026-12-23'), null);
  assert.equal(nbFaits(objectifsJour(s, cibles, '2026-12-23')), 0);
});

test('fête : le message grandit avec le nombre d’objectifs', () => {
  const eau = { icone: '💧', titre: 'Eau' };
  assert.deepEqual([1, 2, 3, 4].map((n) => texteFete(n, [eau]).titre), ['Objectif Eau rempli !', 'Objectif Eau rempli !', 'Journée réussie !', 'Journée parfaite !']);
  assert.equal(texteFete(2, [eau, { icone: '👟', titre: 'Bouger' }]).titre, 'Eau et Bouger : c’est fait !');
});

test('conseil : ce qui manque maintenant, en respectant le régime', () => {
  const base = { heure: 19, jourDuMois: 1, repasNotes: 2, restantKcal: 600, restantProteinesG: 45, eauMl: 1500, objectifEauMl: 2500 };
  assert.match(conseilDuMoment(base), /45 g de protéines/);
  assert.doesNotMatch(conseilDuMoment({ ...base, regime: 'végétarien' }), /poulet|saumon|thon|steak|cabillaud/i);
  assert.match(conseilDuMoment({ ...base, heure: 15, repasNotes: 0 }), /photo/);
  assert.match(conseilDuMoment({ ...base, restantProteinesG: 0, eauMl: 250 }), /4 verres/);
  assert.match(conseilDuMoment({ ...base, heure: 9 }), /assiette/);
});

const code = (prenom: string, date: string, s: number | null): CodeDefi => ({ prenom, date, scores: Array(7).fill(s) });
const ami = (dernierJour: string, s: number | null) => ({ dernierJour, scores: Object.fromEntries(suite(dernierJour, 7).map((d) => [d, s])) });

test('classement : ex æquo, jours pas reçus ignorés, ami sans score récent en attente', () => {
  const l = classement(Array(7).fill(80), { Max: ami('2026-12-23', 80), Léa: ami('2026-12-20', 95), Tom: ami('2026-12-01', 99) }, '2026-12-23');
  assert.deepEqual(l.map((x) => [x.prenom, x.rang, x.moyenne]), [['Léa', 1, 95], ['Toi', 2, 80], ['Max', 2, 80], ['Tom', null, null]]);
});

test('message de groupe : tous les codes, sans reprendre le mien ni un score plus ancien', () => {
  const msg = messageGroupe(code('Roman', '2026-12-23', 88), { Max: ami('2026-12-23', 92), Léa: ami('2026-12-20', 70) }, 'Défi : 2/5');
  assert.match(msg, /1er Max : 92 %/);
  assert.match(msg, /2e Roman : 88 %/);
  const codes = lireCodes(msg);
  assert.deepEqual(codes.map((c) => c.prenom), ['Roman', 'Max', 'Léa']);
  // Chez Max : pas son propre code, et Léa seulement si c'est plus récent.
  assert.deepEqual(codesUtiles(codes, 'max', { Léa: ami('2026-12-22', 60) }).map((c) => c.prenom), ['Roman']);
  assert.deepEqual(codesUtiles(codes, 'Max', {}).map((c) => c.prenom), ['Roman', 'Léa']);
  assert.equal(lireCodes(creerCode(code('Zoé', '2026-12-23', null))).length, 1);
});

test('défi de la semaine : le même toute la semaine, puis un autre', () => {
  const oui: JourDefi = { note: true, score: 95, eau: true, proteines: true, bouger: true, reussi: true };
  const non: JourDefi = { note: false, score: null, eau: false, proteines: false, bouger: false, reussi: false };
  const lundi = defiSemaine('2026-12-21', () => oui);
  assert.deepEqual([lundi.fait, lundi.joursRestants, lundi.reussi], [1, 7, false]);
  assert.equal(defiSemaine('2026-12-27', () => non).defi, lundi.defi);
  assert.notEqual(defiSemaine('2026-12-28', () => non).defi, lundi.defi);
  const passe = defiSemaine('2026-12-17', () => oui, '2026-12-24');
  assert.deepEqual([passe.reussi, passe.fait, passe.joursRestants], [true, passe.defi.but, 0]);
  assert.equal(new Set(DEFIS_SEMAINE.map((_, i) => defiSemaine(decalerJour('2026-12-21', 7 * i), () => non).defi)).size, DEFIS_SEMAINE.length);
});

test('trophées et blocs masqués : sauvegarde relue', async () => {
  const t = tropheesRegularite({ joursNotes: 8, record: 7, or: 0, diamant: 0, reussies: 0, parfaites: 0, eau: 0, proteines: 0, victoires: 0, duosDeChoc: 0 });
  assert.deepEqual(t.filter((x) => x.fait >= x.but).map((x) => x.cle), ['premier', 'serie7']);
  assert.deepEqual(lireMasques(['photos', 'inconnu', 'eau']), ['eau', 'photos']);
  const { creerSauvegarde, lireSauvegarde } = await import('./sauvegarde.ts');
  const { DONNEES_VIDES } = await import('./donnees.ts');
  const l = lireSauvegarde(creerSauvegarde({ ...DONNEES_VIDES, pesees: [{ date: '2026-12-20', poidsKg: 90 }], accueilMasque: ['photos'] }));
  assert.ok(l.ok && l.donnees.accueilMasque?.[0] === 'photos');
});
