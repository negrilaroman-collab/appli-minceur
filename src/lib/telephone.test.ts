import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bilanHtml } from './bilan-html.ts';
import { DONNEES_VIDES, type Donnees } from './donnees.ts';
import { changementsSante, contenu } from './envoi-sante.ts';
import { creerSauvegarde, lireSauvegarde } from './sauvegarde.ts';
import { decalerJour } from './suivi.ts';
import { direEtape, direRepos, direReps, direSerie } from './voix-texte.ts';
import { resumeWidget } from './widget-resume.ts';

const JOUR = '2026-12-24';
const repas = (date: string, kcal: number) => ({ id: date + kcal, date, moment: 'diner' as const, nom: 'Test', kcal, proteinesG: 40.4, lipidesG: 10, glucidesG: 50 });
const D: Donnees = {
  ...DONNEES_VIDES,
  profil: { prenom: 'A<b>', sexe: 'homme', age: 30, tailleCm: 180, poidsKg: 89, poidsCibleKg: 80, activite: 'leger', rythme: 'normal', niveauSport: 'debutant', lieuSport: 'maison', joursSport: 3, debutProgramme: '2026-12-01' },
  repas: [repas(JOUR, 600), repas(decalerJour(JOUR, -1), 1800)],
  pesees: [{ date: '2026-12-01', poidsKg: 91 }, { date: JOUR, poidsKg: 89 }],
  eauMl: { [JOUR]: 750 },
};

test('widget : chiffres du jour', () => {
  const r = resumeWidget(D, JOUR)!;
  assert.equal(r.kcal, 600);
  assert.equal(r.resteKcal, r.objectifKcal - 600);
  assert.deepEqual([r.proteinesG, r.eauL, r.objectifEauL], [40, '0,8', '2,8']);
  assert.equal(resumeWidget(D, decalerJour(JOUR, 1))!.kcal, 0);
  assert.equal(resumeWidget(DONNEES_VIDES, JOUR), null);
});

test('voix : phrases naturelles', () => {
  assert.equal(direReps('10-12'), '10 à 12 répétitions');
  assert.equal(direReps('30-45 s'), 'tenir 30 à 45 secondes');
  assert.equal(direReps('10 / jambe'), '10 répétitions par jambe');
  assert.equal(direSerie('Pompes', 2, 3, '12'), 'Pompes. Série 2 sur 3. 12 répétitions.');
  assert.equal(direRepos(90, 'Pompes'), 'Repos, une minute 30. Ensuite : Pompes.');
  assert.equal(direRepos(45, 'Pompes'), 'Repos, 45 secondes. Ensuite : Pompes.');
  assert.equal(direEtape({ type: 'effort', nom: 'Planche', secondes: 30 }), 'Planche. 30 secondes.');
  assert.equal(direEtape({ type: 'pret', nom: 'Prépare-toi', secondes: 5 }, 'Planche'), 'Prépare-toi. Ensuite : Planche.');
});

test('Health Connect : envoie le nouveau, remplace le corrigé, retire l’effacé, sans doublon', () => {
  const ms = new Date(`${JOUR}T18:30:00`).getTime();
  const seance = { id: `${ms}-0.5`, date: JOUR, titre: 'Vélo', type: 'activite' as const, dureeMin: 30, kcal: 200 };
  const depuis = decalerJour(JOUR, -29);
  const d = { pesees: D.pesees, journalSport: [seance] };
  const un = changementsSante(d, {}, depuis, new Set(['2026-12-01']));
  assert.deepEqual(un.ajouter.map((e) => e.cle), [`poids-${JOUR}`, `seance-${seance.id}`]);
  const s = un.ajouter[1];
  assert.ok(s.type === 'seance' && s.fin === new Date(ms).toISOString() && Date.parse(s.fin) - Date.parse(s.debut) === 30 * 60_000);

  const envoyes = Object.fromEntries(un.ajouter.map((e) => [e.cle, contenu(e)]));
  assert.deepEqual(changementsSante(d, envoyes, depuis, new Set(['2026-12-01'])), { ajouter: [], retirer: [] });
  const corrige = changementsSante({ pesees: [{ date: JOUR, poidsKg: 88.5 }], journalSport: [] }, envoyes, depuis, new Set());
  assert.deepEqual([corrige.ajouter.map((e) => e.cle), corrige.retirer], [[`poids-${JOUR}`], [`seance-${seance.id}`]]);
  // Une ligne devenue trop vieille n'est pas effacée de Health Connect.
  assert.deepEqual(changementsSante(d, envoyes, decalerJour(JOUR, 1), new Set()).retirer, []);
});

test('bilan PDF', () => {
  const html = bilanHtml(D, JOUR)!;
  assert.match(html, /Du 25\/11\/2026 au 24\/12\/2026/);
  assert.match(html, /−2,0 kg/);
  assert.match(html, /1800 kcal \/ jour/); // aujourd'hui, pas fini, ne compte pas
  assert.match(html, /A&lt;b&gt;/);
  assert.ok(!/NaN|undefined|Infinity/.test(html));
  assert.match(bilanHtml({ ...D, pesees: [], repas: [] }, JOUR)!, /Pas assez de pesées/);
  assert.equal(bilanHtml(DONNEES_VIDES, JOUR), null);
});

test('le choix de la voix est dans la sauvegarde', () => {
  const lu = lireSauvegarde(creerSauvegarde({ ...D, voixSport: true }));
  assert.ok(lu.ok && lu.donnees.voixSport);
});
