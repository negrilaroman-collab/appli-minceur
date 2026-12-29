/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  alertesRepas,
  ecartJour,
  famillesInterdites,
  momentsVoulus,
  nettoyerPlanning,
  nomJour,
  septJours,
  systemePlanning,
  verifierPlanning,
  type ContextePlanning,
} from './planning.ts';
import { texteCourses } from './courses.ts';
import { genererPlanning, remplacerRepas } from './planning-ia.ts';

const dates = septJours('2026-12-21');
const ctx: ContextePlanning = { objectifKcal: 1800, proteinesG: 130, regime: 'pas de porc, allergie aux noix', moments: momentsVoulus(), dates };

const repas = (moment: string, nom: string, kcal: number, ingredients: string[] = ['100 g de riz']) => ({
  moment, nom, kcal, proteinesG: 30, lipidesG: 10, glucidesG: 40, tempsMin: 15, ingredients, etapes: ['Cuire.'],
});

test('planning : 7 jours à partir d’aujourd’hui, avec les bons noms', () => {
  assert.equal(dates.length, 7);
  assert.equal(dates[0], '2026-12-21');
  assert.equal(dates[6], '2026-12-27');
  assert.equal(nomJour('2026-12-21'), 'Lundi');
  assert.deepEqual(septJours('2026-12-30').slice(1, 3), ['2026-12-31', '2027-01-01']);
});

test('planning : la consigne contient l’objectif kcal, les protéines et le régime', () => {
  const s = systemePlanning(ctx);
  assert.ok(s.includes('1800 kcal'));
  assert.ok(s.includes('entre 1710 et 1890'));
  assert.ok(s.includes('130 g de protéines'));
  assert.ok(s.includes('pas de porc, allergie aux noix'));
  assert.ok(s.includes('collation'));
  assert.ok(!systemePlanning({ ...ctx, moments: momentsVoulus(['dejeuner', 'diner']), regime: undefined }).includes('collation'));
  assert.ok(!systemePlanning({ ...ctx, regime: undefined }).includes('Régime'));
});

test('planning : réponse remise en ordre, doublons et repas vides écartés', () => {
  const brut = {
    jours: [
      { date: dates[0], repas: [repas('diner', 'Soupe', 500), repas('petit-dej', 'Porridge', 400), repas('diner', 'Doublon', 1), { nom: '' }] },
      { date: 'mauvaise', repas: [repas('dejeuner', 'Salade', 600)] },
    ],
    courses: [{ rayon: 'Frais', articles: ['Poulet 500 g', ''] }, { rayon: 'Vide', articles: [] }],
    conseil: ' Courage ! ',
  };
  const p = nettoyerPlanning(brut, dates);
  assert.equal(p.jours.length, 7);
  assert.deepEqual(p.jours[0].repas.map((r) => r.nom), ['Porridge', 'Soupe']);
  assert.equal(p.jours[1].repas[0].nom, 'Salade'); // pris par position si la date est fausse
  assert.equal(p.jours[2].repas.length, 0);
  assert.deepEqual(p.courses, [{ rayon: 'Frais', articles: ['Poulet 500 g'] }]);
  assert.equal(p.conseil, 'Courage !');
});

test('planning : écart à l’objectif du jour', () => {
  const j = (k: number) => ({ date: dates[0], repas: [repas('dejeuner', 'X', k) as any] });
  assert.equal(ecartJour(j(1800), 1800), 'ok');
  assert.equal(ecartJour(j(2100), 1800), 'trop');
  assert.equal(ecartJour(j(1400), 1800), 'peu');
});

test('régime : familles devinées depuis le texte libre', () => {
  assert.deepEqual(famillesInterdites('pas de porc, allergie aux noix').sort(), ['noix', 'porc']);
  assert.deepEqual(famillesInterdites('Je mange halal'), ['porc', 'alcool']);
  assert.ok(famillesInterdites('végétarien').includes('viande'));
  assert.ok(famillesInterdites('végétarien').includes('poisson'));
  assert.ok(!famillesInterdites('pescétarien').includes('poisson'));
  assert.ok(famillesInterdites('vegan').includes('lait'));
  assert.deepEqual(famillesInterdites('intolérant au lactose'), ['lait']);
  assert.deepEqual(famillesInterdites('allergie aux œufs'), ['oeuf']);
  assert.deepEqual(famillesInterdites('Pas d’œuf'), ['oeuf']);
  assert.deepEqual(famillesInterdites('maladie cœliaque'), ['gluten']);
  assert.deepEqual(famillesInterdites(''), []);
  assert.deepEqual(famillesInterdites(undefined), []);
});

