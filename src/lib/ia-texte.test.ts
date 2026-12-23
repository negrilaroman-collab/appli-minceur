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

test('coach : suivi de la semaine transmis seulement s’il existe, et lignes pour les boutons', () => {
  assert.ok(!systemeCoach(base).includes('7 jours précédents'));
  const t = systemeCoach({ ...base, glucidesG: 200, lipidesG: 60, glucidesManges: 50, lipidesManges: 20, semaine: { moyenneKcal: 2100, joursNotes: 5 }, kgParSemaine: -0.52 });
  assert.ok(t.includes('2100 kcal par jour en moyenne (5 jour(s) noté(s))'));
  assert.ok(t.includes('-0,5 kg par semaine'));
  assert.ok(t.includes('50 g mangés sur 200 g'));
  assert.ok(t.includes('[[REPAS|'));
});
