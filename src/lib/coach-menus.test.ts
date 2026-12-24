/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ajouterSouvenirs, basculerRecette, estPreferee, lireCoachPerso, regimeComplet, souvenirsNouveaux } from './coach-perso.ts';
import { avecBalises, lireReponseCoach } from './coach-plats.ts';
import { ajouterArticles, avancement, cocher, dureeEtape, echanger, estMange, listeCourses, menusPourCoach, persoRestants, prochainPrevu, retirerArticle, texteCourses } from './courses.ts';
import { DONNEES_VIDES } from './donnees.ts';
import { systemeCoach } from './ia-texte.ts';
import { alertesRepas, famillesInterdites, resumeReglages, septJours, systemePlanning, type Planning, type RepasPlanifie } from './planning.ts';
import { remplacerRepas } from './planning-ia.ts';
import { creerSauvegarde, lireSauvegarde } from './sauvegarde.ts';

const dates = septJours('2026-12-21');
const repas = (moment: RepasPlanifie['moment'], nom: string, plus: Partial<RepasPlanifie> = {}): RepasPlanifie => ({
  moment, nom, kcal: 500, proteinesG: 30, lipidesG: 10, glucidesG: 40, tempsMin: 15, ingredients: [`100 g de ${nom}`], etapes: ['Cuire 10 min.'], ...plus,
});
const planning: Planning = {
  creeLe: dates[0], objectifKcal: 1800, conseil: '', manges: [],
  jours: dates.map((date, i) => ({ date, repas: [repas('dejeuner', `midi ${i}`), repas('diner', `soir ${i}`)] })),
  courses: [{ rayon: 'Frais', articles: ['Poulet 500 g', 'Skyr', 'Skyr'] }, { rayon: 'Épicerie', articles: ['Riz 1 kg'] }],
};

test('coach : la balise RETENIR est lue et jamais affichée', () => {
  const r = lireReponseCoach('Noté !\n[[RETENIR|Allergie aux noix]]\n[[SUITE|Une idée ?]]');
  assert.equal(r.texte, 'Noté !');
  assert.deepEqual(r.souvenirs, ['Allergie aux noix']);
  assert.doesNotMatch(avecBalises(r), /RETENIR/);
});

test('mémoire : sans doublon, limitée, et seuls les refus deviennent des interdits', () => {
  assert.deepEqual(ajouterSouvenirs(['N’aime pas le poisson'], ["n'aime pas le poisson.", ' Cuisine  au four ', '']), ['N’aime pas le poisson', 'Cuisine au four']);
  assert.equal(ajouterSouvenirs([], Array.from({ length: 40 }, (_, i) => `s${i}`)).length, 30);
  assert.deepEqual(souvenirsNouveaux(['Allergie aux noix'], ['allergie aux noix', 'A un airfryer']), ['A un airfryer']);
  assert.equal(regimeComplet(undefined, ['Adore le poisson']), undefined);
  assert.equal(regimeComplet('halal', ['Adore le saumon', 'N’aime pas le poisson']), 'halal ; N’aime pas le poisson');
  const familles = famillesInterdites(regimeComplet(undefined, ['Allergie aux crevettes']));
  assert.deepEqual(alertesRepas(repas('diner', 'Wok de gambas'), familles), ['gambas']);
});

test('consignes : ton, mémoire et menus du jour', () => {
  const c = { objectifKcal: 2000, proteinesG: 120, kcalMangees: 0, proteinesMangees: 0, repasDuJour: [], poidsKg: 90, poidsCibleKg: 80 };
  const s = systemeCoach({ ...c, ton: 'direct', souvenirs: ['A un airfryer'], menus: menusPourCoach(planning, dates[0], new Set()) });
  assert.match(s, /Ton : direct/);
  assert.match(s, /- A un airfryer/);
  assert.match(s, /dîner : soir 0 \(500 kcal\)/);
  assert.doesNotMatch(systemeCoach(c), /Ton :|Menus prévus|retenu de vos/);
});

test('menus : réglages dans la consigne', () => {
  const base = { objectifKcal: 1800, proteinesG: 130, avecCollation: true, dates };
  const s = systemePlanning({ ...base, frigo: '3 œufs', preferees: ['Chili'], reglages: { personnes: 3, cuisine: 'avance', petitBudget: true } });
  for (const m of [/pour 3 personnes \(ex\. « 360 g/, /une seule portion/, /2 fois dans la semaine/, /petit budget/, /Déjà à la maison : 3 œufs/, /préférées : Chili/]) assert.match(s, m);
  const simple = systemePlanning(base);
  assert.match(simple, /pour une personne \(ex\. « 120 g/);
  assert.match(simple, /30 minutes maximum en semaine/);
  assert.doesNotMatch(simple, /Déjà à la maison|petit budget/);
});

test('menus : résumé des réglages, et réglages relus depuis une sauvegarde', () => {
  assert.equal(resumeReglages({ personnes: 1, cuisine: 'normal', petitBudget: false }), '1 personne · 30 min par repas');
  const reglages = { personnes: 3, cuisine: 'avance' as const, petitBudget: true, collation: false };
  assert.equal(resumeReglages(reglages), '3 personnes · cuisine 2 fois par semaine · petit budget · sans collation');
  assert.deepEqual(lireCoachPerso({ menus: { reglages, envies: 'poulet' } }), { menus: { reglages, envies: 'poulet' } });
  assert.equal(lireCoachPerso({ menus: { reglages: { personnes: 40, cuisine: 'normal' }, frigo: 3 } }), undefined);
});

test('menus : changer un repas transmet la demande et marque la recette', async () => {
  let demande = '';
  const fetchFn = (async (_u: string, init: any) => {
    demande = JSON.parse(init.body).contents[0].parts[0].text;
    return new Response(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(repas('diner', 'Soupe')) }] } }] }), { status: 200 });
  }) as unknown as typeof fetch;
  const c = { objectifKcal: 1800, proteinesG: 130, avecCollation: true, dates, reglages: { personnes: 2, cuisine: 'normal' as const, petitBudget: false } };
  const r = await remplacerRepas('cle', c, planning.jours[0], planning.jours[0].repas[1], fetchFn, undefined, 'Je veux un plat plus rapide.');
  assert.match(demande, /Je veux un plat plus rapide\./);
  assert.deepEqual([r.personnes, r.remplace], [2, true]);
});

