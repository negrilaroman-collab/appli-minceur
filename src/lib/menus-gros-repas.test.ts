import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ajouterGrosRepas, annulerGrosRepas, preparerGrosRepas } from './gros-repas.ts';
import { cibleJour, cibleMenus, joursPourIA, menusVisibles, momentsManquants, phraseMenus } from './menus-gros-repas.ts';
import { objectifKcal, sansGrosRepas, type Profil } from './nutrition.ts';
import { genererPlanning, remplacerDans } from './planning-ia.ts';
import { demandeRemplacement, septJours, systemePlanning, totalJour, type ContextePlanning, type MomentPlanning, type Planning, type RepasPlanifie } from './planning.ts';

const AUJ = '2027-01-04'; // lundi
const JOURS = septJours(AUJ);
const [, MARDI, MERCREDI] = JOURS;
const DEUX: MomentPlanning[] = ['dejeuner', 'diner'];
const alex: Profil = { sexe: 'homme', age: 30, tailleCm: 180, poidsKg: 90, poidsCibleKg: 80, activite: 'leger', rythme: 'normal' } as Profil;
const base = objectifKcal(alex, AUJ);
const avecFete = (extraKcal = 900, moment: 'dejeuner' | 'diner' = 'diner'): Profil => ({ ...alex, grosRepas: ajouterGrosRepas([], preparerGrosRepas(alex, { date: MARDI, moment, extraKcal }, AUJ), AUJ) });
const plat = (moment: MomentPlanning, nom: string, kcal: number): RepasPlanifie => ({ moment, nom, kcal, proteinesG: 30, lipidesG: 10, glucidesG: 40, tempsMin: 20, ingredients: ['200 g de riz'], etapes: ['Cuire.'] });
const menus = (): Planning => ({ creeLe: AUJ, objectifKcal: base, courses: [], conseil: '', manges: [], jours: JOURS.map((date, i) => ({ date, repas: [plat('dejeuner', `Midi ${i}`, base * 0.54), plat('diner', `Soir ${i}`, base * 0.46)] })) });
const contexte = (p: Profil, moments = DEUX): ContextePlanning => ({ objectifKcal: base, proteinesG: 130, moments, dates: JOURS, parJour: joursPourIA(p, base, JOURS, moments) });

test("menus : l'objectif de chaque jour est celui du reste de l'appli", () => {
  const p = avecFete();
  for (const d of JOURS) {
    const c = cibleJour(p, base, d, DEUX);
    assert.equal(c.objectif, objectifKcal(p, d));
    assert.equal(c.menus + (c.gros?.kcal ?? 0), c.objectif);
  }
  // Le déjeuner du jour J reste un déjeuner normal : les kcal en plus vont au gros repas.
  assert.equal(cibleJour(p, base, MARDI, DEUX).menus, cibleJour(alex, base, MARDI, DEUX).menus - (cibleJour(p, base, MARDI, DEUX).gros!.kcal - 900));
  assert.ok(cibleJour(p, base, MARDI, DEUX).menus > base * 0.5);
});

test('menus : pause, repas pas habituel, repas unique, aucun gros repas', () => {
  const p = avecFete();
  assert.deepEqual(cibleJour({ ...p, pause: { debut: AUJ, fin: JOURS[6] } } as Profil, base, MARDI, DEUX), { objectif: base, menus: base });
  // Un dîner de fête pour quelqu'un qui ne dîne jamais : le déjeuner reste prévu.
  const c = cibleJour(p, base, MARDI, ['dejeuner']);
  assert.ok(c.gros!.kcal > 900 && c.menus > base * 0.5);
  assert.equal(cibleJour(p, base, MARDI, ['diner']).menus, 0);
  assert.equal(joursPourIA(alex, base, JOURS, DEUX), undefined);
  assert.equal(phraseMenus(alex, base, JOURS, DEUX, AUJ), null);
  assert.match(phraseMenus(p, base, JOURS, DEUX, AUJ)!, /^Gros repas demain soir : environ .* rien à cuisiner\. 5 jours un peu plus légers : /);
});

