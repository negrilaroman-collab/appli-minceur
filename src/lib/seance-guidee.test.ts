/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ajouterMesure, avecCharge, bilanTourTaille, etapesSeance, hautFourchette, kgTexte, prochaineCharge, tourTailleValide } from './seance-guidee.ts';

test('les étapes suivent les séries de chaque exercice', () => {
  const e = etapesSeance([
    { nom: 'Goblet squat', series: 2, reps: '8-12', reposS: 60 },
    { nom: 'Gainage planche', series: 3, reps: '20-30 s', reposS: 60 },
  ]);
  assert.equal(e.length, 5);
  assert.deepEqual(e.map((x) => `${x.exo}.${x.serie}`), ['0.1', '0.2', '1.1', '1.2', '1.3']);
  assert.ok(e[1].derniereDeLExo && !e[0].derniereDeLExo);
  assert.ok(e[4].derniere && !e[3].derniere);
  assert.deepEqual(etapesSeance([]), []);
});

test('haut de la fourchette de répétitions', () => {
  assert.equal(hautFourchette('8-12'), 12);
  assert.equal(hautFourchette('15-25, descente lente (3 s)'), 25);
  assert.equal(hautFourchette('20-30 s'), null);
  assert.equal(hautFourchette('10'), 10);
});

test('charge de la prochaine fois selon le ressenti', () => {
  assert.equal(prochaineCharge(20, 'facile', '8-12', 3), 21);
  assert.equal(prochaineCharge(60, 'facile', '6-10', 3), 61.5);
  assert.equal(prochaineCharge(20, 'bien', '8-12', 3), 20);
  assert.equal(prochaineCharge(20, 'dur', '8-12', 3), 19);
  assert.equal(kgTexte(12.5), '12,5');
  assert.equal(kgTexte(12), '12');
});

test('charge seulement avec du matériel', () => {
  assert.ok(avecCharge('Goblet squat', 'halteres'));
  assert.ok(!avecCharge('Squat au poids du corps', 'maison'));
  assert.ok(!avecCharge('Pompes', 'halteres'));
  assert.ok(!avecCharge('Gainage planche', 'salle'));
});

test('tour de taille : remplace la mesure du jour et calcule l’écart', () => {
  let l = ajouterMesure([], { date: '2026-12-10', cm: 102 });
  l = ajouterMesure(l, { date: '2026-12-01', cm: 104 });
  l = ajouterMesure(l, { date: '2026-12-10', cm: 101.5 });
  assert.deepEqual(l.map((m) => m.cm), [104, 101.5]);
  assert.deepEqual(bilanTourTaille(l), { dernier: { date: '2026-12-10', cm: 101.5 }, ecartCm: -2.5, depuis: '2026-12-01' });
  assert.equal(bilanTourTaille([]), null);
  assert.ok(tourTailleValide(95) && !tourTailleValide(9) && !tourTailleValide(NaN));
});
