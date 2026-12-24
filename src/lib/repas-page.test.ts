/// <reference types="node" />
// Page Repas : aliments courants, portions, budget du repas, produits gardés, allergies.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ALIMENTS, changerQuantite, chercher, texteUnites, totalAssiette, versEstime } from './aliments.ts';
import { verifierAllergies } from './allergies-produit.ts';
import { finSemaineAffichee, kcalDesMacros, viserKcal } from './budget-repas.ts';
import { DONNEES_VIDES, extraireDonnees } from './donnees.ts';
import { changerGrammes, totaux } from './photo-logic.ts';
import { garderProduit, lireProduit, MAX_PRODUITS_GARDES } from './produit.ts';
import { garderResto, multiplierRepas } from './repas-rapides.ts';
import { creerSauvegarde, lireSauvegarde } from './sauvegarde.ts';

const aliment = (nom: string) => {
  const a = ALIMENTS.find((x) => x.nom === nom);
  assert.ok(a, nom);
  return a;
};

test('aliments : pas de doublon, kcal cohérentes avec les macros', () => {
  assert.equal(new Set(ALIMENTS.map((a) => a.nom)).size, ALIMENTS.length);
  for (const a of ALIMENTS) {
    const calcul = kcalDesMacros(a.p, a.g, a.l);
    // Les fibres et l'acidité ne sont pas dans les macros : on tolère 15 % ou 15 kcal.
    assert.ok(Math.abs(calcul - a.kcal) <= Math.max(15, a.kcal * 0.15), `${a.nom} : ${a.kcal} kcal, ${calcul} d'après les macros`);
    assert.ok(a.p + a.g + a.l <= 101 && a.poids > 0, a.nom);
  }
});

test('aliments : recherche sans accents, au pluriel, par morceaux de mots', () => {
  const noms = (t: string) => chercher(ALIMENTS, t).map((a) => a.nom);
  assert.equal(noms('oeufs')[0], 'Œuf (dur ou au plat)');
  assert.equal(noms('BANANES')[0], 'Banane');
  assert.ok(noms('epinard').includes('Épinards cuits'));
  assert.ok(noms('riz com').includes('Riz complet cuit'));
  assert.ok(noms('huile').includes('Huile (olive, tournesol…)'));
  assert.equal(noms('riz')[0], 'Riz blanc cuit');
  assert.deepEqual(noms('  '), []);
  assert.deepEqual(noms('xyz'), []);
});

test('assiette : unités, quantités et total', () => {
  const riz = { aliment: aliment('Riz blanc cuit'), grammes: 150 };
  const oeuf = { aliment: aliment('Œuf (dur ou au plat)'), grammes: 55 };
  assert.equal(changerQuantite(riz, 1).grammes, 225);
  assert.equal(texteUnites(changerQuantite(riz, 1)), '1,5 × portion');
  assert.equal(changerQuantite(changerQuantite(oeuf, 1), 1).grammes, 110);
  assert.equal(texteUnites({ ...riz, grammes: 75 }), '½ × portion');
  assert.equal(texteUnites({ ...riz, grammes: 163 }), '');
  assert.equal(changerQuantite({ ...riz, grammes: 75 }, -1).grammes, 75);
  const t = totalAssiette([riz, { ...oeuf, grammes: 110 }]);
  assert.equal(t.nom, 'Riz blanc cuit 150 g, Œuf (dur ou au plat) 110 g');
  assert.equal(t.kcal, 368);
});

test('portions : nom et kcal, sans empiler les « × »', () => {
  const r = { nom: 'Pâtes', kcal: 600, proteinesG: 20, glucidesG: 100, lipidesG: 10 };
  const x15 = multiplierRepas(r, 1.5);
  assert.deepEqual(x15, { nom: 'Pâtes (×1,5)', kcal: 900, proteinesG: 30, glucidesG: 150, lipidesG: 15 });
  assert.equal(multiplierRepas(x15, 2).nom, 'Pâtes (×3)');
  assert.equal(multiplierRepas(multiplierRepas(r, 0.5), 2).nom, 'Pâtes');
  assert.deepEqual(multiplierRepas(r, 1), r);
});

test('budget : ce qui reste est partagé entre les repas à venir', () => {
  assert.equal(viserKcal([], 'petit-dej', 2000, 2000), 500);
  // Déjeuner noté : le soir, il reste collation (10) et dîner (30).
  assert.equal(viserKcal([{ moment: 'dejeuner' }], 'diner', 800, 2000), 800);
  assert.equal(viserKcal([{ moment: 'dejeuner' }], 'collation', 800, 2000), 200);
  assert.equal(viserKcal([{ moment: 'diner' }], 'diner', 800, 2000), null);
  assert.equal(viserKcal([], 'boisson', 800, 2000), null);
  // Rien noté de la journée : on ne conseille pas un dîner géant.
  assert.equal(viserKcal([], 'diner', 2000, 2000), 900);
  assert.equal(viserKcal([], 'diner', 100, 2000), 'leger');
  assert.equal(viserKcal([], 'diner', -300, 2000), 'leger');
  assert.equal(viserKcal([], 'collation', -300, 2000), null);
});

