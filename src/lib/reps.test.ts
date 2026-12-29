/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { sportPourCoach } from './coach-sport.ts';
import { DONNEES_VIDES, extraireDonnees, type Donnees } from './donnees.ts';
import { ajouterReps, fourchette, lireReps, objectifReps, recordsReps, repsValides, texteObjectif, type PointReps } from './reps.ts';
import { creerSauvegarde, lireSauvegarde } from './sauvegarde.ts';
import { genererProgramme } from './training.ts';

const p = (n: number, ressenti: PointReps['ressenti'] = 'bien', date = '2026-12-28'): PointReps => ({ date, n, ressenti });
const POMPES = 'Pompes (genoux si besoin)';

test('fourchette : toutes les formes écrites par le programme', () => {
  assert.deepEqual(['10-15', '15-25, descente lente (3 s)', '20-30 s', '12'].map(fourchette), [[10, 15], [15, 25], [20, 30], [12, 12]]);
  for (const s of genererProgramme({ niveau: 'debutant', lieu: 'maison', joursParSemaine: 4 }).flatMap((x) => x.seances))
    for (const e of s.exercices) assert.ok(fourchette(e.reps)[0] < fourchette(e.reps)[1], e.reps);
});

test('objectif : un peu plus selon le ressenti, dans ce que prévoit la semaine', () => {
  const vise = (n: number, r: PointReps['ressenti'], reps = '10-15') => objectifReps(POMPES, [p(n, r)], reps)?.vise;
  assert.equal(objectifReps(POMPES, undefined, '10-15'), null);
  assert.deepEqual([vise(11, 'facile'), vise(11, 'bien'), vise(11, 'dur')], [13, 12, 11]);
  assert.equal(vise(6, 'dur'), 10); // jamais sous le bas de la fourchette
  assert.equal(vise(14, 'facile'), 15);
  assert.equal(vise(24, 'facile', '10-12'), 12); // semaine d'allègement : on ne force pas
  assert.deepEqual(objectifReps('Gainage planche', [p(20, 'bien')], '20-30 s'), { derniere: 20, vise: 25, auMax: false });
  // C'est la dernière séance qui compte, pas le record.
  assert.equal(objectifReps(POMPES, [p(14, 'bien', '2026-12-01'), p(10, 'bien')], '10-15')?.vise, 11);
});

test('texte de l’objectif', () => {
  assert.equal(texteObjectif(POMPES, objectifReps(POMPES, [p(12)], '10-15')!), 'Dernière fois : 12 reps · vise 13 reps');
  assert.match(texteObjectif(POMPES, objectifReps(POMPES, [p(18)], '10-15')!), /18 reps\. 15 reps suffisent cette semaine : descends lentement/);
  assert.match(texteObjectif('Gainage planche', objectifReps('Gainage planche', [p(45)], '20-30 s')!), /30 s suffisent cette semaine : soigne/);
});

test('historique : une série par jour, la meilleure, et records', () => {
  let l = ajouterReps([], p(10, 'bien', '2026-12-20'));
  l = ajouterReps(ajouterReps(l, p(13)), p(9, 'dur'));
  assert.deepEqual(l.map((x) => x.n), [10, 13]);
  assert.deepEqual(recordsReps({ [POMPES]: l, vide: [] }).map((r) => [r.nom, r.record.n, r.progres]), [[POMPES, 13, 3]]);
  assert.deepEqual([repsValides(POMPES, 0), repsValides(POMPES, 1), repsValides('Gainage planche', 4), repsValides('Gainage planche', 90)], [false, true, false, true]);
});

test('sauvegarde : les répétitions reviennent, ce qui est abîmé est ignoré', () => {
  const historiqueReps = { [POMPES]: [p(12)] };
  const d: Donnees = { ...DONNEES_VIDES, pesees: [{ date: '2026-12-28', poidsKg: 90 }], historiqueReps };
  const lu = lireSauvegarde(creerSauvegarde(extraireDonnees(d)));
  assert.deepEqual(lu.ok && lu.donnees.historiqueReps, historiqueReps);
  assert.deepEqual(lireReps({ [POMPES]: [p(12), null, { n: 5 }, p(12, 'autre' as 'bien'), p(-1)], Inconnu: [p(3)], 'Pont fessier': 'x' }), historiqueReps);
  assert.deepEqual(lireReps(null), {});
});

test('le coach connaît les meilleures séries', () => {
  const [semaine] = genererProgramme({ niveau: 'debutant', lieu: 'maison', joursParSemaine: 3 });
  const base = { niveau: 'debutant', lieu: 'maison', semaine, estFaite: () => false, jour: '2026-12-29' } as const;
  assert.ok(!sportPourCoach(base).lignes.some((l) => l.startsWith('Meilleures')));
  const lignes = sportPourCoach({ ...base, reps: { [POMPES]: [p(10, 'bien', '2026-12-20'), p(12)], 'Gainage planche': [p(30)] } }).lignes;
  assert.ok(lignes.includes(`Meilleures séries sans matériel : ${POMPES} 12 reps (+2 depuis le début) ; Gainage planche 30 s.`), lignes.join('\n'));
});
