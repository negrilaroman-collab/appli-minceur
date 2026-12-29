// Bugs trouvés pendant l'audit du 29/12/2026 : chaque test échouait avant la correction.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { verifierAllergies } from './allergies-produit.ts';
import { reponseHorsLigne } from './coach-hors-ligne.ts';
import { DONNEES_VIDES } from './donnees.ts';
import { chargerDonnees } from './lecture-donnees.ts';
import { alertesRepas, famillesInterdites } from './planning.ts';
import { lireSauvegarde } from './sauvegarde.ts';
import { bilanSemaine, decalerJour } from './suivi.ts';

const alertes = (nom: string, ingredients: string[], regime: string) => alertesRepas({ nom, ingredients }, famillesInterdites(regime));

test('allergies : « blé », « cacahouètes », « pescétarien » sont reconnus', () => {
  assert.deepEqual(famillesInterdites('allergie au blé'), ['gluten']);
  assert.deepEqual(famillesInterdites('Blé, noix').sort(), ['gluten', 'noix']);
  assert.deepEqual(famillesInterdites('allergie aux cacahouètes'), ['arachide']);
  assert.deepEqual(famillesInterdites('pescétarien'), ['viande']);
  assert.deepEqual(famillesInterdites('pescetarienne'), ['viande']);
  assert.deepEqual(famillesInterdites('allergie à la moutarde'), ['moutarde']);
});

test('allergies : « sans sucre » n’excuse pas l’allergène de la même ligne', () => {
  assert.deepEqual(alertes('Tartine', ['30 g de beurre de cacahuète sans sucre ajouté'], 'arachide'), ['cacahuète', 'beurre de cacahuète']);
  assert.deepEqual(alertes('Porridge', ['yaourt aux noisettes sans sucre'], 'noix'), ['noisette']);
  assert.deepEqual(alertes('Crumble sans gluten aux amandes', ['pomme'], 'noix'), ['amande']);
  assert.deepEqual(alertes('Pâtes sans gluten au parmesan', ['pâtes sans gluten'], 'sans gluten, sans lactose'), ['parmesan']);
  assert.deepEqual(alertes('Wok', ['50 g de cacahouètes'], 'arachide'), ['cacahouète']);
});

test('allergies : un produit choisi « sans » l’allergène reste accepté', () => {
  assert.deepEqual(alertes('Pâtes au pesto', ['100 g de pâtes sans gluten'], 'gluten'), []);
  assert.deepEqual(alertes('Bol', ['yaourt sans lactose'], 'lactose'), []);
  assert.deepEqual(alertes('Gâteau', ['gâteau sans gluten ni lait'], 'gluten et lait'), []);
  assert.deepEqual(alertes('Gâteau', ['mélange sans fruits à coque'], 'fruits à coque'), []);
  assert.deepEqual(alertes('Tartine', ['pain sans gluten', 'farine de blé'], 'gluten'), ['blé', 'farine']);
});

test('allergies : pain, pizza, pâte à tarte… contiennent du gluten', () => {
  for (const plat of ['Baguette', 'Brioche', 'Pizza', 'Gnocchis', 'Pâte brisée', 'Macaronis']) assert.ok(alertes(plat, [], 'gluten').length, plat);
});

test('scanner : une allergie au blé est vérifiée', () => {
  const base = { nom: 'Biscuit', traces: [], ingredients: 'farine de blé, sucre', vegetarien: true };
  assert.deepEqual(verifierAllergies({ ...base, allergenes: ['gluten'] }, 'allergie au blé')?.contient, ['gluten']);
  // Moutarde écrite dans la liste mais pas étiquetée : à vérifier, surtout pas « absent ».
  assert.deepEqual(verifierAllergies({ ...base, ingredients: 'eau, moutarde', allergenes: [] }, 'moutarde')?.inconnu, ['moutarde']);
});

test('coach sans IA : pas d’amandes ni de yaourt à quelqu’un d’allergique', () => {
  const c = { objectifKcal: 2000, proteinesG: 120, kcalMangees: 500, proteinesMangees: 20, repasDuJour: [], poidsKg: 80, poidsCibleKg: 75 };
  const faim = (regime?: string) => reponseHorsLigne('j’ai faim', { ...c, regime }, 16);
  assert.match(faim(), /un fruit, un yaourt nature ou quelques amandes/);
  assert.doesNotMatch(faim('allergie aux noix'), /amande/);
  assert.match(faim('allergie aux noix'), /un fruit ou un yaourt nature/);
  assert.doesNotMatch(faim('allergie aux noix et au lait'), /amande|yaourt/);
});

test('bilan : la journée en cours ne fait pas baisser la moyenne mangée', () => {
  const jour = '2026-12-15';
  const pesees = [-14, -7, 0].map((n) => ({ date: decalerJour(jour, n), poidsKg: 90 }));
  const repas = [
    ...[-7, -6, -5, -4, -3, -2, -1].map((n) => ({ date: decalerJour(jour, n), kcal: 2300, moment: 'diner' })),
    { date: jour, kcal: 300, moment: 'petit-dej' },
  ];
  const b = bilanSemaine(pesees, repas, jour, 2100, () => 1975);
  assert.equal(b.moyenneKcal, 2300);
  assert.equal(b.joursNotes, 7);
  // 200 kcal au-dessus de l'objectif : on ne propose pas de le baisser encore.
  assert.equal(b.kcalPropose, 2100);
});

test('sauvegarde : macros ou moment manquants ne donnent pas « NaN »', () => {
  const lu = lireSauvegarde(JSON.stringify({ format: 'appli-minceur-sauvegarde', version: 1, creeLe: '', donnees: { repas: [{ id: '1', date: '2026-12-01', nom: 'Pâtes', kcal: 500 }] } }));
  assert.ok(lu.ok);
  assert.deepEqual(lu.donnees.repas[0], { id: '1', date: '2026-12-01', moment: 'collation', nom: 'Pâtes', kcal: 500, proteinesG: 0, glucidesG: 0, lipidesG: 0 });
});

const memoire = (contenu: Record<string, string>, pannes = 0) => ({
  contenu,
  lectures: 0,
  async getItem(cle: string) {
    if (this.lectures++ < pannes) throw new Error('disque');
    return contenu[cle] ?? null;
  },
  async setItem(cle: string, v: string) {
    contenu[cle] = v;
  },
});
const vite = async () => {};

test('démarrage : lecture normale, premier lancement et petite panne', async () => {
  assert.deepEqual(await chargerDonnees(memoire({}), 'k', vite), { etat: 'ok', donnees: DONNEES_VIDES });
  const m = memoire({ k: JSON.stringify({ eauMl: { '2026-12-01': 500 } }) }, 2);
  const r = await chargerDonnees(m, 'k', vite);
  assert.ok(r.etat === 'ok' && r.donnees.eauMl['2026-12-01'] === 500);
});

test('démarrage : une lecture impossible ne se transforme jamais en données vides', async () => {
  const m = memoire({ k: '{"repas":[]}' }, 99);
  assert.deepEqual(await chargerDonnees(m, 'k', vite), { etat: 'illisible' });
  assert.equal(m.contenu.k, '{"repas":[]}');
});

test('démarrage : des données abîmées sont mises de côté avant de continuer', async () => {
  for (const brut of ['{"repas":[{"id"', 'null', '[]']) {
    const m = memoire({ k: brut });
    assert.deepEqual(await chargerDonnees(m, 'k', vite), { etat: 'abime' });
    assert.equal(m.contenu['k/abime'], brut);
    assert.equal(m.contenu.k, brut);
  }
});
