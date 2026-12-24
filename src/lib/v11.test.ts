/// <reference types="node" />
// Nouveautés de la v1.1 : rappels, repas rapides, sport pour le coach, profil, numéro de version.
import { createRequire } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { reponseHorsLigne } from './coach-hors-ligne.ts';
import { sportPourCoach } from './coach-sport.ts';
import { DONNEES_VIDES, extraireDonnees, type Donnees, type Repas } from './donnees.ts';
import { systemeCoach, type ContexteCoach } from './ia-texte.ts';
import { problemePoids } from './profil.ts';
import { decalerHeure, joursSportConseilles, libelleHeure, lireRappels, prochainsRappels, rappelsParDefaut } from './rappels.ts';
import { basculerFavori, copierRepas, repasRecents } from './repas-rapides.ts';
import { creerSauvegarde, lireSauvegarde } from './sauvegarde.ts';
import { avecRepos, genererProgramme } from './training.ts';
import { CATALOGUE } from './catalogue.ts';
import { ESSAIS, nbValides, texteAvis } from './essais.ts';
import { aEviter, EXERCICES_SENSIBLES, GENES } from './genes.ts';
import { VERSION, VERSIONS } from './versions.ts';

const repas = (id: string, date: string, nom: string, moment: Repas['moment'] = 'dejeuner'): Repas => ({ id, date, moment, nom, kcal: 500, proteinesG: 30, lipidesG: 10, glucidesG: 50 });

test('rappels : seulement les actifs, dans le futur, les bons jours', () => {
  const r = rappelsParDefaut(3);
  // Mercredi 23 décembre 2026, 14 h.
  const maintenant = new Date(2026, 11, 23, 14, 0);
  assert.deepEqual(prochainsRappels(undefined, { faits: [] }, maintenant), []);
  assert.deepEqual(prochainsRappels(r, { faits: [] }, maintenant), []);
  r.dejeuner.actif = true;
  r.sport.actif = true;
  const liste = prochainsRappels(r, { faits: [], seance: 'Corps entier' }, maintenant, 7);
  // Le déjeuner de 13 h 30 est passé : 6 jours restants. Sport : mercredi, vendredi, lundi.
  assert.equal(liste.filter((x) => x.cle === 'dejeuner').length, 6);
  assert.deepEqual(liste.filter((x) => x.cle === 'sport').map((x) => [x.date.getDate(), x.date.getHours()]), [[23, 18], [25, 18], [28, 18]]);
  assert.match(liste[0].texte, /Corps entier/);
  assert.ok(liste.every((x, i) => i === 0 || x.date >= liste[i - 1].date));
  // Séance déjà faite aujourd'hui : pas de rappel ce soir, mais les suivants restent.
  assert.deepEqual(prochainsRappels(r, { faits: ['sport'] }, maintenant, 7).filter((x) => x.cle === 'sport').map((x) => x.date.getDate()), [25, 28]);
});

test('rappels : heure gardée au changement d’heure, réglages de l’heure', () => {
  const r = rappelsParDefaut();
  r.diner.actif = true;
  const liste = prochainsRappels(r, { faits: [] }, new Date(2026, 2, 27, 12, 0), 5);
  assert.ok(liste.every((x) => x.date.getHours() === 20 && x.date.getMinutes() === 30));
  assert.equal(decalerHeure('23:50', 15), '00:05');
  assert.equal(decalerHeure('00:00', -15), '23:45');
  assert.equal(libelleHeure('08:00'), '8 h');
  assert.equal(libelleHeure('13:05'), '13 h 05');
  for (const n of [2, 3, 4, 5, 6]) assert.equal(joursSportConseilles(n).length, n);
});

test('favoris et repas récents : pas de doublon, copie de la veille', () => {
  const liste = [repas('1', '2026-12-22', 'Skyr', 'collation'), repas('2', '2026-12-23', 'Poulet riz'), repas('3', '2026-12-23', 'poulet riz ', 'diner'), repas('4', '2026-12-23', 'Pomme', 'collation')];
  const favoris = basculerFavori([], liste[0]);
  assert.deepEqual(favoris, [{ nom: 'Skyr', kcal: 500, proteinesG: 30, lipidesG: 10, glucidesG: 50 }]);
  assert.deepEqual(repasRecents(liste, favoris).map((r) => r.id), ['4', '3']);
  assert.deepEqual(basculerFavori(favoris, { ...favoris[0], nom: 'SKYR' }), []);
  const copie = copierRepas(liste, '2026-12-23', '2026-12-24');
  assert.equal(copie.length, 3);
  assert.ok(copie.every((r) => r.date === '2026-12-24' && !('id' in r)));
  assert.deepEqual(copierRepas(liste, '2026-12-23', '2026-12-24', 'diner').map((r) => r.nom), ['poulet riz ']);
});

test('sauvegarde : favoris et rappels gardés, réglages abîmés ignorés', () => {
  const rappels = rappelsParDefaut();
  rappels.sport = { actif: true, heure: '07:15', jours: [2, 6] };
  const d: Donnees = { ...DONNEES_VIDES, repas: [repas('1', '2026-12-23', 'Skyr')], favoris: basculerFavori([], repas('1', '2026-12-23', 'Skyr')), rappels };
  const lu = lireSauvegarde(creerSauvegarde(extraireDonnees(d)));
  assert.ok(lu.ok);
  assert.deepEqual(lu.donnees.favoris, d.favoris);
  assert.deepEqual(lu.donnees.rappels, rappels);
  assert.equal(lireRappels({ sport: { actif: true, heure: '25:00', jours: [1] } }), undefined);
  assert.equal(lireRappels('x'), undefined);
});

