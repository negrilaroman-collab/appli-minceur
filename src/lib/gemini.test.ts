/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { beforeEach } from 'node:test';

import { analyserGemini, appelerGeminiDetaille, corpsRequete, discuterGeminiDetaille, lireReponse, MODELES_GEMINI, MODELES_SECOURS, oublierMemoireGemini, premierTourGemini, testerCleGemini, utf8 } from './gemini.ts';
import { ErreurAnalyse, ErreurQuota, lireQuota, prochainMinuitPacifique, texteQuota } from './ia-texte.ts';

beforeEach(() => oublierMemoireGemini());

const analyseJson = {
  aliments: [{ nom: 'Riz', grammes: 200, grammesMin: 180, grammesMax: 220, cuisson: 'bouilli', kcal100g: 130, proteines100g: 2.7, lipides100g: 0.3, glucides100g: 28, confiance: 0.9 }],
  questions: [],
  remarque: 'Ajoute des légumes.',
};
const reponseOk = { candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: [{ text: JSON.stringify(analyseJson) }] } }] };

const fauxFetch = (statuts: number[], corps: unknown = reponseOk, corpsErreur = '{"error":{"message":"x"}}') => {
  const appels: { url: string; init: RequestInit }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    appels.push({ url, init });
    const status = statuts[appels.length - 1] ?? 200;
    return new Response(status === 200 ? JSON.stringify(corps) : corpsErreur, { status });
  }) as unknown as typeof fetch;
  return { f, appels };
};

test('corps de requête : image, schéma JSON, consigne système', () => {
  const c = corpsRequete([premierTourGemini('AAAA', 'Analyse ce repas.')]);
  assert.equal(c.generationConfig.response_mime_type, 'application/json');
  assert.deepEqual(c.contents[0].parts[0], { inline_data: { mime_type: 'image/jpeg', data: 'AAAA' } });
  assert.ok(c.system_instruction.parts[0].text.includes('diététicien'));
});

test('lecture d’une réponse valide', () => {
  const { analyse } = lireReponse(reponseOk);
  assert.equal(analyse.aliments[0].nom, 'Riz');
});

test('réponse illisible ou bloquée → erreur claire', () => {
  assert.throws(() => lireReponse({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'pas du json' }] } }] }), ErreurAnalyse);
  assert.throws(() => lireReponse({ promptFeedback: { blockReason: 'SAFETY' } }), ErreurAnalyse);
});

test('clé envoyée en en-tête et historique complété', async () => {
  const { f, appels } = fauxFetch([200]);
  const r = await analyserGemini('cle-test', [premierTourGemini('AAAA', 'x')], f);
  assert.equal((appels[0].init.headers as Record<string, string>)['x-goog-api-key'], 'cle-test');
  assert.ok(appels[0].url.includes(MODELES_GEMINI[0]));
  assert.equal(r.historique.length, 2);
  assert.equal(r.historique[1].role, 'model');
});

test('modèle introuvable (404) → essaie le suivant', async () => {
  const { f, appels } = fauxFetch([404, 200]);
  await analyserGemini('k', [premierTourGemini('AAAA', 'x')], f);
  assert.equal(appels.length, 2);
  assert.ok(appels[1].url.includes(MODELES_GEMINI[1]));
});

const sansAttente = async () => {};

test('surcharge passagère (503) → réessaie le même modèle puis réussit', async () => {
  const { f, appels } = fauxFetch([503, 200]);
  const attentes: number[] = [];
  await analyserGemini('k', [premierTourGemini('AAAA', 'x')], f, async (ms) => { attentes.push(ms); });
  assert.equal(appels.length, 2);
  assert.ok(appels[1].url.includes(MODELES_GEMINI[0]));
  assert.deepEqual(attentes, [2000]);
});

test('modèle surchargé (503 répétés) → passe au modèle suivant', async () => {
  const { f, appels } = fauxFetch([503, 503, 200]);
  await analyserGemini('k', [premierTourGemini('AAAA', 'x')], f, sansAttente);
  assert.equal(appels.length, 3);
  assert.ok(appels[2].url.includes(MODELES_GEMINI[1]));
});

