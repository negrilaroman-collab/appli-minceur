// Deuxième passe du 29/12/2026 (passage à 2027, défi, recettes) : chaque test échouait avant la correction.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bilanHtml } from './bilan-html.ts';
import { dureeEtape } from './courses.ts';
import { creerCode, codeAmi, fusionnerCode, lireCode } from './defi.ts';
import { codesUtiles } from './defi-groupe.ts';
import { DONNEES_VIDES, type ProfilComplet } from './donnees.ts';
import { depenseTotale, objectifKcal, objectifMacros } from './nutrition.ts';
import { ajusterArticle, ajusterQuantite } from './portions.ts';
import { resumeWidget } from './widget-resume.ts';

const profil: ProfilComplet = {
  sexe: 'homme', age: 25, tailleCm: 180, poidsKg: 90, poidsCibleKg: 80, activite: 'leger', rythme: 'normal',
  niveauSport: 'debutant', lieuSport: 'maison', joursSport: 3, debutProgramme: '2026-12-01',
  pause: { debut: '2026-12-24', fin: '2027-01-01' },
};
const maintien = Math.round(depenseTotale(profil) / 10) * 10;
const normal = objectifKcal({ ...profil, pause: undefined });

test('pause des fêtes : l’objectif revient tout seul le lendemain du dernier jour', () => {
  assert.notEqual(maintien, normal);
  assert.deepEqual(['2026-12-23', '2026-12-24', '2027-01-01', '2027-01-02'].map((j) => objectifMacros(profil, j).kcal), [normal, maintien, maintien, normal]);
  // Widget et bilan PDF : l'objectif du jour demandé.
  assert.deepEqual(['2027-01-01', '2027-01-02'].map((j) => resumeWidget({ profil, repas: [], eauMl: {} }, j)?.objectifKcal), [maintien, normal]);
  assert.match(bilanHtml({ ...DONNEES_VIDES, profil }, '2027-01-02')!, new RegExp(`<p>${normal} kcal par jour`));
});

test('bilan PDF : les mensurations d’années différentes ne se confondent pas', () => {
  const html = bilanHtml({ ...DONNEES_VIDES, profil, tourTaille: [{ date: '2026-01-05', cm: 100 }, { date: '2027-01-05', cm: 92 }] }, '2027-01-05')!;
  assert.match(html, /\(05\/01\/2026\).*\(05\/01\/2027\)/);
});

test('défi : recoller un vieux message ne remplace pas les scores plus récents', () => {
  let amis = fusionnerCode({}, { prenom: 'Léa', date: '2027-01-01', scores: [80, 81, 82, 83, 84, 85, 86] });
  // Code du 31/12, envoyé avant que Léa complète ses repas ; il apporte quand même le 25/12.
  amis = fusionnerCode(amis, { prenom: 'Léa', date: '2026-12-31', scores: [70, 0, 0, 0, 0, 0, 0] });
  assert.deepEqual(codeAmi('Léa', amis.Léa).scores, [80, 81, 82, 83, 84, 85, 86]);
  assert.equal(amis.Léa.scores['2026-12-25'], 70);
  // Même jour renvoyé : la correction compte.
  amis = fusionnerCode(amis, { prenom: 'Léa', date: '2027-01-01', scores: [80, 81, 82, 83, 84, 85, 99] });
  assert.equal(amis.Léa.scores['2027-01-01'], 99);
});

test('défi : un prénom long est reconnu dans le message de groupe', () => {
  const prenom = 'Jean-Christophe Alexandre';
  const mien = lireCode(creerCode({ prenom, date: '2027-01-01', scores: Array(7).fill(80) }))!;
  const max = { ...mien, prenom: 'Max' };
  assert.deepEqual(codesUtiles([max, mien], prenom, {}), [max]);
});

test('mode cuisine : « 1h30min » dure une heure et demie', () => {
  assert.equal(dureeEtape('Enfourne 1h30min à 160 °C'), 5400);
  assert.equal(dureeEtape('Cuis 1 min 30 s par face'), 90);
  assert.equal(dureeEtape('Cuis 2min30s'), 150);
  assert.equal(dureeEtape('Cuis 10 min 2 œufs'), 600);
});

test('portions : quantités avec virgule suivie d’un « à », et milliers avec une espace', () => {
  assert.equal(ajusterQuantite('1,5 à 2 l d’eau', 1.25), '1,5 à 2 l d’eau');
  assert.equal(ajusterQuantite('1 500 g de carottes', 1.2), '1800 g de carottes');
  assert.equal(ajusterArticle('Pommes de terre 1 500 g', 1.2), 'Pommes de terre 1800 g');
  assert.equal(ajusterArticle('Farine T45 500 g', 1.2), 'Farine T45 600 g');
});
