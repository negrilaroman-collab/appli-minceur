/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { consigneExercice, formatMinuteur, lienVideo } from './exercices.ts';
import { genererProgramme, type Lieu } from './training.ts';

test('chaque exercice du programme a sa consigne', () => {
  for (const lieu of ['maison', 'halteres', 'salle'] as Lieu[]) {
    for (const sem of genererProgramme({ niveau: 'intermediaire', lieu, joursParSemaine: 4 })) {
      for (const s of sem.seances) for (const e of s.exercices) assert.ok(!consigneExercice(e.nom).startsWith('Mouvement lent'), e.nom);
    }
  }
});

test('lien vidéo et minuteur', () => {
  assert.ok(lienVideo('Pompes (genoux si besoin)').endsWith(encodeURIComponent('Pompes exercice technique')));
  assert.equal(formatMinuteur(65), '1:05');
  assert.equal(formatMinuteur(0.2), '0:01');
  assert.equal(formatMinuteur(-3), '0:00');
});
