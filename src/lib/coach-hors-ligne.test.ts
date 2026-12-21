/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ideesPour, momentDe, reponseHorsLigne } from './coach-hors-ligne.ts';
import type { ContexteCoach } from './ia-texte.ts';

const c: ContexteCoach = { objectifKcal: 2000, proteinesG: 120, kcalMangees: 1400, proteinesMangees: 70, repasDuJour: [], poidsKg: 90, poidsCibleKg: 80, prenom: 'Roman' };

test('moment de la journée', () => {
  assert.equal(momentDe(8), 'matin');
  assert.equal(momentDe(12), 'midi');
  assert.equal(momentDe(16), 'gouter');
  assert.equal(momentDe(20), 'soir');
});

test('idées qui tiennent dans le budget et respectent les allergies', () => {
  const idees = ideesPour(450, 'soir');
  assert.ok(idees.length >= 2);
  assert.ok(idees.every((i) => i.kcal <= 450));
  const sansPoisson = ideesPour(700, 'soir', 'allergie au poisson');
  assert.ok(sansPoisson.every((i) => !/saumon|cabillaud|thon/i.test(i.nom)));
  const vegetarien = ideesPour(700, 'soir', 'végétarien');
  assert.ok(vegetarien.every((i) => !/poulet|steak|saumon|thon|cabillaud/i.test(i.nom)));
});

test('réponse hors ligne : kcal restantes + idées du soir', () => {
  const t = reponseHorsLigne('Qu’est-ce que je mange ce soir ?', c, 19);
  assert.match(t, /Roman, il te reste environ 600 kcal/);
  assert.match(t, /50 g de protéines/);
  assert.match(t, /kcal, \d+ g de protéines/);
});

test('réponse hors ligne : faim, estimation, dépassement', () => {
  assert.match(reponseHorsLigne('J’ai faim entre les repas', c, 16), /verre d’eau/);
  assert.match(reponseHorsLigne('Combien de kcal dans un kebab frites ?', c, 12), /scanner/);
  assert.match(reponseHorsLigne('Idée ?', { ...c, kcalMangees: 2300 }, 20), /dépassé ton objectif de 300 kcal/);
  assert.match(reponseHorsLigne('Idée ?', { ...c, prenom: undefined }, 20), /^Il te reste/);
});
