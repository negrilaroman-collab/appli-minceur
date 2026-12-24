/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { DONNEES_VIDES, extraireDonnees, type Donnees, type Repas } from './donnees.ts';
import { depenseTotale, enPause, objectifKcal, type Profil } from './nutrition.ts';
import { cheminParcouru, etatJour, jourDifficile, joursNotes, lireMensurations, mesureProche, objectifDuJour, signe, statsSemaine, textePartage, tropheesSuivi } from './progres.ts';
import { creerSauvegarde, lireSauvegarde } from './sauvegarde.ts';
import { decalerJour } from './suivi.ts';

const alex: Profil = { sexe: 'homme', age: 30, tailleCm: 180, poidsKg: 90, poidsCibleKg: 80, activite: 'leger', rythme: 'normal' };
const repas = (date: string, kcal: number, moment: Repas['moment'] = 'dejeuner'): Repas => ({ id: `${date}${kcal}`, date, moment, nom: 'x', kcal, proteinesG: 50, lipidesG: 0, glucidesG: 0 });

test('chemin : pourcentage, prochain quart, objectif atteint, prise de poids', () => {
  const pesees = [{ date: '2026-11-01', poidsKg: 90 }, { date: '2026-12-20', poidsKg: 87 }];
  const c = cheminParcouru(pesees, 80, '2026-12-24')!;
  assert.equal(c.pct, 30);
  assert.deepEqual(c.palier, { kg: 85, resteKg: 2, pct: 50 });
  assert.equal(cheminParcouru([...pesees, { date: '2026-12-24', poidsKg: 73 }], 80, '2026-12-24')!.pct, 100);
  const pris = cheminParcouru([{ date: '2026-11-01', poidsKg: 90 }, { date: '2026-12-20', poidsKg: 92 }], 80, '2026-12-24')!;
  assert.equal(pris.pct, 0);
  assert.equal(cheminParcouru([], 80, '2026-12-24'), null);
  assert.equal(signe(-1.24), '−1,2');
  assert.equal(signe(0.04), '0');
});

test('pause : objectif au maintien pendant la pause seulement', () => {
  const j = new Date();
  const jour = `${j.getFullYear()}-${String(j.getMonth() + 1).padStart(2, '0')}-${String(j.getDate()).padStart(2, '0')}`;
  const maintien = Math.round(depenseTotale(alex) / 10) * 10;
  assert.equal(objectifKcal({ ...alex, pause: { debut: jour, fin: jour } }), maintien);
  const finie = { ...alex, pause: { debut: decalerJour(jour, -5), fin: decalerJour(jour, -1) } };
  assert.equal(objectifKcal(finie), objectifKcal(alex));
  assert.equal(enPause(finie, decalerJour(jour, -1)), true);
  // Le suivi garde le bon objectif pour chaque jour : bilans passés et pause.
  const bilans = [{ date: decalerJour(jour, -10), kcalAvant: 2400, kcalApres: 2300, perteKg: null }];
  assert.equal(objectifDuJour(finie, bilans, decalerJour(jour, -12)), 2400);
  assert.equal(objectifDuJour(finie, bilans, decalerJour(jour, -3)), maintien);
  assert.equal(objectifDuJour(finie, bilans, jour), objectifKcal(alex));
});

test('semaine : aujourd’hui et les boissons seules ne faussent pas les moyennes', () => {
  const jours = joursNotes([repas('2026-12-21', 2000), repas('2026-12-22', 1000), repas('2026-12-22', 1400, 'diner'), repas('2026-12-23', 150, 'boisson'), repas('2026-12-24', 300)]);
  assert.equal(jours.has('2026-12-23'), false);
  const s = statsSemaine({ jours, pesees: [{ date: '2026-12-22', poidsKg: 88 }], pas: { '2026-12-22': 8000 }, datesSeances: ['2026-12-20', '2026-12-24'] }, '2026-12-21', '2026-12-24', () => 2000);
  assert.deepEqual([s.joursNotes, s.joursBien, s.moyenneKcal, s.moyenneProteines, s.poidsMoyen, s.seances, s.pasMoyens], [2, 1, 2200, 75, 88, 1, 8000]);
  assert.deepEqual(s.parJour, [2000, 2400, null, 300, null, null, null]);
  assert.deepEqual([undefined, 1000, 2000, 2200].map((k) => etatJour(k, 2000)), ['vide', 'peu', 'bien', 'dessus']);
});

test('jour le plus dur : le samedi ressort, rien sans recul', () => {
  const liste = Array.from({ length: 28 }, (_, i) => decalerJour('2026-11-23', i)).map((d, i) => repas(d, i % 7 === 5 ? 2800 : 2000));
  assert.deepEqual(jourDifficile(joursNotes(liste), '2026-12-24'), { nom: 'samedi', ecartKcal: 800 });
  assert.equal(jourDifficile(joursNotes(liste.slice(0, 10)), '2026-12-24'), null);
});

test('mensurations : gardées dans la sauvegarde, valeurs abîmées ignorées', () => {
  const mensurations = { hanches: [{ date: '2026-12-01', cm: 102 }], bras: [{ date: '2026-12-02', cm: 33.5 }] };
  const d: Donnees = { ...DONNEES_VIDES, pesees: [{ date: '2026-12-01', poidsKg: 90 }], mensurations };
  const lu = lireSauvegarde(creerSauvegarde(extraireDonnees(d)));
  assert.ok(lu.ok);
  assert.deepEqual(lu.donnees.mensurations, mensurations);
  assert.equal(lireMensurations({ hanches: [{ date: 'x', cm: 100 }, { date: '2026-12-01', cm: 2 }], tete: [] }), undefined);
  assert.equal(mesureProche(mensurations.hanches, '2026-12-08'), 102);
  assert.equal(mesureProche(mensurations.hanches, '2026-12-20'), null);
});

test('trophées et partage : le poids reste privé par défaut', () => {
  const chemin = cheminParcouru([{ date: '2026-11-01', poidsKg: 90 }, { date: '2026-12-24', poidsKg: 85 }], 80, '2026-12-24');
  const gagnes = tropheesSuivi(chemin, 2, 3).filter((t) => t.gagne).map((t) => t.titre);
  assert.deepEqual(gagnes, ['Premier kilo perdu', '5 kilos perdus', 'La moitié du chemin']);
  const d = { chemin, depuis: '2026-11-01', jour: '2026-12-24', cmPerdus: 3, joursNotes: 40, seances: 1 };
  assert.match(textePartage(d, false), /−5,0 kg en 8 semaines\n🎯 50 %/);
  assert.doesNotMatch(textePartage(d, false), /90|85/);
  assert.match(textePartage(d, true), /90,0 → 85,0 kg/);
  assert.equal(textePartage({ ...d, chemin: null, cmPerdus: 0, joursNotes: 0, seances: 0 }, false), '');
});