test('semaine affichée : le jour choisi est toujours visible', () => {
  assert.equal(finSemaineAffichee('2026-12-24', '2026-12-24'), '2026-12-24');
  assert.equal(finSemaineAffichee('2026-12-18', '2026-12-24'), '2026-12-24');
  assert.equal(finSemaineAffichee('2026-12-17', '2026-12-24'), '2026-12-17');
  assert.equal(finSemaineAffichee('2026-12-10', '2026-12-24'), '2026-12-10');
});

test('photo : part mangée, poids tapé, aliment ajouté', () => {
  const riz = versEstime(aliment('Riz blanc cuit'));
  assert.equal(Math.round(totaux([riz], 0.5).kcal), 101);
  const vide = changerGrammes(riz, NaN);
  assert.equal(vide.grammes, 0);
  assert.equal(totaux([changerGrammes(vide, 200)]).kcal, 270);
});

const fiche = (p: object) => {
  const r = lireProduit('3017620422003', { status: 1, product: { product_name: 'Produit', nutriments: { 'energy-kcal_100g': 500 }, ...p } });
  assert.ok(r);
  return r;
};

test('allergies : contient, traces, absent, à vérifier', () => {
  const pate = fiche({ allergens_tags: ['en:milk', 'en:nuts'], traces_tags: ['en:peanuts'], ingredients_text_fr: 'Sucre, huile de palme, noisettes 13 %, lait écrémé en poudre, beurre de cacao' });
  assert.equal(verifierAllergies(pate, ''), null);
  assert.deepEqual(verifierAllergies(pate, 'Allergie aux noisettes, arachides et aux œufs'), { contient: ['fruits à coque'], traces: ['arachide'], absent: ['œuf'], inconnu: [] });
  // Fiche vide : on ne dit jamais « absent ».
  assert.deepEqual(verifierAllergies(fiche({}), 'sans lactose, pas de porc')?.absent, []);
  // Beurre de cacao : pas du lait. Un mot suspect sans étiquette : à vérifier.
  assert.deepEqual(verifierAllergies(fiche({ ingredients_text: 'Pâte de cacao, beurre de cacao' }), 'lactose')?.absent, ['lait']);
  assert.deepEqual(verifierAllergies(fiche({ ingredients_text: 'Farine de blé, lait' }), 'lactose')?.inconnu, ['lait']);
  // Régimes lus dans les ingrédients.
  assert.deepEqual(verifierAllergies(fiche({ ingredients_text_fr: 'Pommes de terre, lardons fumés (porc)' }), 'halal')?.contient, ['porc']);
  assert.deepEqual(verifierAllergies(fiche({ ingredients_text_fr: 'Soja, oignons hachés', ingredients_analysis_tags: ['en:vegetarian'], allergens_tags: ['en:soybeans'] }), 'végétarien')?.contient, []);
  assert.deepEqual(verifierAllergies(fiche({ ingredients_text_fr: 'Eau, vinaigre de vin' }), 'sans alcool')?.absent, ['alcool']);
  // Régime non reconnu : aucune liste, l'appli le dit.
  assert.deepEqual(verifierAllergies(pate, 'kiwi'), { contient: [], traces: [], absent: [], inconnu: [] });
});

test('produits scannés et restaurants : sans doublon, gardés dans la sauvegarde', () => {
  const p = fiche({});
  const liste = garderProduit(garderProduit([], { produit: p, grammes: 15 }), { produit: p, grammes: 30 });
  assert.deepEqual(liste.map((x) => x.grammes), [30]);
  const pleine = Array.from({ length: 30 }).reduce<typeof liste>((l, _, i) => garderProduit(l, { produit: { ...p, code: String(i) }, grammes: 1 }), []);
  assert.equal(pleine.length, MAX_PRODUITS_GARDES);
  assert.deepEqual(garderResto(['McDo', 'Chez Paulette'], ' chez paulette '), ['chez paulette', 'McDo']);
  assert.deepEqual(garderResto(['McDo'], ' '), ['McDo']);
  const repas = [{ id: '1', date: '2026-12-23', moment: 'diner' as const, nom: 'Skyr', kcal: 90, proteinesG: 15, lipidesG: 0, glucidesG: 6 }];
  const d = { ...DONNEES_VIDES, repas, produitsScannes: liste, restos: ['McDo'] };
  const lu = lireSauvegarde(creerSauvegarde(extraireDonnees(d)));
  assert.ok(lu.ok);
  assert.deepEqual(lu.donnees.produitsScannes, JSON.parse(JSON.stringify(liste)));
  assert.deepEqual(lu.donnees.restos, ['McDo']);
  const abime = lireSauvegarde(creerSauvegarde({ ...d, produitsScannes: [{ produit: { code: '1' }, grammes: 3 }] as never }));
  assert.ok(abime.ok && !abime.donnees.produitsScannes);
});
