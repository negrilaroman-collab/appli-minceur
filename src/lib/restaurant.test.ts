/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  corpsRestaurant,
  demandeValide,
  demanderConseilRestaurant,
  depassement,
  nettoyerConseil,
  pourJournal,
  systemeRestaurant,
  texteDemande,
} from './restaurant.ts';

const ctx = { objectifKcal: 1900, kcalMangees: 1100, proteinesG: 140, proteinesMangees: 70 };

test('restaurant : kcal restantes, protéines et allergies dans les consignes', () => {
  const s = systemeRestaurant({ ...ctx, regime: 'allergie aux arachides', prenom: 'Roman' });
  assert.ok(s.includes('Il lui reste environ 800 kcal'));
  assert.ok(s.includes('environ 70 g'));
  assert.ok(s.includes('allergie aux arachides'));
  assert.ok(s.includes('JAMAIS'));
  assert.ok(s.includes("s'appelle Roman"));
  const sans = systemeRestaurant(ctx);
  assert.ok(!sans.includes('Régime'));
  assert.ok(systemeRestaurant({ ...ctx, kcalMangees: 2100 }).includes('dépassé son objectif de 200 kcal'));
});

test('restaurant : demande valide avec un lieu, une carte ou une photo', () => {
  assert.equal(demandeValide({ lieu: '', carte: '', photos: [] }), false);
  assert.equal(demandeValide({ lieu: 'McDo', carte: '', photos: [] }), true);
  assert.equal(demandeValide({ lieu: '', carte: '', photos: ['abc'] }), true);
  const t = texteDemande({ lieu: 'Pizzeria', carte: 'Margherita\nCalzone', photos: ['a', 'b'] });
  assert.ok(t.includes('Pizzeria') && t.includes('Calzone') && t.includes('Les 2 photos'));
});

test('restaurant : photos de la carte envoyées (3 au maximum) avec le schéma JSON', () => {
  const corps = corpsRestaurant({ lieu: 'x', carte: '', photos: ['1', '2', '3', '4'] }, ctx);
  const parts = corps.contents[0].parts;
  assert.equal(parts.filter((p) => 'inline_data' in p).length, 3);
  assert.equal(corps.generationConfig.response_mime_type, 'application/json');
});

test('restaurant : la réponse de l’IA est remise en ordre', () => {
  const c = nettoyerConseil({
    resume: '  Bon appétit ',
    plats: [
      { nom: 'Frites', categorie: 'eviter', kcal: 450 },
      { nom: '', categorie: 'conseille', kcal: 300 },
      { nom: 'Salade poulet', categorie: 'conseille', kcal: 520, kcalMin: 600, kcalMax: 400, proteinesG: 38.6 },
      { nom: 'Wrap', categorie: 'bizarre', kcal: -5 },
    ],
  });
  assert.equal(c.resume, 'Bon appétit');
  assert.deepEqual(c.plats.map((p) => p.nom), ['Salade poulet', 'Wrap', 'Frites']);
  const salade = c.plats[0];
  assert.ok(salade.kcalMin <= salade.kcal && salade.kcal <= salade.kcalMax);
  assert.equal(salade.proteinesG, 39);
  assert.equal(c.plats[1].categorie, 'possible');
  assert.equal(c.plats[1].kcal, 0);
  assert.deepEqual(nettoyerConseil(null), { resume: '', plats: [] });
});

test('restaurant : portion notée dans le journal et dépassement', () => {
  const plat = nettoyerConseil({ plats: [{ nom: 'Burger', categorie: 'possible', kcal: 801, proteinesG: 40, glucidesG: 60, lipidesG: 45 }] }).plats[0];
  assert.deepEqual(pourJournal(plat, 0.5), { nom: 'Burger (moitié)', kcal: 401, proteinesG: 20, glucidesG: 30, lipidesG: 23 });
  assert.equal(pourJournal(plat, 1).nom, 'Burger');
  assert.equal(depassement(plat, 800), 1);
  assert.equal(depassement(plat, 1000), -199);
});

test('restaurant : appel Gemini et réponse illisible', async () => {
  const reponse = (texte: string) => (async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: texte }] }, finishReason: 'STOP' }] }))) as typeof fetch;
  const ok = await demanderConseilRestaurant('cle', { lieu: 'Sushi', carte: '', photos: [] }, ctx, reponse(JSON.stringify({ resume: 'ok', plats: [{ nom: 'Sashimi', categorie: 'conseille', kcal: 350 }] })));
  assert.equal(ok.plats[0].nom, 'Sashimi');
  await assert.rejects(() => demanderConseilRestaurant('cle', { lieu: 'Sushi', carte: '', photos: [] }, ctx, reponse('pas du json')), /illisible/);
});
