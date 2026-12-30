// Bugs trouvés par l'équipe d'audit du 29/12/2026 : chaque test échouait avant la correction.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { changementsSante } from './envoi-sante.ts';
import { problemePoids } from './profil.ts';
import { objectifDuJour } from './progres.ts';
import { scoreJour } from './defi.ts';
import { kgTexte } from './seance-guidee.ts';
import { chargeSuivante, genererProgramme } from './training.ts';
import { direReps } from './voix-texte.ts';

test('sport : aucun doublon quand on remplace plusieurs exercices, et le dernier choix compte', () => {
  const noms = (remplacements: Record<string, string>) =>
    genererProgramme({ niveau: 'debutant', lieu: 'salle', joursParSemaine: 4, remplacements }).flatMap((s) => s.seances.map((x) => x.exercices.map((e) => e.nom)));
  const doublons = noms({ 'Leg curl': 'Pont fessier', 'Squat barre ou presse': 'Pont fessier' }).filter((l) => new Set(l).size !== l.length);
  assert.deepEqual(doublons, []);
  const bas = noms({ 'Leg curl': 'Pont fessier', 'Soulevé de terre roumain': 'Leg curl' }).find((l) => l.includes('Pont fessier'));
  assert.ok(bas?.includes('Leg curl') && !bas.includes('Soulevé de terre roumain'));
});

test('sport : « trop dur » baisse toujours la charge, même légère', () => {
  for (const kg of [1, 2, 4, 5, 12, 40]) assert.ok(chargeSuivante(kg, [5], 12, 10) < kg, String(kg));
  assert.equal(chargeSuivante(0.5, [5], 12, 10), 0.5);
  assert.equal(kgTexte(11.25), '11,25');
});

test('voix : une descente lente de 3 s n’est pas un temps à tenir', () => {
  assert.equal(direReps('15-25, descente lente (3 s)'), '15 à 25 répétitions, descente lente (3 secondes)');
  assert.equal(direReps('30-45 s'), 'tenir 30 à 45 secondes');
});

const profil = { sexe: 'homme', age: 25, tailleCm: 180, poidsKg: 79.8, poidsCibleKg: 80, activite: 'leger', rythme: 'normal', ajustementKcal: -125 } as const;

test('profil : objectif atteint, on peut encore l’enregistrer ; les garde-fous restent', () => {
  assert.equal(problemePoids(profil, 80), null);
  assert.equal(problemePoids(profil)?.titre, 'Poids visé');
  assert.equal(problemePoids({ tailleCm: 180, poidsKg: 55, poidsCibleKg: 60 }, 60)?.titre, 'Poids déjà bas');
});

test('défi : accepter un bilan ne change pas les scores passés', () => {
  const p = { ...profil, poidsKg: 90 };
  const bilans = [{ date: '2026-12-20', kcalAvant: 2140, kcalApres: 2015, perteKg: 0 }];
  assert.equal(scoreJour(2140, objectifDuJour(p, bilans, '2026-12-19')), 100);
});

test('Health Connect : la pesée de la balance remplace celle de l’appli', () => {
  const d = { pesees: [{ date: '2026-12-28', poidsKg: 80 }] };
  assert.deepEqual(changementsSante(d, { 'poids-2026-12-28': '80' }, '2026-12-01', new Set(['2026-12-28'])), { ajouter: [], retirer: ['poids-2026-12-28'] });
  assert.deepEqual(changementsSante(d, { 'poids-2026-12-28': '80' }, '2026-12-01', new Set()), { ajouter: [], retirer: [] });
});
