/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { evaluer, lireProduit, nettoyerCode, pourQuantite } from './produit.ts';

// Extrait réaliste d'une réponse Open Food Facts (pâte à tartiner).
const nutella = {
  status: 1,
  product: {
    product_name: 'Nutella',
    product_name_fr: 'Nutella',
    brands: 'Ferrero,Nutella',
    nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9, sugars_100g: 56.3, salt_100g: 0.107, 'saturated-fat_100g': 10.6 },
    nutriscore_grade: 'e',
    nova_group: 4,
    additives_tags: ['en:e322', 'en:e322i'],
    nutrient_levels: { fat: 'high', 'saturated-fat': 'high', sugars: 'high', salt: 'low' },
    serving_size: '15 g',
    serving_quantity: '15',
    quantity: '400 g',
    labels_tags: [],
  },
};

const skyr = {
  status: 1,
  product: {
    ingredients_text_fr: 'Lait écrémé, ferments lactiques',
    product_name: 'Skyr nature',
    brands: 'Siggi’s',
    nutriments: { 'energy-kcal_100g': 63, proteins_100g: 11, carbohydrates_100g: 4, fat_100g: 0.2 },
    nutriscore_grade: 'a',
    nova_group: 1,
    additives_tags: [],
    nutrient_levels: { fat: 'low', 'saturated-fat': 'low', sugars: 'low', salt: 'low' },
    labels_tags: ['en:organic'],
  },
};

test('code-barres nettoyé', () => {
  assert.equal(nettoyerCode(' 3017 6204 22003 '), '3017620422003');
  assert.equal(nettoyerCode('123'), null);
});

test('lecture de la fiche', () => {
  const p = lireProduit('3017620422003', nutella)!;
  assert.equal(p.nom, 'Nutella');
  assert.equal(p.marque, 'Ferrero');
  assert.equal(p.kcal100g, 539);
  assert.equal(p.portionG, 15);
  assert.equal(p.nutriScore, 'e');
  assert.equal(p.nova, 4);
  assert.deepEqual(p.additifs, ['E322', 'E322I']);
  assert.equal(p.niveaux.sucres, 'eleve');
  assert.equal(p.liquide, false);
});

test('produit inconnu ou sans kcal', () => {
  assert.equal(lireProduit('1', { status: 0 }), null);
  assert.equal(lireProduit('1', { status: 1, product: { product_name: 'x', nutriments: {} } }), null);
});

test('kcal depuis les kJ si les kcal manquent', () => {
  const p = lireProduit('1', { status: 1, product: { nutriments: { energy_100g: 418.4 } } })!;
  assert.equal(Math.round(p.kcal100g), 100);
  assert.equal(p.nom, 'Produit sans nom');
});

test('note : pâte à tartiner à éviter, skyr bon', () => {
  const e = evaluer(lireProduit('1', nutella)!);
  assert.equal(e.note, 'eviter');
  assert.ok(e.moins.includes('Beaucoup de sucre'));
  assert.ok(e.moins.includes('Ultra-transformé'));
  const s = evaluer(lireProduit('2', skyr)!);
  assert.equal(s.note, 'bon');
  assert.equal(s.score, 100);
  assert.ok(s.plus.includes('Riche en protéines'));
  assert.ok(s.plus.includes('Sans additif'));
});

test('un additif à risque empêche le « bon »', () => {
  const avecNitrite = structuredClone(skyr);
  avecNitrite.product.additives_tags = ['en:e250'] as never[];
  const e = evaluer(lireProduit('3', avecNitrite)!);
  assert.equal(e.note, 'moyen');
  assert.deepEqual(e.additifsRisque, [{ code: 'E250', nom: 'nitrite de sodium' }]);
});

test('sans Nutri-Score : note inconnue', () => {
  const sans = structuredClone(skyr) as { product: Record<string, unknown> };
  delete sans.product.nutriscore_grade;
  assert.equal(evaluer(lireProduit('4', sans)!).note, 'inconnu');
});

test('valeurs pour une quantité', () => {
  const r = pourQuantite(lireProduit('1', nutella)!, 30);
  assert.equal(r.kcal, 162);
  assert.equal(r.glucidesG, 17);
  assert.equal(r.nom, 'Nutella (Ferrero) · 30 g');
});