test('tous les modèles surchargés → message clair', async () => {
  const { f, appels } = fauxFetch(Array(20).fill(503));
  await assert.rejects(analyserGemini('k', [premierTourGemini('AAAA', 'x')], f, sansAttente), /surchargé/);
  assert.equal(appels.length, (MODELES_GEMINI.length + MODELES_SECOURS.length) * 2);
});

test('quota d’un modèle atteint (429) → essaie le suivant', async () => {
  const { f, appels } = fauxFetch([429, 200]);
  await analyserGemini('k', [premierTourGemini('AAAA', 'x')], f, sansAttente);
  assert.equal(appels.length, 2);
});

test('quota atteint (429) partout → message quota', async () => {
  const { f } = fauxFetch(Array(10).fill(429));
  await assert.rejects(analyserGemini('k', [premierTourGemini('AAAA', 'x')], f), /Trop de demandes/);
});

test('test de clé : valide → ok, invalide → message clair', async () => {
  const ok = { candidates: [{ content: { parts: [{ text: 'OK' }] } }] };
  await testerCleGemini('cle', fauxFetch([200], ok).f);
  const refus = (async () => new Response('{"error":{"message":"API key not valid"}}', { status: 400 })) as unknown as typeof fetch;
  await assert.rejects(testerCleGemini('mauvaise', refus), /Clé Gemini refusée/);
});

// ---------- Limite gratuite, mode secours, réponse en flux ----------

const quotaJour = JSON.stringify({
  error: {
    code: 429,
    status: 'RESOURCE_EXHAUSTED',
    details: [
      { '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier', quotaValue: '250' }] },
      { '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '1s' },
    ],
  },
});
const quotaMinute = JSON.stringify({
  error: {
    code: 429,
    details: [
      { '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{ quotaId: 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier' }] },
      { '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '38.2s' },
    ],
  },
});

test('quota du jour : repart à minuit heure du Pacifique (9 h à Paris l’hiver)', () => {
  const hiver = Date.UTC(2026, 11, 21, 15, 0); // 21 déc. 16 h à Paris
  assert.equal(prochainMinuitPacifique(hiver), Date.UTC(2026, 11, 22, 8, 0));
  const ete = Date.UTC(2026, 6, 10, 12, 0); // juillet : UTC-7
  assert.equal(prochainMinuitPacifique(ete), Date.UTC(2026, 6, 11, 7, 0));
  // Juste avant minuit au Pacifique (07:59 UTC en hiver) : c'est dans une minute.
  assert.equal(prochainMinuitPacifique(Date.UTC(2026, 11, 22, 7, 59)), Date.UTC(2026, 11, 22, 8, 0));
  // Changement d'heure (1er dimanche de novembre 2026 = 1er nov.) : minuit du 2 nov. est en UTC-8.
  assert.equal(prochainMinuitPacifique(Date.UTC(2026, 10, 1, 12, 0)), Date.UTC(2026, 10, 2, 8, 0));
});

test('lecture du 429 : jour ou minute, délai conseillé', () => {
  const t = Date.UTC(2026, 11, 21, 15, 0);
  assert.deepEqual(lireQuota(quotaJour, t), { jusqua: Date.UTC(2026, 11, 22, 8, 0), parJour: true });
  assert.deepEqual(lireQuota(quotaMinute, t), { jusqua: t + 39_000, parJour: false });
  assert.deepEqual(lireQuota('pas du json', t), { jusqua: t + 60_000, parJour: false });
});

test('message de limite : dit quand ça remarche', () => {
  const t = new Date(2026, 11, 21, 16, 0).getTime();
  assert.match(texteQuota(new Date(2026, 11, 22, 9, 0).getTime(), true, t), /demain vers 9 h 00/);
  assert.match(texteQuota(t + 40_000, false, t), /dans 40 s \(vers 16 h 00\)/);
  assert.match(texteQuota(t + 5 * 60_000, false, t), /dans 5 min/);
});

