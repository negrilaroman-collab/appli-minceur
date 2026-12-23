/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { reponseHorsLigne } from './coach-hors-ligne.ts';
import { avecBalises, lireReponseCoach, platPourJournal, platsDuTexte, suggestionsDuMoment, texteEnCours } from './coach-plats.ts';

const BRUT = `Bonne idée pour ce soir :
- **Omelette** aux légumes, environ 420 kcal

[[REPAS|Omelette aux légumes|diner|420|28|12|29]]
[[REPAS|Skyr et fruits rouges||180 kcal|18|22|1]]
[[SUITE|Une idée sans œufs ?]]
[[SUITE|Donne-moi la recette]]`;

test('sépare le texte, les plats et les questions rapides', () => {
  const r = lireReponseCoach(BRUT);
  assert.equal(r.texte, 'Bonne idée pour ce soir :\n- Omelette aux légumes, environ 420 kcal');
  assert.deepEqual(r.plats, [
    { nom: 'Omelette aux légumes', moment: 'diner', kcal: 420, proteinesG: 28, glucidesG: 12, lipidesG: 29 },
    { nom: 'Skyr et fruits rouges', kcal: 180, proteinesG: 18, glucidesG: 22, lipidesG: 1 },
  ]);
  assert.deepEqual(r.suites, ['Une idée sans œufs ?', 'Donne-moi la recette']);
});

test('pendant l’écriture, aucun morceau de balise ne s’affiche', () => {
  for (let i = 0; i <= BRUT.length; i++) assert.doesNotMatch(texteEnCours(BRUT.slice(0, i)), /\[|REPAS|SUITE/);
  assert.equal(lireReponseCoach('Voilà.\n[[REPAS|Pizza||8').texte, 'Voilà.');
});

test('l’historique renvoyé à Gemini se relit à l’identique', () => {
  const r = lireReponseCoach(BRUT);
  assert.deepEqual(lireReponseCoach(avecBalises(r)), r);
  assert.equal(avecBalises({ texte: 'Salut' }), 'Salut');
});

test('plats impossibles ignorés, fourchettes et milliers lus', () => {
  assert.deepEqual(lireReponseCoach('[[REPAS|Rien||0|0|0|0]][[REPAS||diner|300|1|1|1]][[REPAS|Énorme||90000|1|1|1]]').plats, []);
  assert.equal(lireReponseCoach('[[REPAS|Kebab frites||1 000-1 200|40|100|60]]').plats[0].kcal, 1100);
});

test('sans balise : lit les listes, pas les phrases sur l’objectif', () => {
  assert.deepEqual(platsDuTexte('- Poulet riz : environ 520 kcal, 42 g de protéines\n- Il te reste : 600 kcal\nTon objectif est de 2000 kcal.'), [
    { nom: 'Poulet riz', kcal: 520, proteinesG: 42, glucidesG: 0, lipidesG: 0 },
  ]);
  assert.equal(platsDuTexte('1. Kebab (900 à 1100 kcal)')[0].kcal, 1000);
  const c = { objectifKcal: 2000, proteinesG: 120, kcalMangees: 1400, proteinesMangees: 70, repasDuJour: [], poidsKg: 90, poidsCibleKg: 80 };
  const horsLigne = platsDuTexte(reponseHorsLigne('Je mange quoi ?', c, 19));
  assert.ok(horsLigne.length >= 2 && horsLigne.every((p) => p.kcal > 0 && p.proteinesG > 0));
});

test('quantité mangée et suggestions du moment', () => {
  const plat = { nom: 'Pizza', kcal: 801, proteinesG: 30, glucidesG: 90, lipidesG: 30 };
  assert.deepEqual(platPourJournal(plat, 0.5), { nom: 'Pizza (moitié)', kcal: 401, proteinesG: 15, glucidesG: 45, lipidesG: 15 });
  assert.equal(platPourJournal(plat, 1).nom, 'Pizza');
  assert.equal(platPourJournal(plat, 1.5).nom, 'Pizza (×1,5)');
  assert.match(suggestionsDuMoment(20, 500)[0], /ce soir/);
  assert.match(suggestionsDuMoment(20, -100)[1], /dépassé/);
});
