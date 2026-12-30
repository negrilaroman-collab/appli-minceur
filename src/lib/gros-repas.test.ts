/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DONNEES_VIDES, type Donnees, type ProfilComplet, type Repas } from './donnees.ts';
import { ajouterGrosRepas, annulerGrosRepas, grosRepasEnCours, kcalCompensees, phraseGrosRepas, preparerGrosRepas, viserAvecGrosRepas } from './gros-repas.ts';
import { objectifKcal, plancherKcal, sansGrosRepas, type GrosRepas, type Profil } from './nutrition.ts';
import { objectifDuJour } from './progres.ts';
import { creerSauvegarde, lireSauvegarde } from './sauvegarde.ts';
import { decalerJour } from './suivi.ts';
import { resumeWidget } from './widget-resume.ts';

const alex: Profil = { sexe: 'homme', age: 30, tailleCm: 180, poidsKg: 90, poidsCibleKg: 80, activite: 'leger', rythme: 'normal' };
const jour = '2026-12-30';
const j = (n: number) => decalerJour(jour, n);
const base = objectifKcal(alex, jour);
const avec = (p: Profil, date: string, extraKcal: number, moment: GrosRepas['moment'] = 'diner'): Profil => ({ ...p, grosRepas: ajouterGrosRepas(p.grosRepas ?? [], preparerGrosRepas(p, { date, moment, extraKcal }, jour), jour) });
const somme = (p: Profil, n = 10) => Array.from({ length: n }, (_, i) => objectifKcal(p, j(i))).reduce((a, b) => a + b, 0);

test('gros repas : plus de kcal le jour J, un peu moins autour, même total', () => {
  for (const [n, extra] of [[0, 600], [1, 600], [3, 900], [6, 300]]) {
    const p = avec(alex, j(n), extra);
    assert.equal(objectifKcal(p, j(n)), base + extra);
    assert.equal(somme(p), somme(alex));
    // Aujourd'hui n'est jamais allégé : la journée est déjà commencée.
    if (n) assert.equal(objectifKcal(p, jour), base);
    assert.equal(objectifKcal(p, j(8)), base);
    assert.equal(objectifKcal(p, j(-1)), base);
  }
});

test('gros repas : allègement plafonné, jamais sous le plancher', () => {
  const petite: Profil = { sexe: 'femme', age: 45, tailleCm: 158, poidsKg: 62, poidsCibleKg: 55, activite: 'sedentaire', rythme: 'rapide' };
  for (const profil of [petite, alex, { ...petite, activite: 'leger' as const }, { ...alex, poidsKg: 60, poidsCibleKg: 58, rythme: 'rapide' as const }]) {
    let p = profil;
    for (const [n, extra] of [[1, 900], [3, 900], [5, 900]]) p = avec(p, j(n), extra);
    for (let i = 0; i < 14; i++) {
      const normal = objectifKcal(profil, j(i));
      const kcal = objectifKcal(p, j(i));
      assert.ok(kcal >= Math.min(normal, plancherKcal(profil)), `${kcal} sous le plancher`);
      assert.ok(normal - kcal <= Math.min(150, normal * 0.1), `${normal - kcal} kcal en moins`);
    }
  }
  const g = preparerGrosRepas(petite, { date: j(2), moment: 'diner', extraKcal: 600 }, jour);
  assert.deepEqual([g.joursLegers, kcalCompensees(g)], [[], 0]);
});

test('gros repas : pause et deuxième gros repas', () => {
  const enPause = { ...alex, pause: { debut: j(1), fin: j(3) } };
  const g = preparerGrosRepas(enPause, { date: j(5), moment: 'diner', extraKcal: 300 }, jour);
  assert.deepEqual(g.joursLegers, [j(4), j(6), j(7)]);
  // Un jour n'est allégé qu'une fois, et un jour de fête n'est pas allégé.
  const deux = avec(avec(alex, j(2), 300), j(4), 600);
  assert.equal(objectifKcal(deux, j(4)), base + 600);
  assert.equal(objectifKcal(deux, j(1)), base - 50);
  // Le même jour remplace.
  assert.equal(objectifKcal(avec(avec(alex, j(2), 900), j(2), 300), j(2)), base + 300);
});

