/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { systemeCoach } from './ia-texte.ts';

const base = { objectifKcal: 2000, proteinesG: 130, kcalMangees: 500, proteinesMangees: 30, repasDuJour: [], poidsKg: 90, poidsCibleKg: 80 };

test('coach : prénom et régime transmis seulement s’ils sont remplis', () => {
  const vide = systemeCoach(base);
  assert.ok(!vide.includes("s'appelle"));
  assert.ok(!vide.includes('Régime'));
  const complet = systemeCoach({ ...base, prenom: 'Léa', regime: 'pas de porc' });
  assert.ok(complet.includes("s'appelle Léa"));
  assert.ok(complet.includes('Régime / allergies : pas de porc'));
});