test('quota principal épuisé → mode secours (modèle lite), avec l’heure de retour', async () => {
  const statuts = [...MODELES_GEMINI.map(() => 429), 200];
  const { f, appels } = fauxFetch(statuts, { candidates: [{ content: { parts: [{ text: 'Salut' }] } }] }, quotaJour);
  const r = await discuterGeminiDetaille('k', 's', [{ role: 'user', parts: [{ text: 'x' }] }], f, sansAttente, { maintenant: () => Date.UTC(2026, 11, 21, 15, 0) });
  assert.equal(r.texte, 'Salut');
  assert.equal(r.secours, true);
  assert.ok(appels[appels.length - 1].url.includes(MODELES_SECOURS[0]));
  assert.deepEqual(r.limite, { jusqua: Date.UTC(2026, 11, 22, 8, 0), parJour: true });
});

test('tout est épuisé → ErreurQuota avec l’heure, puis plus aucune requête inutile', async () => {
  const t = Date.UTC(2026, 11, 21, 15, 0);
  const { f, appels } = fauxFetch(Array(20).fill(429), reponseOk, quotaJour);
  const appel = () => appelerGeminiDetaille('k', {}, f, sansAttente, { maintenant: () => t });
  await assert.rejects(appel(), (e: unknown) => e instanceof ErreurQuota && e.parJour && e.jusqua === Date.UTC(2026, 11, 22, 8, 0));
  const n = appels.length;
  await assert.rejects(appel(), ErreurQuota);
  assert.equal(appels.length, n, 'les modèles en pause ne sont pas redemandés');
});

test('le modèle qui a marché est essayé en premier la fois suivante', async () => {
  const { f, appels } = fauxFetch([404, 404, 200, 200]);
  await appelerGeminiDetaille('k', {}, f, sansAttente);
  await appelerGeminiDetaille('k', {}, f, sansAttente);
  assert.equal(appels.length, 4);
  assert.ok(appels[3].url.includes(MODELES_GEMINI[2]));
});

test('mode rapide : réflexion courte, et repli si le modèle refuse ce réglage', async () => {
  const { f, appels } = fauxFetch([400, 200], reponseOk, '{"error":{"message":"thinking_level is not supported for this model"}}');
  await appelerGeminiDetaille('k', { contents: [] }, f, sansAttente, { rapide: true });
  assert.deepEqual(JSON.parse(String(appels[0].init.body)).generationConfig.thinkingConfig, { thinkingLevel: 'low' });
  assert.equal(JSON.parse(String(appels[1].init.body)).generationConfig, undefined);
  assert.equal(appels[1].url, appels[0].url);
});

test('réponse en flux : le texte arrive morceau par morceau, accents compris', async () => {
  const morceaux = ['Bonjour ', 'Léa, ', 'mange des œufs 🍳'];
  const sse = morceaux.map((t, i) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] }, ...(i === 2 ? { finishReason: 'STOP' } : {}) }] })}\r\n\r\n`).join('');
  const octets = new TextEncoder().encode(sse);
  // Découpe volontaire au milieu des caractères accentués.
  const flux = new ReadableStream({
    start(c) {
      for (let i = 0; i < octets.length; i += 7) c.enqueue(octets.slice(i, i + 7));
      c.close();
    },
  });
  const urls: string[] = [];
  const f = (async (url: string) => {
    urls.push(url);
    return new Response(flux, { status: 200 });
  }) as unknown as typeof fetch;
  const vus: string[] = [];
  const r = await discuterGeminiDetaille('k', 's', [{ role: 'user', parts: [{ text: 'x' }] }], f, sansAttente, { flux: (t) => vus.push(t) });
  assert.equal(r.texte, 'Bonjour Léa, mange des œufs 🍳');
  assert.deepEqual(vus, ['Bonjour ', 'Bonjour Léa, ', 'Bonjour Léa, mange des œufs 🍳']);
  assert.ok(urls[0].includes(':streamGenerateContent?alt=sse'));
});

test('décodage UTF-8 maison', () => {
  const t = 'àéœ€ 🍳 ok';
  assert.equal(utf8(new TextEncoder().encode(t)), t);
});
