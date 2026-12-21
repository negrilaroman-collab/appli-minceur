/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  codeAmi,
  comparer,
  compterMedailles,
  compteurVictoires,
  creerCode,
  fusionnerCode,
  lireAmis,
  lireCode,
  medaille,
  messagePartage,
  moyenneSemaine,
  scoreJour,
  scoresJours,
} from './defi.ts';

test('score : proximité de l’objectif, sans bonus pour manger trop peu', () => {
  assert.equal(scoreJour(2000, 2000), 100);
  assert.equal(scoreJour(1940, 2000), 97);
  assert.equal(scoreJour(2060, 2000), 97); // 3 % au-dessus = 3 % en dessous
  assert.equal(scoreJour(1000, 2000), 50); // manger la moitié ne fait pas gagner
  assert.equal(scoreJour(4500, 2000), 0);
  assert.equal(scoreJour(0, 2000), null);
  assert.ok(scoreJour(1600, 2000)! < scoreJour(1900, 2000)!);
});

test('médailles : 75 % = argent', () => {
  assert.equal(medaille(98).cle, 'diamant');
  assert.equal(medaille(97).cle, 'diamant');
  assert.equal(medaille(92).cle, 'or');
  assert.equal(medaille(75).cle, 'argent');
  assert.equal(medaille(74).cle, 'bronze');
  assert.equal(medaille(59).cle, 'aucune');
  assert.equal(medaille(null).cle, 'aucune');
  assert.deepEqual(compterMedailles([98, 91, 80, null, 40]), { diamant: 1, or: 1, argent: 1, bronze: 0, aucune: 1 });
});

test('scores des jours : boisson seule = pas noté, jour vide compte 0 dans la moyenne', () => {
  const repas = [
    { date: '2026-12-20', kcal: 1900, moment: 'diner' },
    { date: '2026-12-19', kcal: 150, moment: 'boisson' },
  ];
  const s = scoresJours(repas, 2000, '2026-12-20', 3);
  assert.deepEqual(s, [null, null, 95]);
  assert.equal(moyenneSemaine(s), 32);
});

test('code : aller-retour dans un message WhatsApp', () => {
  const c = { prenom: 'Léa', date: '2026-12-20', scores: [90, null, 97, 100, 0, 75, 98] };
  assert.equal(creerCode(c), 'DEFI1|Léa|2026-12-20|90,-,97,100,0,75,98');
  const msg = messagePartage(c);
  assert.match(msg, /98 %/);
  assert.match(msg, /💎/);
  assert.deepEqual(lireCode(`Salut !\n${msg}\nà demain`), c);
  assert.equal(lireCode('bonjour'), null);
  assert.equal(lireCode('DEFI1|Léa|2026-12-20|90,101,97,100,0,75,98'), null);
  assert.equal(lireCode('DEFI1|Léa|2026-12-20|90,97'), null);
  assert.equal(creerCode({ ...c, prenom: 'A|B' }).split('|')[1], 'A B');
});

test('duel : 97 contre 98 = le pote gagne, même score = égalité', () => {
  const code = (s: number | null) => ({ prenom: 'Max', date: '2026-12-20', scores: [80, 80, 80, 80, 80, 80, s] });
  const mes = (s: number | null) => [80, 80, 80, 80, 80, 80, s];

  const serre = comparer(mes(97), code(98));
  assert.equal(serre.issueJour, 'ami');
  assert.ok(serre.duoDeChoc);
  assert.match(serre.message, /Max gagne d’un cheveu/);
  assert.equal(comparer(mes(98), code(98)).titre, '🤝 Duo de choc, ex æquo !');

  const perdu = comparer(mes(85), code(88));
  assert.equal(perdu.issueJour, 'ami');
  assert.match(perdu.titre, /Max gagne/);

  const gagne = comparer(mes(88), code(70));
  assert.equal(gagne.issueJour, 'moi');
  assert.ok(!gagne.duoDeChoc);

  const choc = comparer(mes(91), code(99));
  assert.ok(choc.duoDeChoc);
  assert.match(choc.titre, /Duo de choc/);

  const egal = comparer(mes(70), code(70));
  assert.match(egal.titre, /Égalité/);

  const absent = comparer(mes(80), code(null));
  assert.equal(absent.issueJour, 'moi');
  assert.match(absent.message, /pas noté/);
});

test('amis : fusion des codes et compteur de victoires', () => {
  let amis = fusionnerCode({}, { prenom: 'Max', date: '2026-12-14', scores: [50, 50, 50, 50, 50, 50, 50] });
  amis = fusionnerCode(amis, { prenom: 'Max', date: '2026-12-20', scores: [90, 90, 90, 90, 90, 90, 95] });
  assert.equal(Object.keys(amis.Max.scores).length, 13);
  assert.equal(amis.Max.dernierJour, '2026-12-20');
  // Un vieux code ne recule pas la date.
  amis = fusionnerCode(amis, { prenom: 'Max', date: '2026-12-10', scores: [1, 1, 1, 1, 1, 1, 1] });
  assert.equal(amis.Max.dernierJour, '2026-12-20');
  assert.equal(codeAmi('Max', amis.Max).scores[6], 95);

  const c = compteurVictoires(amis.Max, (d) => (d <= '2026-12-14' ? 80 : 92), '2026-12-21');
  assert.ok(c.moi >= 6); // jours du 14 et avant : 80 contre 50 ou 1
  assert.equal(c.duosDeChoc, 6);
  assert.deepEqual(lireAmis({ Max: amis.Max, X: 'n’importe quoi' }).Max.dernierJour, '2026-12-20');
  assert.deepEqual(lireAmis(null), {});
});

test('sauvegarde : les amis du défi sont gardés', async () => {
  const { creerSauvegarde, lireSauvegarde } = await import('./sauvegarde.ts');
  const { DONNEES_VIDES } = await import('./donnees.ts');
  const amis = fusionnerCode({}, { prenom: 'Max', date: '2026-12-20', scores: [90, 90, 90, 90, 90, 90, 95] });
  const l = lireSauvegarde(creerSauvegarde({ ...DONNEES_VIDES, repas: [{ id: '1', date: '2026-12-20', moment: 'diner', nom: 'x', kcal: 500, proteinesG: 0, lipidesG: 0, glucidesG: 0 }], amisDefi: amis }));
  assert.ok(l.ok && l.donnees.amisDefi?.Max.scores['2026-12-20'] === 95);
});
