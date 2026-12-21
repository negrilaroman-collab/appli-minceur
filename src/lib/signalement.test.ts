/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { messageSignalement } from './signalement.ts';

const date = new Date(2026, 11, 14, 9, 5);

test('signalement : infos du téléphone et de la version', () => {
  const m = messageSignalement(
    { version: '1.0.42', versionCode: 42, marque: 'samsung', modele: 'Galaxy A54', systeme: 'Android', versionSysteme: '14' },
    date,
  );
  assert.match(m, /Version de l'appli : 1\.0\.42 \(build 42\)/);
  assert.match(m, /Téléphone : samsung Galaxy A54/);
  assert.match(m, /Système : Android 14/);
  assert.match(m, /Date : 14\/12\/2026 09h05/);
  assert.match(m, /Sur quel écran \?/);
});

test('signalement : infos manquantes remplacées par « ? »', () => {
  const m = messageSignalement({}, date);
  assert.match(m, /Version de l'appli : \?/);
  assert.match(m, /Téléphone : \?/);
  assert.match(m, /Système : \? \?/);
});
