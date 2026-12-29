// Allergies et repas : bugs trouvés par l'audit du 29/12/2026. Ce filet aide, il ne garantit jamais qu'un plat est sûr.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { verifierAllergies } from './allergies-produit.ts';
import { ajouterSouvenirs, regimeComplet } from './coach-perso.ts';
import { lireReponseCoach } from './coach-plats.ts';
import { dureeEtape } from './courses.ts';
import { ajusterPortion, nettoyerAnalyse } from './photo-logic.ts';
import { alertesRepas, famillesInterdites, nettoyerPlanning } from './planning.ts';
import { nettoyerConseil } from './restaurant.ts';

const alertes = (nom: string, ingredients: string[], regime: string) => alertesRepas({ nom, ingredients }, famillesInterdites(regime));

test('un ingrédient « sans » n’excuse pas les autres ingrédients', () => {
  assert.ok(alertes('Tartines', ['pain sans gluten', '50 g de pain de mie'], 'gluten').includes('pain'));
  assert.ok(alertes('Sauce', ['crème sans lactose', 'crème fraîche'], 'lactose').includes('crème'));
  assert.ok(alertes('Muesli', ['muesli sans noisettes aux amandes'], 'allergie aux noix').includes('amande'));
});

test('« sans lactose » ne suffit pas pour une allergie aux protéines de lait ou un vegan', () => {
  for (const r of ['allergie aux protéines de lait', 'APLV', 'vegan']) assert.ok(alertes('Bol', ['yaourt sans lactose'], r).length, r);
  assert.deepEqual(alertes('Bol', ['yaourt sans lactose'], 'intolérance au lactose'), []);
  assert.ok(alertes('Tartine', ['pain de seigle sans blé'], 'cœliaque').length);
});

test('formulations courantes reconnues', () => {
  for (const r of ['céliaque', 'APLV', 'caséine', 'froment', 'végé', 'veggie', 'ni viande ni poisson', 'cochon', 'allergie au saumon', 'pécan', 'allergie aux moules']) assert.ok(famillesInterdites(r).length, r);
});

test('pas de fausse alerte gênante', () => {
  assert.deepEqual(alertes('Dahl', ['1 oignon haché', 'persil haché', 'lentilles'], 'végétarien'), []);
  assert.deepEqual(alertes('Curry', ['noix de coco râpée', 'noix de muscade'], 'allergie aux noix'), []);
  assert.deepEqual(alertes('Salade', ['vinaigre de vin'], 'sans alcool'), []);
});

test('coach : une allergie n’est jamais oubliée quand la mémoire est pleine', () => {
  const liste = ajouterSouvenirs(['Allergie aux noix'], Array.from({ length: 60 }, (_, i) => `Aime le plat numéro ${i}`));
  assert.ok(liste.includes('Allergie aux noix'));
  for (const s of ['Je suis cœliaque', 'Interdit : arachides', 'Jamais de porc']) assert.ok(regimeComplet(undefined, [s]), s);
});

test('restaurant : un plat suspect ne reste pas dans les conseils', () => {
  const c = nettoyerConseil({ plats: [{ nom: 'Burger bacon', categorie: 'conseille', kcal: 600 }, { nom: 'Salade verte', categorie: 'conseille', kcalMin: 600, kcalMax: 800 }] }, 'pas de porc');
  const burger = c.plats.find((p) => p.nom === 'Burger bacon');
  assert.equal(burger?.categorie, 'eviter');
  assert.deepEqual(burger?.alertes, ['bacon']);
  assert.equal(c.plats.find((p) => p.nom === 'Salade verte')?.kcal, 700);
});

test('scanner : un aliment surveillé seul n’est jamais annoncé absent', () => {
  const p = { nom: 'Rillettes', allergenes: ['fish'], traces: [], ingredients: 'poisson, huile', vegetarien: false };
  assert.deepEqual(verifierAllergies(p, 'allergie au saumon')?.absent, []);
});

test('IA : réponse incomplète ou moment oublié', () => {
  assert.equal(lireReponseCoach('[[REPAS|Omelette|420|28|12|29]]').plats[0].kcal, 420);
  assert.deepEqual(nettoyerAnalyse({ aliments: [], questions: [{ id: 'a', question: 'Sauce ?' }] } as never).questions, []);
  const huile = { nom: 'Huile', grammes: 3, grammesMin: 2, grammesMax: 5, cuisson: '', kcal100g: 900, proteines100g: 0, lipides100g: 100, glucides100g: 0, confiance: 1 };
  assert.ok(ajusterPortion(huile, 0.9).grammes < 3);
  const repas = [{ moment: 'diner', nom: 'Soupe', kcal: 300 }];
  const { jours } = nettoyerPlanning({ jours: [{ date: '2027-01-02', repas }] }, ['2027-01-01', '2027-01-02']);
  assert.deepEqual(jours.map((j) => j.repas.length), [0, 1]);
});

test('cuisine : « 1/2 heure » n’est pas deux heures', () => {
  assert.equal(dureeEtape('Laisse mijoter 1/2 heure'), 1800);
  assert.notEqual(dureeEtape('Cuis 1,5 h'), 5 * 3600);
  assert.equal(dureeEtape('Cuis 2 h'), 7200);
});
