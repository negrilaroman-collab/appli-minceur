import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  angleParDefaut,
  dureeTexte,
  joursAvantProchaine,
  lireAlbum,
  lireDate,
  paireParDefaut,
  poidsALaDate,
  poidsPhoto,
  resumeComparaison,
  type PhotoProgression,
} from './photos-progression.ts';

const photo = (id: string, date: string, angle: PhotoProgression['angle'] = 'face', poidsKg: number | null = null): PhotoProgression => ({
  id,
  date,
  angle,
  uri: `file:///${id}.jpg`,
  poidsKg,
});

const pesees = [
  { date: '2026-10-01', poidsKg: 92 },
  { date: '2026-10-20', poidsKg: 90.4 },
  { date: '2026-12-01', poidsKg: 87.8 },
];

test('poids le jour de la photo = dernière pesée avant, sinon la suivante proche', () => {
  assert.equal(poidsALaDate(pesees, '2026-10-25'), 90.4);
  assert.equal(poidsALaDate(pesees, '2026-10-20'), 90.4);
  assert.equal(poidsALaDate(pesees, '2026-09-28'), 92); // pesée 3 jours après
  assert.equal(poidsALaDate(pesees, '2026-09-01'), null); // trop loin
  assert.equal(poidsPhoto(photo('a', '2026-09-01', 'face', 93), pesees), 93); // poids gardé à l'ajout
});

test('rappel : jours avant la prochaine photo selon la cadence', () => {
  assert.equal(joursAvantProchaine({ cadence: 7, photos: [] }, '2026-12-21'), null);
  assert.equal(joursAvantProchaine({ cadence: 7, photos: [photo('a', '2026-12-18')] }, '2026-12-21'), 4);
  assert.equal(joursAvantProchaine({ cadence: 7, photos: [photo('a', '2026-12-01'), photo('b', '2026-12-14')] }, '2026-12-21'), 0);
  assert.equal(joursAvantProchaine({ cadence: 30, photos: [photo('a', '2026-12-01')] }, '2026-12-21'), 10);
});

test('avant/après par défaut : la plus ancienne et la plus récente du même côté', () => {
  const photos = [photo('c', '2026-12-01'), photo('a', '2026-10-01'), photo('p', '2026-11-01', 'profil'), photo('b', '2026-10-20')];
  const [avant, apres] = paireParDefaut(photos, 'face')!;
  assert.equal(avant.id, 'a');
  assert.equal(apres.id, 'c');
  assert.equal(paireParDefaut(photos, 'profil'), null);
  assert.equal(angleParDefaut(photos), 'face');
  assert.equal(angleParDefaut([photo('d', '2026-10-01', 'dos'), photo('e', '2026-11-01', 'dos')]), 'dos');
});

test('phrase de comparaison', () => {
  assert.equal(resumeComparaison(photo('a', '2026-10-01'), photo('b', '2026-12-01'), pesees), '−4,2 kg en 2 mois. Bravo, continue comme ça !');
  assert.match(resumeComparaison(photo('a', '2026-10-20'), photo('b', '2026-10-27'), pesees), /^Même poids en 7 jours/);
  assert.match(resumeComparaison(photo('a', '2026-08-01'), photo('b', '2026-08-29'), []), /^4 semaines d’écart/);
  assert.equal(dureeTexte(0), 'le même jour');
  assert.equal(dureeTexte(1), '1 jour');
});

test('lecture des dates tapées à la main', () => {
  assert.equal(lireDate('21/12/2026'), '2026-12-21');
  assert.equal(lireDate('1/2/26'), '2026-02-01');
  assert.equal(lireDate('31/02/2026'), null);
  assert.equal(lireDate('demain'), null);
});

test('album abîmé ou vide : on repart proprement', () => {
  assert.deepEqual(lireAlbum(null), { cadence: 7, photos: [] });
  assert.deepEqual(lireAlbum('pas du json'), { cadence: 7, photos: [] });
  const a = lireAlbum(JSON.stringify({ cadence: 30, photos: [photo('a', '2026-10-01'), { id: 'x' }, { ...photo('b', '2026-10-02'), angle: 'haut' }] }));
  assert.equal(a.cadence, 30);
  assert.deepEqual(a.photos.map((p) => p.id), ['a']);
});
