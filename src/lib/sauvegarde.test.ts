/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { DONNEES_VIDES, type Donnees } from './donnees.ts';
import { creerSauvegarde, lireSauvegarde, nomFichierSauvegarde, phraseResume } from './sauvegarde.ts';

const exemple: Donnees = {
  ...DONNEES_VIDES,
  profil: {
    sexe: 'homme', age: 30, tailleCm: 180, poidsKg: 90, poidsCibleKg: 80, activite: 'leger', rythme: 'normal',
    niveauSport: 'debutant', lieuSport: 'maison', joursSport: 3, debutProgramme: '2026-11-01',
  },
  repas: [
    { id: 'a', date: '2026-12-01', moment: 'dejeuner', nom: 'Pâtes', kcal: 650, proteinesG: 20, lipidesG: 15, glucidesG: 100 },
    { id: 'b', date: '2026-12-01', moment: 'diner', nom: 'Soupe', kcal: 300, proteinesG: 10, lipidesG: 8, glucidesG: 40 },
    { id: 'c', date: '2026-12-03', moment: 'boisson', nom: 'Coca', kcal: 140, proteinesG: 0, lipidesG: 0, glucidesG: 35 },
  ],
  pesees: [{ date: '2026-11-01', poidsKg: 92 }, { date: '2026-12-03', poidsKg: 90 }],
  seancesFaites: ['2026-11-01:1:1'],
  eauMl: { '2026-12-01': 1500 },
  pas: { '2026-12-01': 8000 },
  santeConnectee: true,
  tourTaille: [{ date: '2026-11-01', cm: 104 }, { date: '2026-12-03', cm: 101 }],
  charges: { 'Goblet squat': { kg: 16, prochaineKg: 17, date: '2026-12-03' } },
};

test('sauvegarde : aller-retour sans perte', () => {
  const texte = creerSauvegarde(exemple, new Date('2026-12-14T10:00:00Z'));
  const lu = lireSauvegarde(texte);
  assert.ok(lu.ok);
  assert.deepEqual(lu.donnees, { ...exemple, santeConnectee: false });
  assert.equal(lu.creeLe, '2026-12-14T10:00:00.000Z');
  assert.deepEqual(lu.resume, { repas: 3, pesees: 2, jours: 2, premierJour: '2026-11-01', dernierJour: '2026-12-03', aUnProfil: true });
});

test('sauvegarde : la phrase de résumé est lisible', () => {
  const lu = lireSauvegarde(creerSauvegarde(exemple));
  assert.ok(lu.ok);
  assert.equal(phraseResume(lu.resume), '3 repas sur 2 jours, 2 pesées, ton profil (du 01/11/2026 au 03/12/2026)');
});

test('sauvegarde : refuse les fichiers qui ne sont pas des sauvegardes', () => {
  assert.equal(lireSauvegarde('pas du json').ok, false);
  assert.equal(lireSauvegarde('{"bonjour":1}').ok, false);
  assert.equal(lireSauvegarde(JSON.stringify({ format: 'appli-minceur-sauvegarde', version: 1, donnees: {} })).ok, false); // vide
  const future = lireSauvegarde(JSON.stringify({ format: 'appli-minceur-sauvegarde', version: 99, donnees: exemple }));
  assert.ok(!future.ok && /plus récente/.test(future.erreur));
});

test('sauvegarde : ignore les lignes abîmées et accepte le BOM de Windows', () => {
  const abime = { ...exemple, repas: [...exemple.repas, { id: 'x', nom: 'sans date', kcal: 10 }, null], pesees: [{ date: 'hier', poidsKg: 80 }, ...exemple.pesees] };
  const texte = '﻿' + JSON.stringify({ format: 'appli-minceur-sauvegarde', version: 1, creeLe: 'x', donnees: abime });
  const lu = lireSauvegarde(texte);
  assert.ok(lu.ok);
  assert.equal(lu.donnees.repas.length, 3);
  assert.equal(lu.donnees.pesees.length, 2);
});

test('sauvegarde : nom de fichier daté', () => {
  assert.equal(nomFichierSauvegarde('2026-12-14'), 'appli-minceur-sauvegarde-2026-12-14.json');
});