test('menus : échanger deux jours', () => {
  const p = echanger(planning, 'diner', dates[0], dates[3]);
  assert.equal(p.jours[0].repas[1].nom, 'soir 3');
  assert.equal(p.jours[3].repas[1].nom, 'soir 0');
  assert.equal(p.jours[0].repas[0].nom, 'midi 0');
  assert.equal(echanger(planning, 'collation', dates[0], dates[3]), planning);
});

test('menus : noté tant que le repas est dans le journal, prochain repas selon l’heure', () => {
  const p = { ...planning, notes: { [`${dates[0]}:dejeuner`]: 'r1' } };
  assert.equal(estMange(p, dates[0], 'dejeuner', new Set(['r1'])), true);
  assert.equal(estMange(p, dates[0], 'dejeuner', new Set()), false);
  assert.equal(estMange({ ...planning, manges: [`${dates[0]}:diner`] }, dates[0], 'diner', new Set()), true); // anciens plannings
  assert.equal(prochainPrevu(p, dates[0], 12, new Set(['r1']))?.nom, 'soir 0');
  assert.equal(prochainPrevu(p, dates[0], 12, new Set())?.nom, 'midi 0');
  assert.equal(prochainPrevu(p, '2027-02-01', 12, new Set()), undefined);
});

test('courses : cocher, ajouter, retirer, partager le reste', () => {
  let p = ajouterArticles(planning, 'Café, lait 1,5 L\ncafé');
  assert.deepEqual(p.perso, ['Café', 'lait 1,5 L']);
  assert.deepEqual(avancement(listeCourses(p)), { faits: 0, total: 5 });
  p = cocher(cocher(p, 'frais|skyr'), 'ajoutés par toi|café');
  assert.deepEqual(avancement(listeCourses(p)), { faits: 2, total: 5 });
  assert.deepEqual(persoRestants(p), ['lait 1,5 L']);
  const t = texteCourses(p);
  assert.match(t, /Poulet 500 g/);
  assert.doesNotMatch(t, /Skyr|Café/);
  assert.equal(avancement(listeCourses(cocher(p, 'frais|skyr'))).faits, 1);
  assert.deepEqual([retirerArticle(p, 'Café').perso, retirerArticle(p, 'Café').coches], [['lait 1,5 L'], ['frais|skyr']]);
});

test('courses : les ingrédients d’un plat changé s’ajoutent', () => {
  const jours = planning.jours.map((j, i) => (i === 2 ? { ...j, repas: [j.repas[0], repas('diner', 'tofu', { remplace: true })] } : j));
  assert.deepEqual(listeCourses({ ...planning, jours }).at(-1), { rayon: 'Plats changés', articles: [{ cle: 'plats changés|100 g de tofu', nom: '100 g de tofu', coche: false }] });
});

test('cuisine : durée du minuteur lue dans l’étape', () => {
  assert.equal(dureeEtape('Cuire 10 à 12 min à feu doux.'), 600);
  assert.equal(dureeEtape('Enfourne 25 minutes à 180 °C'), 1500);
  assert.equal(dureeEtape('Laisse mijoter 1 h 30.'), 5400);
  assert.equal(dureeEtape('Fais dorer 45 secondes'), 45);
  assert.equal(dureeEtape('Ajoute 100 g de skyr et 2 œufs'), undefined);
  assert.equal(dureeEtape('Coupe en 4 minces tranches'), undefined);
});

test('recettes préférées et sauvegarde : tout revient après restauration', () => {
  const chili = repas('diner', 'Chili', { personnes: 2, alertes: ['x'], remplace: true });
  const recettes = basculerRecette([], chili);
  assert.equal(estPreferee(recettes, { nom: 'chili' }), true);
  assert.deepEqual(basculerRecette(recettes, chili), []);
  const coach = { ton: 'drole' as const, souvenirs: ['A un airfryer'], gardees: [{ id: 'g', date: dates[0], texte: 'Salut' }], recettes };
  const lu = lireSauvegarde(creerSauvegarde({ ...DONNEES_VIDES, pesees: [{ date: dates[0], poidsKg: 90 }], coach }));
  assert.ok(lu.ok);
  assert.deepEqual(JSON.parse(JSON.stringify(lu.donnees.coach)), JSON.parse(JSON.stringify(coach)));
  assert.equal(lireCoachPerso({ ton: 'méchant', souvenirs: [3], gardees: [null], recettes: [{}] }), undefined);
});
