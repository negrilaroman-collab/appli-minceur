/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { animationExercice, EXERCICES_ANIMES, membreVers, poseAuTemps, squelette, LARGEUR, SOL } from './animations-exercices.ts';
import { consigneExercice } from './exercices.ts';

test('les exercices animés existent dans les consignes', () => {
  for (const nom of EXERCICES_ANIMES) assert.ok(!consigneExercice(nom).startsWith('Mouvement lent'), nom);
  assert.equal(animationExercice('Leg curl'), null);
});

test('le bonhomme reste dans le cadre et ne passe pas sous le sol', () => {
  for (const nom of EXERCICES_ANIMES) {
    const anim = animationExercice(nom)!;
    for (let ms = 0; ms < anim.dureeTotale; ms += 20) {
      for (const [joint, p] of Object.entries(squelette(poseAuTemps(anim, ms).pose))) {
        assert.ok(p.y <= SOL + 1.5, `${nom} ${joint} sous le sol à ${ms} ms`);
        assert.ok(p.x >= 0 && p.x <= LARGEUR && p.y >= 0, `${nom} ${joint} hors cadre à ${ms} ms`);
      }
    }
  }
});

test('la cinématique inverse atteint la cible', () => {
  const [a1, a2] = membreVers({ x: 0, y: 0 }, { x: 10, y: 50 }, 34, 34, 1);
  const r = (d: number) => (d * Math.PI) / 180;
  const x = Math.sin(r(a1)) * 34 + Math.sin(r(a2)) * 34;
  const y = Math.cos(r(a1)) * 34 + Math.cos(r(a2)) * 34;
  assert.ok(Math.abs(x - 10) < 0.01 && Math.abs(y - 50) < 0.01);
  assert.ok(a1 > a2, 'le genou part vers l’avant');
});