test('coach : programme, dernières séances et records dans les consignes et la réponse sans IA', () => {
  const semaine = genererProgramme({ niveau: 'debutant', lieu: 'halteres', joursParSemaine: 3 })[0];
  const sport = sportPourCoach({
    niveau: 'debutant',
    lieu: 'halteres',
    semaine,
    estFaite: (i) => i === 0,
    journal: [
      { id: 'a', date: '2026-12-20', titre: 'Vélo', type: 'activite', dureeMin: 30, kcal: 270 },
      { id: 'b', date: '2026-12-23', titre: 'Corps entier', type: 'muscu', dureeMin: 35, kcal: 180 },
    ],
    historique: { 'Goblet squat': [{ date: '2026-12-01', kg: 10 }, { date: '2026-12-23', kg: 12.5 }] },
    jour: '2026-12-24',
  });
  assert.equal(sport.faites, 1);
  const texte = sport.lignes.join('\n');
  assert.match(texte, /semaine 1 sur 12/);
  assert.match(texte, /Corps entier hier \(35 min/);
  assert.match(texte, /Vélo il y a 4 jours/);
  assert.match(texte, /Goblet squat 12,5 kg \(\+2,5 kg depuis le début\)/);
  const c: ContexteCoach = { objectifKcal: 2000, proteinesG: 120, kcalMangees: 1400, proteinesMangees: 70, repasDuJour: [], poidsKg: 90, poidsCibleKg: 80, sport };
  assert.ok(systemeCoach(c).includes(`- ${sport.lignes[0]}`));
  assert.doesNotMatch(systemeCoach({ ...c, sport: undefined }), /Son sport/);
  assert.ok(reponseHorsLigne('Quelle est ma prochaine séance de sport ?', c, 19).includes(sport.prochaine!.titre));
});

test('profil : poids dangereux refusés', () => {
  assert.equal(problemePoids({ tailleCm: 180, poidsKg: 90, poidsCibleKg: 80 }), null);
  assert.equal(problemePoids({ tailleCm: 180, poidsKg: 55, poidsCibleKg: 55 })?.titre, 'Poids déjà bas');
  assert.match(problemePoids({ tailleCm: 180, poidsKg: 90, poidsCibleKg: 55 })!.message, /au moins 60 kg/);
  assert.equal(problemePoids({ tailleCm: 180, poidsKg: 80, poidsCibleKg: 85 })?.titre, 'Poids visé');
});

test('version : même numéro dans l’appli et dans app.config.js', () => {
  const config = createRequire(import.meta.url)('../../app.config.js')({ config: { android: {} } });
  assert.ok(config.version.startsWith(`${VERSION}.`));
  assert.ok(VERSIONS.every((v) => v.nouveautes.length > 0));
});

test('gênes : exercices sensibles remplacés, jamais de séance vide ni de doublon', () => {
  const toutes = GENES.map((g) => g.valeur);
  for (const liste of Object.values(EXERCICES_SENSIBLES)) assert.ok(liste.every((n) => n in CATALOGUE), 'nom inconnu du catalogue');
  const vides: string[] = [];
  for (const lieu of ['maison', 'halteres', 'salle'] as const) {
    for (let masque = 1; masque < 2 ** toutes.length; masque++) {
      const genes = toutes.filter((_, i) => masque & (1 << i));
      for (const s of genererProgramme({ niveau: 'intermediaire', lieu, joursParSemaine: 4, genes })) {
        for (const seance of s.seances.filter((x) => !x.planCardio)) {
          const noms = seance.exercices.map((e) => e.nom);
          assert.ok(noms.every((n) => !aEviter(n, genes)));
          assert.equal(new Set(noms).size, noms.length);
          if (!noms.length) vides.push(`${lieu} ${genes}`);
        }
      }
    }
  }
  assert.deepEqual(vides, []);
  // Un choix fait à la main garde sa clé d'origine.
  const choix = genererProgramme({ niveau: 'debutant', lieu: 'maison', joursParSemaine: 3, genes: ['genoux'] })[0].seances[0].exercices[0];
  assert.deepEqual([choix.original, choix.adapte], ['Squat au poids du corps', true]);
});

test('repos réglable', () => {
  const s = genererProgramme({ niveau: 'debutant', lieu: 'maison', joursParSemaine: 3 })[0].seances[0];
  assert.deepEqual((['court', 'normal', 'long'] as const).map((r) => avecRepos(s, r).exercices[0].reposS), [40, 60, 90]);
});

test('avis de l’appli d’essai', () => {
  assert.equal(new Set(ESSAIS.map((e) => e.id)).size, ESSAIS.length);
  const essai = (id: string, titre: string) => ({ id, titre, comment: '' });
  const themes = [
    { cle: 'a', nom: 'A', essais: [essai('un', 'Un'), essai('deux', 'Deux'), essai('trois', 'Trois')] },
    { cle: 'b', nom: 'B', sorti: true, essais: [essai('widget', 'Widget')] },
  ];
  const avis = { un: 'oui', deux: 'non', widget: 'oui', ancien: 'oui' } as const;
  // Déjà sorti (widget) ou retiré de la liste (ancien) : ne compte pas pour la prochaine version.
  assert.equal(nbValides(avis, themes), 1);
  const t = texteAvis(avis, '1.2', themes.flatMap((x) => x.essais));
  assert.match(t, /Validé \(2\) :\n- Un\n- Widget/);
  assert.match(t, /À revoir \(1\) :\n- Deux/);
  assert.match(t, /Pas encore essayé : 1/);
});