test('gros repas : annuler garde l’objectif des jours passés', () => {
  const liste = avec(alex, j(3), 600).grosRepas!;
  const dansDeuxJours = annulerGrosRepas(liste, j(3), j(2));
  const p = { ...alex, grosRepas: dansDeuxJours };
  assert.deepEqual([1, 2, 3, 4].map((n) => objectifKcal(p, j(n))), [base - 100, base, base, base]);
  assert.deepEqual(grosRepasEnCours(p, j(2)), []);
  assert.deepEqual(annulerGrosRepas(liste, j(3), jour), []);
  // Après la fête : le jour J reste, l'allègement s'arrête.
  const apres = { ...alex, grosRepas: annulerGrosRepas(liste, j(3), j(5)) };
  assert.deepEqual([3, 4, 5].map((n) => objectifKcal(apres, j(n))), [base + 600, base - 100, base]);
});

test('gros repas : suivi des jours passés, bilan et widget', () => {
  const p = avec(alex, j(1), 600) as ProfilComplet;
  const bilans = [{ date: j(5), kcalAvant: 2400, kcalApres: 2300, perteKg: null }];
  assert.equal(objectifDuJour(p, bilans, j(1)), 3000);
  assert.equal(objectifDuJour(p, bilans, j(2)), 2300);
  assert.equal(objectifDuJour(p, [], j(1)), base + 600);
  assert.equal(objectifKcal(sansGrosRepas(p), j(1)), base);
  assert.equal(resumeWidget({ profil: p, repas: [], eauMl: {} }, j(1))?.objectifKcal, base + 600);
});

test('gros repas : phrases', () => {
  const p = avec(alex, j(3), 600);
  assert.equal(phraseGrosRepas(alex, jour), null);
  assert.equal(phraseGrosRepas(p, jour), 'Gros repas samedi soir : 600 kcal en plus ce jour-là.');
  assert.equal(phraseGrosRepas(p, j(2)), 'Gros repas demain soir : 100 kcal de moins aujourd’hui.');
  assert.equal(phraseGrosRepas(p, j(3)), 'Gros repas ce soir : 600 kcal en plus aujourd’hui, c’est prévu.');
  assert.equal(phraseGrosRepas(p, j(4)), 'Gros repas hier soir : 100 kcal de moins aujourd’hui.');
  assert.equal(phraseGrosRepas(p, j(8)), null);
});

test('gros repas : les kcal en plus vont au bon repas', () => {
  const p = avec(alex, jour, 600);
  const total = base + 600;
  const habituels: ('dejeuner' | 'diner')[] = ['dejeuner', 'diner'];
  const vise = (duJour: Pick<Repas, 'moment'>[], moment: Repas['moment'], reste: number) => viserAvecGrosRepas(p, jour, duJour, moment, reste, total, habituels) as number;
  const normal = (moment: Repas['moment']) => viserAvecGrosRepas(alex, jour, [], moment, base, base, habituels) as number;
  assert.equal(vise([], 'dejeuner', total), normal('dejeuner'));
  assert.equal(vise([], 'diner', total), normal('diner') + 600);
  // Trop mangé le midi : on dit ce qui reste vraiment.
  assert.equal(vise([{ moment: 'dejeuner' }], 'diner', 500), 500);
  // Pas de dîner d'habitude : le déjeuner ne prend pas toute la journée.
  const seulMidi = viserAvecGrosRepas(p, jour, [], 'dejeuner', total, total, ['dejeuner']) as number;
  assert.ok(seulMidi < base * 0.6);
});

test('gros repas : dans la sauvegarde, et ce qui est abîmé est ignoré', () => {
  const p = avec(alex, j(1), 600) as ProfilComplet;
  const relu = (profil: unknown) => {
    const l = lireSauvegarde(creerSauvegarde({ ...DONNEES_VIDES, profil } as Donnees));
    assert.ok(l.ok);
    return l.donnees.profil?.grosRepas;
  };
  assert.deepEqual(relu(p), p.grosRepas);
  assert.deepEqual(relu({ ...p, grosRepas: [...p.grosRepas!, { date: 'x' }, null, { ...p.grosRepas![0], parJourKcal: 5000 }] }), p.grosRepas);
  assert.equal(relu({ ...p, grosRepas: 'abc' }), undefined);
});