test('régime : repère les ingrédients interdits sans faux positifs', () => {
  assert.deepEqual(alertesRepas({ nom: 'Omelette au jambon', ingredients: ['2 œufs'] }, ['porc']), ['jambon']);
  assert.deepEqual(alertesRepas({ nom: 'Salade', ingredients: ['laitue', 'tomate'] }, ['lait']), []);
  assert.deepEqual(alertesRepas({ nom: 'Porridge', ingredients: ["200 ml de lait d'amande"] }, ['lait']), []);
  assert.deepEqual(alertesRepas({ nom: 'Porridge', ingredients: ["200 ml de lait d'amande"] }, ['noix']), ['amande']);
  assert.deepEqual(alertesRepas({ nom: 'Pâtes', ingredients: ['80 g de pâtes sans gluten'] }, ['gluten']), []);
  assert.deepEqual(alertesRepas({ nom: 'Yaourt aux noix', ingredients: [] }, ['noix']), ['noix']);
  assert.deepEqual(alertesRepas({ nom: 'Poulet rôti', ingredients: ['lardons'] }, ['porc']), ['lardon']);
  assert.deepEqual(alertesRepas({ nom: 'Riz cantonais', ingredients: ['riz', 'petits pois'] }, []), []);
});

test('régime : verifierPlanning marque seulement les repas suspects', () => {
  const jours = verifierPlanning([{ date: dates[0], repas: [repas('dejeuner', 'Quiche lardons', 600) as any, repas('diner', 'Soupe', 400) as any] }], 'sans porc');
  assert.deepEqual(jours[0].repas[0].alertes, ['lardon']);
  assert.equal(jours[0].repas[1].alertes, undefined);
});

test('courses : texte à partager', () => {
  const t = texteCourses({ jours: [{ date: dates[0], repas: [] }], courses: [{ rayon: 'Frais', articles: ['Poulet 500 g'] }] });
  assert.ok(t.startsWith('🛒 Courses de la semaine (à partir du lundi)'));
  assert.ok(t.includes('FRAIS\n- Poulet 500 g'));
});

// ---------- Appels IA (fetch simulé) ----------

const reponse = (obj: unknown, finishReason = 'STOP') =>
  new Response(JSON.stringify({ candidates: [{ finishReason, content: { parts: [{ text: JSON.stringify(obj) }] } }] }), { status: 200 });

const semaine = (dinerJour0: string) => ({
  jours: dates.map((date, i) => ({
    date,
    repas: [repas('petit-dej', 'Porridge', 400), repas('dejeuner', 'Poulet riz', 650), repas('collation', 'Pomme', 150), repas('diner', i === 0 ? dinerJour0 : 'Soupe', 600)],
  })),
  courses: [{ rayon: 'Frais', articles: ['Poulet'] }],
  conseil: 'Prépare le riz le dimanche.',
});

test('IA : génère la semaine et refait un repas interdit', async () => {
  const corps: any[] = [];
  const fetchFn = (async (_url: string, init: any) => {
    corps.push(JSON.parse(init.body));
    return corps.length === 1 ? reponse(semaine('Quiche aux lardons')) : reponse(repas('diner', 'Quiche au thon', 600, ['thon']));
  }) as unknown as typeof fetch;
  const p = await genererPlanning('cle', ctx, '2026-12-21', fetchFn, async () => {});
  assert.equal(corps.length, 2);
  assert.equal(corps[0].generationConfig.response_mime_type, 'application/json');
  assert.ok(corps[0].system_instruction.parts[0].text.includes('allergie aux noix'));
  assert.ok(corps[1].contents[0].parts[0].text.includes('contenait lardon'));
  assert.equal(p.jours[0].repas[3].nom, 'Quiche au thon');
  assert.equal(p.jours[0].repas[3].alertes, undefined);
  assert.equal(p.jours.length, 7);
  assert.deepEqual(p.manges, []);
  assert.equal(p.objectifKcal, 1800);
});

test('IA : menu incomplet ou coupé → message clair', async () => {
  const vide = (async () => reponse({ jours: [], courses: [], conseil: '' })) as unknown as typeof fetch;
  await assert.rejects(genererPlanning('cle', ctx, '2026-12-21', vide), /incomplet/);
  const coupe = (async () => reponse({}, 'MAX_TOKENS')) as unknown as typeof fetch;
  await assert.rejects(genererPlanning('cle', ctx, '2026-12-21', coupe), /trop long/);
});

test('IA : remplacer un repas garde le même moment', async () => {
  const fetchFn = (async () => reponse(repas('dejeuner', 'Wok de légumes', 500))) as unknown as typeof fetch;
  const r = await remplacerRepas('cle', ctx, { date: dates[0], repas: [] }, repas('diner', 'Soupe', 500) as any, fetchFn);
  assert.equal(r.moment, 'diner');
  assert.equal(r.nom, 'Wok de légumes');
});
