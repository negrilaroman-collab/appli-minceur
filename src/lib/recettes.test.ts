/// <reference types="node" />
// Recettes maison : calcul par part ou au poids, ingrédients de cuisine, sauvegarde.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ALIMENTS, chercher, type Aliment } from './aliments.ts';
import { kcalDesMacros } from './budget-repas.ts';
import { recalculerSansIA } from './corriger-repas.ts';
import { DONNEES_VIDES, type Donnees } from './donnees.ts';
import { lireProduit } from './produit.ts';
import { alimentEstime, alimentProduit, enregistrerRecette, INGREDIENTS_CUISINE, lireRecettes, manqueRecette, partRecette, poidsRecette, type Recette } from './recettes.ts';
import { creerSauvegarde, lireSauvegarde } from './sauvegarde.ts';

const aliment = (nom: string): Aliment => {
  const a = [...ALIMENTS, ...INGREDIENTS_CUISINE].find((x) => x.nom === nom);
  assert.ok(a, nom);
  return a;
};
// 500 g à 155 kcal + 400 g à 115 kcal + 20 g à 900 kcal = 1 415 kcal ; protéines 164 g, lipides 49,9 g, glucides 64 g.
const chili: Recette = {
  id: 'c',
  nom: 'Chili maison',
  parts: 4,
  ingredients: [
    { aliment: aliment('Steak haché 5 % cuit'), grammes: 500 },
    { aliment: aliment('Haricots rouges cuits'), grammes: 400 },
    { aliment: aliment('Huile (olive, tournesol…)'), grammes: 20 },
  ],
};

test('recette : une part, plusieurs parts, une demi-part', () => {
  assert.deepEqual(partRecette(chili, { parts: 1 }), { nom: 'Chili maison', kcal: 354, proteinesG: 41, glucidesG: 16, lipidesG: 12 });
  // Arrondi une seule fois, à la fin : 2 parts = 707,5 et pas 2 × 354.
  assert.deepEqual(partRecette(chili, { parts: 2 }), { nom: 'Chili maison (×2)', kcal: 708, proteinesG: 82, glucidesG: 32, lipidesG: 25 });
  assert.equal(partRecette(chili, { parts: 0.5 }).nom, 'Chili maison (×0,5)');
  assert.equal(partRecette(chili, { parts: 4 }).kcal, 1415);
});

test('recette : au poids, avec le poids du plat cuit s’il est connu', () => {
  assert.equal(poidsRecette(chili), 920);
  assert.equal(partRecette(chili, { grammes: 460 }).kcal, 708);
  // Une fois cuit, le plat a perdu de l'eau : 100 g contiennent plus de kcal.
  const cuit = { ...chili, poidsCuitG: 800 };
  assert.equal(poidsRecette(cuit), 800);
  const r = partRecette(cuit, { grammes: 200 });
  assert.equal(r.nom, 'Chili maison 200 g');
  assert.equal(r.kcal, 354);
  // Le poids écrit dans le nom permet de corriger ensuite sans IA.
  assert.equal(recalculerSansIA(r, 'Chili maison 400 g')?.kcal, 708);
});

test('recette : ce qui manque pour l’enregistrer', () => {
  assert.equal(manqueRecette(chili), '');
  assert.match(manqueRecette({ ...chili, nom: '  ' }), /nom/);
  assert.match(manqueRecette({ ...chili, ingredients: [] }), /ingrédient/);
  assert.match(manqueRecette({ ...chili, ingredients: [{ ...chili.ingredients[0], grammes: 0 }] }), /ingrédient/);
  assert.match(manqueRecette({ ...chili, parts: 0 }), /part/);
});

test('recette : enregistrer ajoute en tête, modifier garde la place', () => {
  const soupe = { ...chili, id: 's', nom: 'Soupe' };
  assert.deepEqual(enregistrerRecette([chili], soupe).map((r) => r.id), ['s', 'c']);
  const l = enregistrerRecette([soupe, chili], { ...chili, nom: ' Chili doux ', ingredients: [...chili.ingredients, { aliment: aliment('Oignon cru'), grammes: 0 }] });
  assert.deepEqual(l.map((r) => r.nom), ['Soupe', 'Chili doux']);
  assert.equal(l[1].ingredients.length, 3, 'un ingrédient à 0 g n’est pas gardé');
});

test('ingrédients de cuisine : kcal cohérentes, aucun nom en double avec les aliments courants', () => {
  const noms = [...ALIMENTS, ...INGREDIENTS_CUISINE].map((a) => a.nom);
  assert.equal(new Set(noms).size, noms.length);
  for (const a of INGREDIENTS_CUISINE) {
    const calcul = kcalDesMacros(a.p, a.g, a.l);
    assert.ok(Math.abs(calcul - a.kcal) <= Math.max(15, a.kcal * 0.15), `${a.nom} : ${a.kcal} kcal, ${calcul} d'après les macros`);
    assert.ok(a.p + a.g + a.l <= 101 && a.poids > 0, a.nom);
  }
  for (const mot of ['farine', 'oignon', 'riz cru', 'lait de coco', 'tomates concassees']) assert.ok(chercher(INGREDIENTS_CUISINE, mot).length, mot);
});

test('ingrédient venu d’un produit scanné ou de l’IA', () => {
  const produit = lireProduit('123', { status: 1, product: { product_name_fr: 'Sauce curry', brands: 'Marque', nutriments: { 'energy-kcal_100g': 120, proteins_100g: 2, carbohydrates_100g: 10, fat_100g: 8 } } });
  assert.ok(produit);
  const a = alimentProduit({ produit, grammes: 150 });
  assert.deepEqual([a.nom, a.kcal, a.p, a.g, a.l, a.poids], ['Sauce curry (Marque)', 120, 2, 10, 8, 150]);
  const e = { nom: 'Miso', grammes: 30, grammesMin: 30, grammesMax: 30, cuisson: '', kcal100g: 200, proteines100g: 12, glucides100g: 25, lipides100g: 6, confiance: 0.9 };
  assert.deepEqual([alimentEstime(e).nom, alimentEstime(e).kcal, alimentEstime(e).poids], ['Miso', 200, 30]);
});

test('recettes : gardées dans la sauvegarde, lignes abîmées ignorées', () => {
  const donnees: Donnees = { ...DONNEES_VIDES, pesees: [{ date: '2026-12-01', poidsKg: 90 }], recettesMaison: [{ ...chili, poidsCuitG: 800 }] };
  const lu = lireSauvegarde(creerSauvegarde(donnees));
  assert.ok(lu.ok);
  assert.deepEqual(lu.donnees.recettesMaison, donnees.recettesMaison);
  assert.deepEqual(lireRecettes(undefined), []);
  assert.deepEqual(lireRecettes([null, { id: 'x' }, { ...chili, parts: 0 }, { ...chili, ingredients: [{ aliment: null, grammes: 3 }] }, chili]), [chili]);
});