test("menus : l'IA reçoit les jours particuliers, et rien ne change sans gros repas", () => {
  const texte = systemePlanning(contexte(avecFete()));
  assert.match(texte, /Exceptions, .*Mardi 2027-01-05 : .*pour le dîner, ne le prévois pas\. Seulement : déjeuner \(environ \d+ kcal\)/);
  assert.match(texte, new RegExp(`Mercredi 2027-01-06 : ${base - 150} kcal au total`));
  assert.doesNotMatch(systemePlanning(contexte(alex)), /Exceptions/);
  const [jour] = menus().jours;
  assert.match(demandeRemplacement(jour, jour.repas[1]), /^Propose un autre dîner pour Lundi, .* différent de « Soir 0 » et des autres repas du jour \(Midi 0\)\.$/);
  assert.match(demandeRemplacement({ ...jour, repas: [jour.repas[0]] }, plat('diner', '', 900)), /^Propose un dîner pour Lundi, d'environ 900 kcal et 30 g de protéines, différent des autres repas du jour \(Midi 0\)\.$/);
});

const fausseIA = (demandes: string[]) =>
  (async (_u: unknown, o: { body: string }) => {
    const demande = JSON.parse(o.body).contents[0].parts[0].text as string;
    demandes.push(demande);
    // Comme une IA distraite : elle propose les deux repas tous les jours, à la même taille.
    const jours = [...demande.matchAll(/\d{4}-\d{2}-\d{2}/g)].map(([date]) => ({ date, repas: [plat('dejeuner', 'Riz', 1100), plat('diner', 'Soupe', 900)] }));
    const texte = JSON.stringify({ jours, courses: [], conseil: '' });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: texte }] }, finishReason: 'STOP' }] }), { status: 200 });
  }) as unknown as typeof fetch;

test('menus : une nouvelle semaine laisse le gros repas libre et vise chaque jour son objectif', async () => {
  const p = avecFete();
  const demandes: string[] = [];
  const pl = await genererPlanning('cle', contexte(p), AUJ, fausseIA(demandes));
  assert.equal(demandes.length, 1);
  assert.deepEqual(pl.jours[1].repas.map((r) => r.moment), ['dejeuner']);
  for (const j of pl.jours) {
    const { menus: voulu } = cibleJour(p, base, j.date, DEUX);
    assert.ok(Math.abs(totalJour(j).kcal - voulu) <= voulu * 0.03 + 2, `${j.date} : ${totalJour(j).kcal} pour ${voulu}`);
  }
  assert.equal(pl.objectifKcal, base);
});

test("menus : si le gros repas est le seul repas du jour, l'IA n'est pas interrogée pour ce jour", async () => {
  const demandes: string[] = [];
  const pl = await genererPlanning('cle', contexte(avecFete(), ['diner']), AUJ, fausseIA(demandes));
  assert.doesNotMatch(demandes[0], new RegExp(MARDI));
  assert.deepEqual(pl.jours.map((j) => j.date), JOURS);
  assert.deepEqual(pl.jours.map((j) => j.repas.length), [1, 0, 1, 1, 1, 1, 1]);
});

test('menus déjà faits : le plat est mis de côté, puis revient si on annule', () => {
  const p = avecFete();
  const pl = menus();
  const vus = menusVisibles(pl, p, DEUX, new Set());
  assert.deepEqual(vus.jours.map((j) => j.repas.length), [2, 1, 2, 2, 2, 2, 2]);
  assert.deepEqual(momentsManquants(pl, vus.jours[1], 'diner'), []);
  const annule = { ...p, grosRepas: annulerGrosRepas(p.grosRepas!, MARDI, AUJ) };
  assert.deepEqual(menusVisibles(pl, annule, DEUX, new Set()), pl);
  assert.deepEqual(menusVisibles(pl, sansGrosRepas(p), DEUX, new Set()), pl);
});

test('menus : un plat déjà noté dans le journal reste affiché et compte dans la journée', () => {
  const p = avecFete();
  const pl = { ...menus(), notes: { [`${MARDI}:diner`]: 'r9' } };
  assert.equal(menusVisibles(pl, p, DEUX, new Set(['r9'])).jours[1].repas.length, 2);
  assert.deepEqual(cibleMenus(pl, p, MARDI, DEUX, new Set(['r9'])), { objectif: base + 900, menus: base + 900 });
  // Supprimé du journal : il est de nouveau mis de côté.
  assert.equal(menusVisibles(pl, p, DEUX, new Set()).jours[1].repas.length, 1);
});

test('menus : gros repas annulé après la préparation, le repas manquant est signalé et peut être ajouté', () => {
  const pl = menus();
  pl.jours[1].repas = [pl.jours[1].repas[0]];
  assert.deepEqual(momentsManquants(pl, pl.jours[1]), ['diner']);
  const jours = remplacerDans(remplacerDans(pl.jours, MARDI, plat('diner', 'Gratin', 900)), MERCREDI, plat('dejeuner', 'Wok', 900));
  assert.deepEqual(jours[1].repas.map((r) => r.nom), ['Midi 1', 'Gratin']);
  assert.deepEqual(jours[2].repas.map((r) => r.nom), ['Wok', 'Soir 2']);
});
