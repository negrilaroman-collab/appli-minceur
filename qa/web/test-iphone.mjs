// Parcours de la version iPhone dans un Chromium réglé comme un iPhone (ce n'est PAS le vrai Safari).
// 1. node scripts/construire-web.mjs    2. node qa/web/test-iphone.mjs [dossier des captures]
// Gemini et Open Food Facts sont simulés ; la caméra filme un faux code-barres.
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const racine = path.resolve(import.meta.dirname, '../..');
// SITE=docs/app pour tester un autre dossier que celui de la construction locale.
const site = path.resolve(racine, process.env.SITE ?? 'dist/app');
const captures = path.resolve(process.argv[2] ?? path.join(racine, 'qa-sortie/iphone'));
mkdirSync(captures, { recursive: true });

// Petit serveur qui se comporte comme GitHub Pages (/repas → repas.html, sinon 404).
let swSuffixe = '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm' };
const serveur = http.createServer((q, r) => {
  const chemin = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (!chemin.startsWith('/appli-minceur/app/')) return r.writeHead(404).end();
  let f = path.join(site, chemin.slice('/appli-minceur/app/'.length) || 'index.html');
  if (!existsSync(f) && existsSync(`${f}.html`)) f += '.html';
  if (!existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' });
  let corps = readFileSync(f);
  if (f.endsWith('sw.js')) corps = corps.toString().replace(/VERSION = '(\w+)'/, `VERSION = '$1${swSuffixe}'`);
  r.end(corps);
});
await new Promise((ok) => serveur.listen(0, ok));
const URL_APPLI = `http://localhost:${serveur.address().port}/appli-minceur/app/`;

/** Vidéo (y4m) d'un code-barres EAN-13, pour la fausse caméra. */
function videoCodeBarres(code) {
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const R = L.map((s) => [...s].map((b) => (b === '1' ? '0' : '1')).join(''));
  const G = R.map((s) => [...s].reverse().join(''));
  const P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'][code[0]];
  const bits = `101${[...code.slice(1, 7)].map((c, i) => (P[i] === 'L' ? L : G)[c]).join('')}01010${[...code.slice(7)].map((c) => R[c]).join('')}101`;
  const [l, h, m] = [640, 480, 4];
  const y = Buffer.alloc(l * h, 235);
  const x0 = Math.floor((l - bits.length * m) / 2);
  for (let j = 120; j < 360; j++) for (let i = 0; i < bits.length * m; i++) if (bits[Math.floor(i / m)] === '1') y[j * l + x0 + i] = 16;
  const image = Buffer.concat([Buffer.from('FRAME\n'), y, Buffer.alloc((l * h) / 2, 128)]);
  const f = path.join(os.tmpdir(), 'code-barres.y4m');
  writeFileSync(f, Buffer.concat([Buffer.from(`YUV4MPEG2 W${l} H${h} F10:1 Ip A1:1 C420jpeg\n`), ...Array(10).fill(image)]));
  return f;
}

const navigateur = await chromium.launch({
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${videoCodeBarres('3017620422003')}`],
});

// Réponse du coach telle que Gemini l'écrit : texte, puis lignes transformées en boutons par l'appli.
const reponseCoach = `Pour ce soir, il te reste de quoi te faire plaisir :
- Une **omelette aux légumes**, environ 400 kcal et 28 g de protéines
- Un skyr avec des fruits rouges, environ 180 kcal

Tu as des œufs chez toi ?

[[REPAS|Omelette aux légumes|diner|400|28|12|26]]
[[REPAS|Skyr aux fruits rouges||180|18|22|1]]
[[SUITE|Oui, donne-moi la recette]]
[[SUITE|Une idée sans œufs ?]]`;

// Menus de la semaine tels que Gemini les renvoie (JSON).
const repasMenu = (moment, nom, kcal, ingredients) => ({ moment, nom, kcal, proteinesG: 32, lipidesG: 12, glucidesG: 45, tempsMin: 20, ingredients, etapes: ['Coupe les légumes en petits dés.', 'Fais cuire 10 à 12 min à feu doux.', 'Sers bien chaud.'] });
function menusSemaine(demande, consigne) {
  // Comme l'IA : seulement les repas demandés, avec un dernier jour trop léger que l'appli doit rattraper.
  const voulus = [['petit-dej', 'petit-déj'], ['dejeuner', 'déjeuner'], ['collation', 'collation'], ['diner', 'dîner']].filter(([, nom]) => consigne.includes(`${nom} (environ`)).map(([m]) => m);
  const plus = voulus.length === 2 ? 1.5 : 1;
  const dates = [...demande.matchAll(/\d{4}-\d{2}-\d{2}/g)].map((m) => m[0]);
  const plats = ['Chili sin carne', 'Curry de pois chiches', 'Omelette aux légumes', 'Saumon et brocolis', 'Pâtes au thon', 'Wok de poulet', 'Soupe et tartines'];
  return {
    jours: dates.map((date, i) => ({ date, repas: [
      repasMenu('petit-dej', 'Skyr, avoine et banane', 380, ['300 g de skyr', '80 g d’avoine']),
      repasMenu('dejeuner', `Poulet, riz et légumes n°${i + 1}`, 650, ['240 g de poulet', '160 g de riz']),
      repasMenu('collation', 'Pomme et amandes', 180, ['2 pommes', '40 g d’amandes']),
      repasMenu('diner', plats[i], 620, ['240 g de haricots rouges', '2 tomates']),
    ].filter((x) => voulus.includes(x.moment)).map((x) => ({ ...x, kcal: Math.round(x.kcal * plus * (i === 6 ? 0.8 : 1)) })) })),
    courses: [{ rayon: 'Fruits et légumes', articles: ['14 pommes', '8 tomates', '4 courgettes'] }, { rayon: 'Frais', articles: ['Skyr 2 kg', 'Poulet 1,2 kg'] }, { rayon: 'Épicerie', articles: ['Riz 1 kg', 'Avoine 500 g'] }],
    conseil: 'Fais cuire le riz pour 3 jours dès dimanche.',
  };
}

async function iphone({ installee = true, donnees = true, sw = 'block' } = {}) {
  const ctx = await navigateur.newContext({ ...devices['iPhone 15'], locale: 'fr-FR', timezoneId: 'Europe/Paris', permissions: ['camera', 'clipboard-read', 'clipboard-write'], serviceWorkers: sw });
  await ctx.addInitScript(({ installee, donnees }) => {
    Object.defineProperty(navigator, 'standalone', { value: installee });
    window.__partages = [];
    navigator.canShare = () => true;
    navigator.share = async (d) => {
      window.__partages.push({ texte: d.text, fichier: d.files?.[0]?.name, contenu: await d.files?.[0]?.text() });
      if (window.__annulerPartage) throw new DOMException('annulé', 'AbortError');
    };
    if (donnees && !localStorage.getItem('appli-minceur/v1')) {
      const jour = new Date().toLocaleDateString('sv-SE');
      localStorage.setItem('appli-minceur/v1', JSON.stringify({
        profil: { prenom: 'Alex', sexe: 'homme', age: 30, tailleCm: 180, poidsKg: 90, poidsCibleKg: 80, activite: 'leger', rythme: 'normal', niveauSport: 'debutant', lieuSport: 'maison', joursSport: 3, debutProgramme: jour },
        repas: [{ id: 'r1', date: jour, moment: 'dejeuner', nom: 'Poulet riz', kcal: 620, proteinesG: 45, lipidesG: 15, glucidesG: 70 }],
        pesees: [{ date: jour, poidsKg: 90 }],
      }));
    }
  }, { installee, donnees });
  const erreurs = [];
  await ctx.route(/generativelanguage\.googleapis\.com/, async (route) => {
    const q = route.request();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (q.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors });
    const demande = q.postDataJSON().contents.at(-1).parts.at(-1).text ?? '';
    const texte = demande.startsWith('Prépare mes menus')
      ? JSON.stringify(menusSemaine(demande, q.postDataJSON().system_instruction.parts[0].text))
      : /^Propose une? /.test(demande)
        ? JSON.stringify(repasMenu('diner', 'Salade de lentilles et feta', 540, ['200 g de lentilles', '80 g de feta']))
        : demande.startsWith('Donne une autre réponse')
          ? 'Autre idée : une soupe de légumes avec deux œufs durs.\n[[SUITE|Merci]]'
          : /airfryer/.test(demande)
            ? 'Super, on va s’en servir !\n[[RETENIR|A un airfryer]]\n[[RETENIR|N’aime pas le poisson]]'
            : reponseCoach;
    const rep = JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: texte }] }, finishReason: 'STOP' }] });
    const flux = q.url().includes('streamGenerateContent');
    return route.fulfill({ status: 200, headers: cors, contentType: flux ? 'text/event-stream' : 'application/json', body: flux ? `data: ${rep}\n\n` : rep });
  });
  await ctx.route(/openfoodfacts\.org\/api/, (route) =>
    route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ status: 1, product: { product_name_fr: 'Nutella', brands: 'Ferrero', nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, sugars_100g: 56.3, fat_100g: 30.9 }, nutriscore_grade: 'e', nova_group: 4, additives_tags: ['en:e322'], serving_quantity: 15, serving_size: '15 g' } }) }));
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => erreurs.push(e.message));
  // Encoche et barre du bas d'un iPhone 15 (barre d'état « black » : l'appli commence dessous).
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 34, left: 0, right: 0 } }).catch(() => {});
  const photo = (nom) => page.screenshot({ path: path.join(captures, `${nom}.png`) });
  const dialogue = page.getByRole('alertdialog');
  return { ctx, page, erreurs, photo, dialogue, onglet: (nom) => page.getByRole('tab', { name: nom }).click() };
}

/** Photo de 24 Mpx, comme celles d'un iPhone récent. */
async function grandePhoto(page) {
  return Buffer.from(await page.evaluate(() => {
    const c = document.createElement('canvas');
    [c.width, c.height] = [4284, 5712];
    const x = c.getContext('2d');
    x.fillStyle = '#2a7';
    x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#fc3';
    x.fillRect(1000, 1500, 2200, 2600);
    return c.toDataURL('image/jpeg', 0.5).split(',')[1];
  }), 'base64');
}
const choisirPhoto = async (page, action, buffer) => {
  const [sel] = await Promise.all([page.waitForEvent('filechooser'), action()]);
  await sel.setFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer });
};

const tests = {
  async 'Safari : guide d’installation avant tout'() {
    const { ctx, page, photo, erreurs } = await iphone({ installee: false, donnees: false });
    await page.goto(URL_APPLI);
    await page.getByText('Installe Appli Minceur').waitFor();
    await photo('01-installation');
    await page.getByText('Juste regarder dans Safari').click();
    await page.getByText('Prêt à commencer ?').waitFor();
    return { ctx, erreurs };
  },
  async 'Premier lancement : étapes, messages, puis « Pour bien démarrer »'() {
    const { ctx, page, photo, erreurs, onglet } = await iphone({ donnees: false });
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    await page.goto(URL_APPLI);
    await page.getByText('Prêt à commencer ?').waitFor();
    assert.equal(await page.getByText('Installe Appli Minceur').count(), 0);
    await photo('02-bienvenue');
    await vu('Créer mon profil').click();
    await vu('Continuer', { exact: true }).click();
    await vu(/^Choisis homme ou femme/).waitFor();
    await vu('Femme', { exact: true }).click();
    await page.getByPlaceholder('30', { exact: true }).fill('30');
    await page.getByPlaceholder('180', { exact: true }).fill('180');
    await photo('02-etape-1');
    await vu('Continuer', { exact: true }).click();
    await page.getByPlaceholder('90', { exact: true }).fill('92');
    await page.getByPlaceholder('80', { exact: true }).fill('50');
    await vu('Continuer', { exact: true }).click();
    await vu(/vise au moins 60 kg/).waitFor();
    await page.getByPlaceholder('80', { exact: true }).fill('80');
    await photo('02-etape-2');
    await vu('Continuer', { exact: true }).click();
    await vu('4', { exact: true }).click();
    // Repas habituels : déjeuner et dîner proposés, au moins un obligatoire.
    for (const r of ['Déjeuner', 'Dîner']) await vu(`✓ ${r}`, { exact: true }).click();
    await vu('Continuer', { exact: true }).click();
    await vu('Choisis au moins un repas.').waitFor();
    for (const r of ['Dîner', 'Collation']) await vu(r, { exact: true }).click();
    await photo('02-etape-3');
    // Revenir en arrière garde les réponses.
    await vu('Retour', { exact: true }).click();
    assert.equal(await page.getByPlaceholder('90', { exact: true }).inputValue(), '92');
    await vu('Continuer', { exact: true }).click();
    await vu('Continuer', { exact: true }).click();
    await vu('CHAQUE JOUR').waitFor();
    await photo('02-etape-4');
    await vu('C’est parti').click();
    await vu('POUR BIEN DÉMARRER · 0/2').waitFor();
    await photo('02-bien-demarrer');
    assert.equal(await page.getByText(/^Quoi de neuf dans/).count(), 0);
    await page.reload();
    const d = await page.evaluate(() => JSON.parse(localStorage.getItem('appli-minceur/v1')));
    assert.deepEqual([d.profil.sexe, d.profil.poidsKg, d.profil.joursSport, d.pesees.length], ['femme', 92, 4, 1]);
    assert.deepEqual(d.profil.repasHabituels, ['collation', 'diner']);
    // La clé IA s'ouvre en premier dans Profil, puis la tâche se coche.
    await vu('Activer l’IA (gratuit, 5 min)').click();
    await page.getByPlaceholder('AIza...').fill('AIzaFAUSSE-CLE-DE-TEST');
    await page.getByText('3. Tester et enregistrer', { exact: true }).click();
    await page.getByText('Clé valide et enregistrée').waitFor();
    await onglet("Aujourd'hui");
    await vu('POUR BIEN DÉMARRER · 1/2').waitFor();
    await vu('Masquer', { exact: true }).click();
    await page.getByText(/^POUR BIEN DÉMARRER/).waitFor({ state: 'detached' });
    return { ctx, erreurs };
  },
  async 'Profil : message d’erreur, puis enregistrement gardé après relance'() {
    const { ctx, page, photo, erreurs, dialogue } = await iphone();
    await page.goto(`${URL_APPLI}profil`);
    await page.getByPlaceholder('30', { exact: true }).fill('5');
    await page.getByText('Enregistrer', { exact: true }).click();
    await dialogue.getByText('Profil incomplet').waitFor();
    await photo('02-message');
    await dialogue.getByRole('button', { name: 'OK' }).click();
    for (const [i, v] of [['30', '31'], ['90', '92']]) await page.getByPlaceholder(i, { exact: true }).fill(v);
    await page.getByText('Enregistrer', { exact: true }).click();
    await page.waitForURL(URL_APPLI);
    await page.reload();
    assert.match(await page.evaluate(() => localStorage.getItem('appli-minceur/v1')), /"poidsKg":92/);
    return { ctx, erreurs };
  },
  async 'Accueil : quoi de neuf une seule fois, rappel de sauvegarde'() {
    const { ctx, page, photo, erreurs } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    await page.goto(URL_APPLI);
    await vu(/^Quoi de neuf dans la v/).waitFor();
    assert.equal(await page.getByText('Mets tes données à l’abri').count(), 0);
    // 3 jours de repas et aucune sauvegarde.
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      const jour = (n) => new Date(Date.now() - n * 864e5).toLocaleDateString('sv-SE');
      d.repas.push({ ...d.repas[0], id: 'a', date: jour(1) }, { ...d.repas[0], id: 'b', date: jour(2) });
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
    });
    await page.reload();
    await vu(/Mets tes données à l’abri/).waitFor();
    await photo('20-accueil-bandeaux');
    await vu(/^Quoi de neuf dans la v/).click();
    await photo('21-quoi-de-neuf');
    await vu('OK, compris').click();
    await vu('Plus tard', { exact: true }).click();
    await page.reload();
    await vu('Salut Alex').waitFor();
    await page.waitForTimeout(500);
    assert.equal(await page.getByText(/^Quoi de neuf dans|Mets tes données/).count(), 0);
    // Quatre jours après le report, il revient ; la sauvegarde le fait disparaître.
    await page.evaluate(() => localStorage.setItem('appli-minceur/sauvegarde-reportee', new Date(Date.now() - 4 * 864e5).toLocaleDateString('sv-SE')));
    await page.reload();
    await vu('Sauvegarder', { exact: true }).click();
    await page.getByText(/Mets tes données/).waitFor({ state: 'detached' });
    assert.equal(await page.evaluate(() => window.__partages.length), 1);
    return { ctx, erreurs };
  },
  async 'Accueil : objectifs du jour, régularité, trophée, personnalisation'() {
    const { ctx, page, photo, erreurs } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    const donnees = () => page.evaluate(() => JSON.parse(localStorage.getItem('appli-minceur/v1')));
    await page.goto(URL_APPLI);
    // 9 jours notés avec un oubli : un joker, record 8.
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      const jour = (n) => new Date(Date.now() - n * 864e5).toLocaleDateString('sv-SE');
      const r = (n, moment, kcal, proteinesG) => ({ id: `${n}-${moment}`, date: jour(n), moment, nom: 'Plat', kcal, proteinesG, lipidesG: 20, glucidesG: 60 });
      d.repas = [0, 1, 2, 3, 5, 6, 7, 8, 9].flatMap((n) => [r(n, 'petit-dej', 400, 45), r(n, 'dejeuner', 750 + n * 40, 50), ...(n ? [r(n, 'diner', 800, 50)] : [])]);
      d.eauMl = { [jour(0)]: 2500, [jour(2)]: 2750 };
      d.derniereSauvegarde = jour(0);
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
      localStorage.setItem('appli-minceur/version-vue', '1.2');
    });
    await page.reload();
    await vu('OBJECTIFS DU JOUR').waitFor();
    await photo('30-objectifs');
    // Un verre d'eau depuis l'objectif, puis le dîner : la journée est réussie.
    await page.getByRole('button', { name: /^Objectif Eau/ }).click();
    await page.getByRole('button', { name: 'Objectif Eau : fait, ajouter un verre' }).waitFor();
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      d.repas.push({ ...d.repas[0], id: 'soir', moment: 'diner', proteinesG: 60, kcal: 700 });
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
    });
    await page.reload();
    await vu('⭐ JOURNÉE RÉUSSIE').waitFor();
    await page.waitForTimeout(350);
    await photo('31-journee-reussie');
    await page.getByRole('button', { name: 'Ma régularité : 9 jours de suite' }).click();
    await vu('9 jours de suite').waitFor();
    await vu(/Joker utilisé/).waitFor();
    await page.waitForTimeout(500);
    await photo('32-regularite');
    await vu(/^TROPHÉES/).scrollIntoViewIfNeeded();
    await photo('33-trophees');
    await page.getByRole('button', { name: 'Retour' }).click();
    // Un trophée gagné depuis la dernière visite est annoncé une fois.
    await page.evaluate(() => localStorage.setItem('appli-minceur/trophees-vus', '["premier","or","diamant","reussie","proteines"]'));
    await page.reload();
    await vu('Nouveau trophée').waitFor();
    await vu('Série de 7 jours').waitFor();
    await photo('34-trophee');
    await page.getByRole('button', { name: 'Fermer l’annonce du trophée' }).click();
    await page.reload();
    await vu('Salut Alex').waitFor();
    await page.waitForTimeout(400);
    assert.equal(await page.getByText('Nouveau trophée').count(), 0);
    // Masquer un bloc : gardé après relance, et réversible.
    await vu('⚙️ Personnaliser l’accueil').click();
    await page.getByRole('switch', { name: 'Afficher Photos de progression' }).click();
    await page.getByText('Photos de progression', { exact: true }).waitFor({ state: 'detached' });
    await vu('💡 Conseil').scrollIntoViewIfNeeded();
    await photo('35-personnaliser');
    assert.deepEqual((await donnees()).accueilMasque, ['photos']);
    await page.reload();
    await vu('Tour de taille').waitFor();
    assert.equal(await page.getByText('Photos de progression', { exact: true }).count(), 0);
    const large = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(large <= 0, `Accueil déborde de ${large} px`);
    return { ctx, erreurs };
  },
  async 'Accueil : une fête à chaque objectif, visible en revenant sur l’accueil'() {
    const { ctx, page, photo, erreurs, onglet, dialogue } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    const fete = page.getByTestId('fete');
    const attendre = async (titre, nom, pause) => {
      await fete.getByText(titre).waitFor();
      await page.waitForTimeout(pause);
      const nb = await fete.locator('> div').count();
      await photo(nom);
      await fete.waitFor({ state: 'detached' });
      return nb;
    };
    await page.goto(URL_APPLI);
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      const jour = (n) => new Date(Date.now() - n * 864e5).toLocaleDateString('sv-SE');
      const r = d.repas[0];
      d.repas = [{ ...r, proteinesG: 40 }, { ...r, id: 'h1', date: jour(1), moment: 'diner', proteinesG: 110 }];
      d.eauMl = { [jour(0)]: 2500 };
      d.profil.repasHabituels = ['petit-dej', 'dejeuner', 'diner'];
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
      localStorage.setItem('appli-minceur/version-vue', '1.2');
    });
    await page.reload();
    // L'objectif Repas suit les repas habituels du Profil ; rien choisi = déjeuner et dîner.
    await page.getByRole('button', { name: 'Objectif Repas : 1/3' }).waitFor();
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      delete d.profil.repasHabituels;
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
    });
    await page.reload();
    await page.getByRole('button', { name: 'Objectif Repas : 1/2' }).waitFor();
    // 1 sur 4 : un petit éclat, sans bloquer les appuis.
    await vu('ENCORE 3 POUR RÉUSSIR').waitFor();
    await page.getByRole('button', { name: /^Objectif Eau/ }).click();
    const nb1 = await attendre('Objectif Eau rempli !', '38-fete-1', 500);
    // Repas (2 par jour suffisent) et protéines remplis depuis l'onglet Repas : 3 sur 4, fêtés au retour.
    await onglet('Repas');
    await vu('Copier les repas d’hier').click();
    await dialogue.getByRole('button', { name: /^Tout copier/ }).click();
    await vu('✓ 1 repas copié').waitFor();
    await page.waitForTimeout(3500);
    await onglet("Aujourd'hui");
    const nb3 = await attendre('Journée réussie !', '39-fete-3', 1100);
    // Une activité : 4 sur 4.
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      d.pas = { [new Date().toLocaleDateString('sv-SE')]: 9000 };
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
    });
    await page.reload();
    const nb4 = await attendre('Journée parfaite !', '40-fete-4', 2300);
    assert.ok(nb1 < nb3 && nb3 < nb4, `${nb1}, ${nb3}, ${nb4} confettis`);
    // Pas de deuxième fois après relance, sauf en touchant le titre.
    await page.reload();
    await vu(/JOURNÉE PARFAITE/).waitFor();
    await page.waitForTimeout(1200);
    assert.equal(await fete.count(), 0);
    await vu(/JOURNÉE PARFAITE/).click();
    await fete.waitFor();
    return { ctx, erreurs };
  },
  async 'Défi : classement, message de groupe, relance'() {
    const { ctx, page, photo, erreurs } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    await page.goto(URL_APPLI);
    const [hier, vieux] = await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      const jour = (n) => new Date(Date.now() - n * 864e5).toLocaleDateString('sv-SE');
      d.repas = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ ...d.repas[0], id: `${n}`, date: jour(n), kcal: 1700 + n * 60 }));
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
      return [jour(1), jour(3)];
    });
    await page.reload();
    await vu('Défi entre amis').click();
    await vu('DÉFI DE LA SEMAINE').waitFor();
    // Un message de groupe : Max, Léa (en retard) et mon propre code, qui est ignoré.
    await page.getByPlaceholder('…ou colle le message ici').fill(`Salut\nDEFI1|Max|${hier}|90,95,-,88,97,99,98\nDEFI1|Alex|${hier}|1,1,1,1,1,1,1\nDEFI1|Léa|${vieux}|95,95,96,97,95,96,99`);
    await vu('Comparer').click();
    await vu(/Score reçu : Max, Léa\. Tu es 2e sur 3/).waitFor();
    await vu(/^CLASSEMENT/).waitFor();
    await vu(/^1er$/).waitFor();
    assert.deepEqual(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('appli-minceur/v1')).amisDefi)), ['Max', 'Léa']);
    await vu('DÉFI DE LA SEMAINE').scrollIntoViewIfNeeded();
    await photo('36-classement');
    await vu('Léa', { exact: true }).click();
    await vu(/^TOI CONTRE LÉA/).waitFor();
    await vu('Demander son score à Léa').scrollIntoViewIfNeeded();
    await photo('37-duel');
    await vu('Demander son score à Léa').click();
    await vu('Envoyer le classement', { exact: true }).click();
    await page.waitForFunction(() => window.__partages.length === 2);
    const [relance, groupe] = await page.evaluate(() => window.__partages.map((p) => p.texte));
    assert.match(relance, /Salut Léa/);
    assert.match(groupe, /1er Léa/);
    assert.deepEqual(groupe.match(/^DEFI1\|[^|]+/gm), ['DEFI1|Alex', 'DEFI1|Max', 'DEFI1|Léa']);
    const large = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(large <= 0, `Défi déborde de ${large} px`);
    return { ctx, erreurs };
  },
  async 'Repas : favoris et copie de la veille'() {
    const { ctx, page, photo, erreurs, dialogue } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    const donnees = () => page.evaluate(() => JSON.parse(localStorage.getItem('appli-minceur/v1')));
    await page.goto(URL_APPLI);
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      const hier = new Date(Date.now() - 864e5).toLocaleDateString('sv-SE');
      const r = (id, moment, nom, kcal) => ({ id, date: hier, moment, nom, kcal, proteinesG: 20, lipidesG: 10, glucidesG: 40 });
      d.repas = [r('h1', 'petit-dej', 'Skyr et banane', 280), r('h2', 'dejeuner', 'Pâtes bolognaise', 650), r('h3', 'diner', 'Soupe et omelette', 420)];
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
    });
    await page.goto(`${URL_APPLI}repas`);
    await page.getByRole('button', { name: 'Mettre Pâtes bolognaise en favori' }).click();
    await page.getByRole('button', { name: 'Retirer Pâtes bolognaise des favoris' }).waitFor();
    await vu('Déjeuner', { exact: true }).click();
    await photo('22-repas-favoris');
    await vu('Copier les repas d’hier').click();
    await photo('23-copier-hier');
    await dialogue.getByRole('button', { name: 'Seulement déjeuner (650 kcal)' }).click();
    await vu('✓ 1 repas copié').waitFor();
    await vu('Annuler la copie').click();
    await vu('Copier les repas d’hier').click();
    await dialogue.getByRole('button', { name: 'Tout copier (1350 kcal)' }).click();
    await vu('✓ 3 repas copiés').waitFor();
    // Refaire un favori.
    await page.getByRole('button', { name: 'Refaire Pâtes bolognaise' }).click();
    await vu('Ajouter 650 kcal').click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('appli-minceur/v1')).repas.length === 7);
    const d = await donnees();
    const jour = await page.evaluate(() => new Date().toLocaleDateString('sv-SE'));
    assert.deepEqual(d.repas.slice(3).map((r) => [r.date, r.moment, r.nom]), [[jour, 'petit-dej', 'Skyr et banane'], [jour, 'dejeuner', 'Pâtes bolognaise'], [jour, 'diner', 'Soupe et omelette'], [jour, 'dejeuner', 'Pâtes bolognaise']]);
    assert.deepEqual(d.favoris.map((f) => f.nom), ['Pâtes bolognaise']);
    const large = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(large <= 0, `Repas déborde de ${large} px`);
    return { ctx, erreurs };
  },
  async 'Mon suivi : courbe, pesées, semaines, mensurations, partage'() {
    const { ctx, page, photo, erreurs, dialogue } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    const donnees = () => page.evaluate(() => JSON.parse(localStorage.getItem('appli-minceur/v1')));
    await page.goto(URL_APPLI);
    // 8 semaines de suivi : le poids descend, plus de kcal le samedi.
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      const jour = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return x; };
      const iso = (x) => x.toLocaleDateString('sv-SE');
      d.profil.debutProgramme = iso(jour(56));
      d.profil.poidsKg = 85.8;
      d.pesees = Array.from({ length: 29 }, (_, i) => ({ date: iso(jour(56 - i * 2)), poidsKg: Math.round((90 - i * 0.15 + (i % 3) * 0.2) * 10) / 10 }));
      d.repas = Array.from({ length: 56 }, (_, i) => jour(56 - i)).flatMap((x, i) => [
        { id: `d${i}`, date: iso(x), moment: 'dejeuner', nom: 'Poulet riz', kcal: 900 + (i % 4) * 60, proteinesG: 60, lipidesG: 20, glucidesG: 90 },
        { id: `s${i}`, date: iso(x), moment: 'diner', nom: x.getDay() === 6 ? 'Pizza' : 'Soupe et omelette', kcal: x.getDay() === 6 ? 2000 : 1100, proteinesG: 40, lipidesG: 20, glucidesG: 90 },
      ]);
      d.tourTaille = [0, 1, 2, 3].map((i) => ({ date: iso(jour(56 - i * 16)), cm: 102 - i * 1.5 }));
      d.bilans = [{ date: iso(jour(1)), kcalAvant: 2070, kcalApres: 2070, perteKg: 0.5 }];
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
    });
    await page.reload();
    await vu('Voir tout mon suivi').click();
    await vu('CHEMIN PARCOURU').waitFor();
    // Toucher la courbe donne la pesée la plus proche.
    await page.waitForTimeout(500);
    const courbe = await page.getByTestId('courbe-poids').last().boundingBox();
    await page.mouse.click(courbe.x + courbe.width * 0.6, courbe.y + 60);
    await vu(/depuis la pesée d’avant/).waitFor();
    await page.waitForTimeout(400);
    await photo('30-suivi-poids');
    // Pesée oubliée il y a 5 jours, puis corrigée, puis effacée.
    const [fr, iso] = await page.evaluate(() => { const x = new Date(); x.setDate(x.getDate() - 5); const i = x.toLocaleDateString('sv-SE'); return [i.split('-').reverse().join('/'), i]; });
    const poidsDu = async () => (await donnees()).pesees.find((p) => p.date === iso)?.poidsKg;
    await page.getByPlaceholder('21/12/2026').fill(fr);
    await page.getByPlaceholder('Ex. 88,5').fill('86,4');
    await vu('Ajouter la pesée').click();
    await page.getByRole('button', { name: `Corriger la pesée du ${fr}` }).click();
    assert.equal(await poidsDu(), 86.4);
    await page.getByPlaceholder('Ex. 88,5').fill('86,1');
    await vu('Enregistrer la correction').click();
    await page.getByRole('button', { name: `Corriger la pesée du ${fr}` }).click();
    assert.equal(await poidsDu(), 86.1);
    await photo('31-suivi-pesees');
    await vu('Effacer', { exact: true }).click();
    await dialogue.getByRole('button', { name: 'Effacer' }).click();
    await vu('TOUTES MES PESÉES').waitFor();
    assert.equal(await poidsDu(), undefined);
    // Semaines : la dernière complète, détail du samedi, jour le plus dur.
    await vu('Semaines', { exact: true }).click();
    if (await page.getByText('Cette semaine', { exact: true }).filter({ visible: true }).count()) await page.getByRole('button', { name: 'Semaine d’avant' }).click();
    await vu('Semaine dernière').waitFor();
    await page.getByRole('button', { name: /^samedi/ }).click();
    await vu('Pizza').waitFor();
    await photo('32-suivi-semaines');
    await vu('Le samedi').waitFor();
    // Corps : une mensuration.
    await vu('Corps', { exact: true }).click();
    await page.getByPlaceholder('Hanches (cm)').fill('104,5');
    await vu('Noter', { exact: true }).click();
    await vu('104,5 cm').waitFor();
    assert.equal((await donnees()).mensurations.hanches[0].cm, 104.5);
    await photo('33-suivi-corps');
    // Trophées, partage sans le poids par défaut.
    await vu('Trophées', { exact: true }).click();
    await vu(/^TROPHÉES \d/).waitFor();
    await photo('34-suivi-trophees');
    await vu('Partager', { exact: true }).click();
    await page.waitForFunction(() => window.__partages.length === 1);
    assert.doesNotMatch(await page.evaluate(() => window.__partages[0].texte), /→/);
    const large = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(large <= 0, `Mon suivi déborde de ${large} px`);
    await page.getByRole('button', { name: 'Fermer mon suivi' }).click();
    // Bilan enrichi (dernier bilan il y a 8 jours).
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      d.bilans[0].date = new Date(Date.now() - 8 * 864e5).toLocaleDateString('sv-SE');
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
    });
    await page.reload();
    await vu('Ton bilan de la semaine est prêt').click();
    await vu('Par rapport à la semaine d’avant').waitFor();
    await photo('35-bilan');
    return { ctx, erreurs };
  },
  async 'Profil : résumé, changements non enregistrés, pause fêtes'() {
    const { ctx, page, photo, erreurs, dialogue, onglet } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    const pause = () => page.evaluate(() => JSON.parse(localStorage.getItem('appli-minceur/v1')).profil.pause);
    await page.goto(`${URL_APPLI}profil`);
    await vu(/^OÙ TU EN ES/).waitFor();
    await photo('36-profil-resume');
    assert.equal(await page.getByText(/pas encore enregistrés/).count(), 0);
    await vu('Doux', { exact: true }).click();
    await vu(/^Avec tes changements : \d+ → \d+ kcal/).waitFor();
    // La pause ne doit pas effacer un changement en cours.
    await vu('7 jours', { exact: true }).click();
    await dialogue.getByText('Changements en cours').waitFor();
    await photo('37-profil-changements');
    await dialogue.getByRole('button', { name: 'OK' }).click();
    await vu('Normal', { exact: true }).click();
    await page.getByText(/pas encore enregistrés/).waitFor({ state: 'detached' });
    await vu('7 jours', { exact: true }).click();
    await dialogue.getByRole('button', { name: 'Mettre en pause' }).click();
    await vu('Reprendre maintenant').waitFor();
    await photo('38-profil-pause');
    assert.ok((await pause()).fin > (await pause()).debut);
    await onglet("Aujourd'hui");
    await vu(/Pause : encore 7 jours/).waitFor();
    await photo('39-accueil-pause');
    await onglet('Profil');
    await vu('Reprendre maintenant').click();
    await vu('14 jours', { exact: true }).waitFor();
    assert.equal(await pause(), undefined);
    return { ctx, erreurs };
  },
  async 'Photos : comparer en glissant'() {
    const { ctx, page, photo, erreurs } = await iphone();
    await page.goto(URL_APPLI);
    // Album de deux photos, écrit directement dans le stockage.
    await page.evaluate(async () => {
      const image = (couleur) => { const c = document.createElement('canvas'); [c.width, c.height] = [300, 400]; const x = c.getContext('2d'); x.fillStyle = couleur; x.fillRect(0, 0, 300, 400); return c.toDataURL('image/jpeg'); };
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      d.tourTaille = [{ date: '2026-10-01', cm: 102 }, { date: '2026-12-01', cm: 97 }];
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
      const album = { cadence: 7, photos: [{ id: 'a', date: '2026-10-01', angle: 'face', uri: image('#a33'), poidsKg: 92 }, { id: 'b', date: '2026-12-01', angle: 'face', uri: image('#3a3'), poidsKg: 88 }] };
      await new Promise((ok) => {
        const o = indexedDB.open('appli-minceur', 1);
        o.onupgradeneeded = () => o.result.createObjectStore('album');
        o.onsuccess = () => { const t = o.result.transaction('album', 'readwrite'); t.objectStore('album').put(JSON.stringify(album), 'appli-minceur/photos-progression/v1'); t.oncomplete = () => { o.result.close(); ok(); }; };
      });
    });
    await page.reload();
    await page.getByText(/^Photos/).first().click();
    await page.getByText('Comparer', { exact: true }).click();
    await page.getByText('Glisser', { exact: true }).click();
    await page.getByText(/102,0 → 97,0 cm/).waitFor();
    const r = await page.getByTestId('rideau').boundingBox();
    const limite = () => page.getByTestId('rideau').evaluate((e) => e.firstElementChild.children[1].getBoundingClientRect().width);
    await page.mouse.move(r.x + r.width / 2, r.y + 100);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width * 0.3, r.y + 100, { steps: 4 });
    await page.mouse.up();
    assert.ok(Math.abs((await limite()) - r.width * 0.3) < 4);
    await page.waitForTimeout(400);
    await photo('40-photos-glisser');
    return { ctx, erreurs };
  },
  async 'Écrans : les 5 onglets, rechargement direct d’une page'() {
    const { ctx, page, photo, erreurs, onglet } = await iphone();
    await page.goto(URL_APPLI);
    await page.getByText('Salut Alex').waitFor();
    await photo('03-accueil');
    for (const [nom, repere] of [['Repas', 'Poulet riz'], ['Coach', 'Mon coach'], ['Sport', 'Semaine'], ['Profil', 'Prénom (facultatif)']]) {
      await onglet(nom);
      await page.getByText(repere).filter({ visible: true }).first().waitFor();
      const large = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(large <= 0, `${nom} déborde de ${large} px`);
      await page.waitForTimeout(400);
      await photo(`04-${nom.toLowerCase()}`);
    }
    await page.reload();
    await page.getByText('Prénom (facultatif)').filter({ visible: true }).waitFor();
    return { ctx, erreurs };
  },
  async 'Sport : progresser sans matériel (répétitions, objectif, records)'() {
    const { ctx, page, photo, erreurs, onglet } = await iphone();
    const donnees = () => page.evaluate(() => JSON.parse(localStorage.getItem('appli-minceur/v1')));
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    const essai = process.env.APPLI_ESSAI === '1';
    await page.goto(URL_APPLI);
    await page.evaluate((essai) => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      const jour = (n) => new Date(Date.now() - n * 864e5).toLocaleDateString('sv-SE');
      d.sansEchauffement = true;
      if (essai) d.historiqueReps = {
        'Pompes (genoux si besoin)': [[21, 6], [14, 8], [7, 9], [3, 11]].map(([n, r]) => ({ date: jour(n), n: r, ressenti: 'bien' })),
        'Squat au poids du corps': [{ date: jour(3), n: 18, ressenti: 'facile' }],
      };
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
    }, essai);
    await page.reload();
    await onglet('Sport');
    await vu('▶ Démarrer la séance guidée').waitFor();
    if (essai) {
      await vu('repos 60 s · dernière fois 11 reps').scrollIntoViewIfNeeded();
      await photo('reps-01-programme');
    }
    await vu('▶ Démarrer la séance guidée').click();
    if (essai) await vu(/18 reps\. 15 reps suffisent cette semaine/).waitFor();
    const champ = page.getByLabel('RÉPÉTITIONS').or(page.getByRole('textbox')).filter({ visible: true }).first();
    const exos = ['Squat au poids du corps', 'Pompes (genoux si besoin)', 'Fentes alternées', 'Rowing avec une serviette ou sous une table', 'Gainage planche'];
    for (const [k, nom] of exos.entries()) {
      await vu(nom, { exact: true }).waitFor();
      if (essai && k === 1) {
        await vu('Dernière fois : 11 reps · vise 12 reps').waitFor();
        await page.waitForTimeout(500);
        await photo('reps-02-objectif');
      }
      await vu(/érie faite ✓/).click();
      await vu('Passer le repos').click();
      await vu(/érie faite ✓/).click();
      if (essai) {
        await vu(`${nom} : fini ✓`).waitFor();
        if (k === 1) {
          assert.equal(await champ.inputValue(), '12'); // proposé : l'objectif
          await page.getByRole('button', { name: 'Ajouter 1 rep' }).click();
          await page.waitForTimeout(300);
          await photo('reps-03-saisie');
          await vu('🙂 Juste bien').click();
        } else if (k === 2) {
          // Vide : impossible de valider ; puis tapé à la main.
          await champ.fill('');
          assert.ok(await page.getByRole('button', { name: /Trop dur/ }).isDisabled());
          await champ.fill('9');
          await vu('🥵 Trop dur').click();
        } else if (k === 4) {
          await vu('j’aurais pu tenir plus longtemps').waitFor();
          await page.getByRole('button', { name: 'Ajouter 5 s' }).click();
          await vu('😎 Facile').click();
        } else await vu('Passer (sans noter)').click();
      }
      if (k < 4) await vu('Passer le repos').click();
    }
    await vu('Séance terminée !').waitFor();
    const d = await donnees();
    assert.equal(d.seancesFaites.length, 1);
    if (!essai) {
      // Pas encore validée : rien ne change dans la version de tout le monde.
      assert.equal(d.historiqueReps, undefined);
      await vu('Fermer', { exact: true }).click();
      await vu('Progrès', { exact: true }).click();
      await vu(/^Avec des haltères ou à la salle/).waitFor();
      await vu('Une charge en hausse').waitFor();
      return { ctx, erreurs };
    }
    await vu('🏆 Record ! Pompes (genoux si besoin) : 13 reps').waitFor();
    await photo('reps-04-fin');
    const h = Object.entries(d.historiqueReps).map(([nom, l]) => [nom, l.length, l.at(-1).n, l.at(-1).ressenti]);
    assert.deepEqual(h, [['Pompes (genoux si besoin)', 5, 13, 'bien'], ['Squat au poids du corps', 1, 18, 'facile'], ['Fentes alternées', 1, 9, 'dur'], ['Gainage planche', 1, 25, 'facile']]);
    await vu('Fermer', { exact: true }).click();
    await vu('Progrès', { exact: true }).click();
    await page.getByRole('button', { name: /^Pompes \(genoux/ }).click();
    await page.getByLabel(/^Courbe : 6 reps le .*, 13 reps le/).waitFor();
    await vu('Fentes alternées', { exact: true }).scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await photo('reps-05-courbe');
    await vu('Un record battu').waitFor();
    await vu('Un record battu').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await photo('reps-06-trophees');
    const large = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(large <= 0, `Progrès déborde de ${large} px`);
    // Relance : la prochaine fois, l'objectif part de la nouvelle série.
    await page.reload();
    await onglet('Sport');
    await vu('Programme', { exact: true }).click();
    await vu(/dernière fois 13 reps/).waitFor();
    return { ctx, erreurs };
  },
  async 'Sport : échauffement, séance, remplacement et progrès'() {
    const { ctx, page, photo, erreurs, onglet } = await iphone();
    const donnees = () => page.evaluate(() => JSON.parse(localStorage.getItem('appli-minceur/v1')));
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    // Saute dans le temps comme un téléphone verrouillé (sans dessiner chaque image de l'animation).
    const avance = async (ms) => {
      await page.clock.fastForward(ms);
      await page.clock.runFor(400);
    };
    await page.goto(URL_APPLI);
    // Profil avec haltères et anciennes séances cochées avant l'arrivée du journal.
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      const debut = new Date(Date.now() - 21 * 864e5).toLocaleDateString('sv-SE');
      Object.assign(d.profil, { lieuSport: 'halteres', joursSport: 4, debutProgramme: debut });
      d.seancesFaites = [1, 2, 3].flatMap((n) => [0, 1, 2, 3].map((i) => `${debut}:${n}:${i}`));
      d.charges = { 'Goblet squat': { kg: 10, prochaineKg: 11, date: debut } };
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
    });
    await page.reload();
    await onglet('Sport');
    await vu('▶ Démarrer la séance guidée').waitFor();
    await photo('11-sport-programme');

    // Remplacer un exercice : le choix est gardé.
    await vu('Fentes avec haltères').click();
    await vu('⇄ Remplacer').click();
    await vu('Pont fessier').waitFor();
    await vu('⇄ Remplacer').scrollIntoViewIfNeeded();
    await photo('12-sport-remplacer');
    await vu('Pont fessier').click();
    await vu('repos 60 s · remplacé').waitFor();
    assert.deepEqual((await donnees()).remplacements, { 'Fentes avec haltères': 'Pont fessier' });

    // Version express : échauffement (accéléré en faisant avancer l'horloge), puis 4 exercices de 2 séries.
    await vu(/^Express/).click();
    await page.clock.install();
    // La voix du navigateur de test est muette : on note ce qu'elle devrait dire.
    await page.evaluate(() => {
      window.__dit = [];
      window.speechSynthesis.speak = (m) => window.__dit.push(`${m.lang} ${m.text}`);
    });
    const dit = () => page.evaluate(() => window.__dit);
    await vu('▶ Démarrer la séance guidée').click();
    await vu('Prépare-toi').waitFor();
    assert.deepEqual(await dit(), []); // coupée tant qu'on ne l'active pas
    await page.getByRole('switch', { name: 'Voix qui annonce les exercices' }).filter({ visible: true }).click();
    await avance(10_000);
    await vu('Marche sur place').waitFor();
    assert.deepEqual(await dit(), ['fr-FR Voix activée', 'fr-FR Marche sur place. 45 secondes.']);
    assert.equal((await donnees()).voixSport, true);
    await photo('13-sport-echauffement');
    await vu('Pause', { exact: true }).click();
    const fige = await page.getByText(/^Reste /).innerText();
    await avance(20_000);
    assert.equal(await page.getByText(/^Reste /).innerText(), fige);
    await vu('▶ Reprendre').click();
    // Téléphone verrouillé 10 min : au retour, l'échauffement est fini.
    await avance(600_000);
    await vu('Commencer la séance').click();
    for (let serie = 1; serie <= 8; serie++) {
      await avance(30_000);
      await page.getByText(/érie faite ✓/).filter({ visible: true }).click();
      if (serie === 2) {
        await page.getByPlaceholder('ex. 12,5').fill('12');
        await vu('😎 Facile').click();
      } else if (serie === 4 || serie === 8) {
        // Pompes : pas de charge. Dernier exercice (rowing haltère) : on passe la saisie.
        if (serie === 8) await vu('Passer (sans noter de charge)').click();
      }
      // Sans charge (pompes, pont fessier) : l'appli d'essai demande les répétitions.
      if (process.env.APPLI_ESSAI === '1' && (serie === 4 || serie === 6)) await vu('Passer (sans noter)').click();
      if (serie < 8) await vu('Passer le repos').click();
    }
    await vu('Séance terminée !').waitFor();
    await vu('🏆 Record ! Goblet squat : 12 kg').waitFor();
    await page.clock.runFor(500);
    await photo('14-sport-fin');
    await vu('🧘 M’étirer 5 min').click();
    await vu('Prépare-toi').waitFor();
    await avance(60_000);
    await photo('15-sport-etirements');
    await avance(900_000);
    await vu('Bien joué !').waitFor();
    await vu('Fermer', { exact: true }).click();
    let d = await donnees();
    assert.equal(d.seancesFaites.length, 13);
    assert.deepEqual(d.journalSport.map((s) => [s.titre, s.type, s.dureeMin]), [['Corps entier', 'muscu', 4], ['Étirements', 'souplesse', 5]]);
    assert.deepEqual(d.historiqueCharges['Goblet squat'].map((p) => p.kg), [10, 12]);

    // Bonus : une activité, puis une séance créée.
    await vu('Bonus', { exact: true }).click();
    await photo('16-sport-bonus');
    await vu('🚴 Vélo').click();
    await vu('Ajouter', { exact: true }).click();
    await vu('🚴 Vélo, 30 min : ajouté ✓').waitFor();
    await vu('+ Créer ma séance').click();
    await page.getByPlaceholder('Ex. Express du matin').fill('Express du matin');
    await page.getByRole('button', { name: 'Ajouter Squat au poids du corps' }).click();
    await page.getByRole('button', { name: 'Ajouter Pont fessier' }).click();
    await page.clock.runFor(500);
    await photo('17-sport-creer');
    await vu(/^Enregistrer · /).click();
    await page.getByRole('button', { name: 'Lancer Express du matin' }).click();
    await avance(100_000);
    await page.getByRole('button', { name: 'Quitter la séance' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Garder 2 min' }).click();

    // Progrès : tout est compté une seule fois.
    await vu('Progrès', { exact: true }).click();
    await vu('CETTE SEMAINE').waitFor();
    await page.clock.runFor(500);
    await photo('18-sport-progres');
    await vu('Journal', { exact: true }).click();
    await page.getByRole('button', { name: 'Retirer Corps entier' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Retirer' }).click();
    await page.clock.runFor(500);
    d = await donnees();
    assert.deepEqual([d.seancesFaites.length, d.journalSport.map((s) => s.titre)], [12, ['Étirements', 'Vélo', 'Express du matin']]);
    for (const nom of ['Programme', 'Bonus', 'Progrès']) {
      await vu(nom, { exact: true }).click();
      const large = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(large <= 0, `${nom} déborde de ${large} px`);
    }
    return { ctx, erreurs };
  },
  async 'Sport : semaines au rythme des séances'() {
    const { ctx, page, photo, erreurs, onglet, dialogue } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    await page.goto(URL_APPLI);
    // Profil créé il y a 5 semaines, aucune séance faite : on reste en semaine 1, ici et sur l'accueil.
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      d.profil.debutProgramme = new Date(Date.now() - 35 * 864e5).toLocaleDateString('sv-SE');
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
    });
    await page.reload();
    await vu('SPORT · SEMAINE 1/12').waitFor();
    await onglet('Sport');
    await vu('Semaine 1 · Fondations').waitFor();
    // Passer à la main, puis revenir.
    await vu('Passer à la semaine 2 ›').click();
    await dialogue.getByRole('button', { name: 'Passer à la semaine 2' }).click();
    await vu('Semaine 2 · Fondations').waitFor();
    await page.getByRole('button', { name: 'Semaine précédente' }).click();
    await vu('‹ Revenir à la semaine 1').click();
    await vu('en cours, à ton rythme').waitFor();
    await vu('Semaine 1 · Fondations').waitFor();
    // Les 3 séances cochées : la semaine 2 s'ouvre et reste après relance.
    for (let i = 0; i < 3; i++) await vu('J’ai fait cette séance').click();
    await vu('Semaine 1 terminée 💪 Voici la semaine 2.').waitFor();
    await photo('19-sport-rythme');
    await page.reload();
    await vu('Semaine 2 · Fondations').waitFor();
    await onglet("Aujourd'hui");
    await vu('SPORT · SEMAINE 2/12').waitFor();
    return { ctx, erreurs };
  },
  async 'Sport : gêne, repos, exercice passé, séance reprise'() {
    const { ctx, page, photo, erreurs, onglet, dialogue } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    const donnees = () => page.evaluate(() => JSON.parse(localStorage.getItem('appli-minceur/v1')));
    await page.goto(URL_APPLI);
    await onglet('Sport');
    await vu('Squat au poids du corps').waitFor();
    await vu('J’ai mal quelque part').click();
    await vu('Genoux', { exact: true }).click();
    await page.getByText('Squat au poids du corps').filter({ visible: true }).waitFor({ state: 'detached' });
    await vu(/· adapté$/).waitFor();
    await vu('Long', { exact: true }).click();
    await vu('repos 90 s · adapté').waitFor();
    await photo('24-sport-gene');
    await vu(/^Échauffement guidé avant/).click();
    await vu('▶ Démarrer la séance guidée').click();
    await vu('Série faite ✓').click();
    await vu('Passer le repos').click();
    await vu('Passer cet exercice ›').click();
    await photo('25-sport-passer');
    await vu('Série faite ✓').click();
    // Appli fermée en pleine séance.
    await page.reload();
    await vu(/tu en étais à la série 4 sur/).waitFor();
    await photo('26-sport-reprendre');
    await vu('Reprendre ma séance').click();
    await vu('2/2').waitFor();
    for (;;) {
      const passer = page.getByText(/^(Passer cet exercice|Terminer sans)/);
      const texte = await passer.innerText();
      await passer.click();
      if (texte.startsWith('Terminer')) break;
    }
    await vu('Séance terminée !').waitFor();
    await vu('Fermer', { exact: true }).click();
    await page.waitForTimeout(300);
    assert.equal(await page.getByText('Reprendre ma séance').count(), 0);
    const d = await donnees();
    assert.deepEqual([d.genes, d.reposSport, d.seancesFaites.length], [['genoux'], 'long', 1]);
    return { ctx, erreurs };
  },
  async 'Repas : suppression annulable, puis gardée'() {
    const { ctx, page, erreurs, photo } = await iphone();
    await page.goto(`${URL_APPLI}repas`);
    await page.getByText('Poulet riz').last().click();
    await page.getByText('Supprimer ce repas', { exact: true }).click();
    await page.getByText('Supprimé : Poulet riz').waitFor();
    await page.waitForTimeout(400);
    await photo('05-supprimer');
    const ids = () => page.evaluate(() => JSON.parse(localStorage.getItem('appli-minceur/v1')).repas.map((r) => r.id));
    assert.deepEqual(await ids(), []);
    await page.getByLabel('Annuler la dernière action').click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('appli-minceur/v1')).repas.length === 1);
    assert.deepEqual(await ids(), ['r1']);
    await page.getByText('Poulet riz').last().click();
    await page.getByText('Supprimer ce repas', { exact: true }).click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('appli-minceur/v1')).repas.length === 0);
    return { ctx, erreurs };
  },
  async 'Repas : aliments sans IA, portions, copie, étiquette, boissons, jours passés'() {
    const { ctx, page, erreurs, photo } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    const repas = () => page.evaluate(() => JSON.parse(localStorage.getItem('appli-minceur/v1')).repas.map((r) => [r.nom, r.moment, r.kcal]).slice(1));
    const pasDeDebordement = async (ou) => {
      const large = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(large <= 0, `${ou} déborde de ${large} px`);
    };
    await page.goto(`${URL_APPLI}repas`);
    await vu('Dîner', { exact: true }).click();
    await vu(/vise environ/).waitFor();
    await page.waitForTimeout(400);
    await photo('repas-01-repas-budget');
    // Assiette : recherche, quantité par unité, puis en grammes.
    await vu('Aliments', { exact: true }).click();
    await page.getByLabel('Chercher un aliment').fill('riz');
    await page.getByLabel('Ajouter Riz blanc cuit').click();
    await page.getByLabel('Chercher un aliment').fill('œufs');
    await page.getByLabel('Ajouter Œuf (dur ou au plat)').click();
    await page.getByLabel('Plus de Œuf (dur ou au plat)').click();
    await page.getByLabel('Plus de Œuf (dur ou au plat)').click();
    await vu(/2 × œuf/).waitFor();
    await page.getByLabel('Grammes de Riz blanc cuit').fill('200');
    await page.getByLabel('Chercher un aliment').fill('poulet');
    await page.getByLabel('Refaire Poulet riz').last().waitFor();
    await pasDeDebordement('Aliments');
    await photo('repas-02-aliments');
    await vu('Ajouter 435 kcal').click();
    await vu(/^✓ Ajouté : Riz blanc cuit 200 g/).waitFor();
    // Refaire un repas en demi-portion.
    await page.getByRole('button', { name: 'Refaire Poulet riz' }).first().click();
    await vu('Moitié', { exact: true }).click();
    await page.waitForTimeout(400);
    await photo('repas-03-portion');
    await vu('Ajouter 310 kcal').click();
    // Copier un repas noté vers un autre moment.
    await page.getByText('Poulet riz (×0,5)', { exact: true }).last().click();
    await page.waitForTimeout(400);
    await photo('repas-04-modifier');
    assert.ok(await vu('Enregistrer', { exact: true }).boundingBox().then((b) => b.y + b.height < 740), 'Enregistrer doit être visible sans défiler');
    // Une correction tapée survit au choix de la quantité.
    const kcal = page.getByLabel('KCAL', { exact: true });
    await kcal.fill('400');
    // Les autres valeurs suivent toutes seules.
    assert.equal(await page.getByLabel('PROT. (G)', { exact: true }).inputValue(), '30');
    await vu(/Les autres valeurs ont suivi : 310 → 400 kcal/).waitFor();
    await vu('2', { exact: true }).last().click();
    assert.equal(await kcal.inputValue(), '800');
    await vu('1', { exact: true }).last().click();
    assert.equal(await kcal.inputValue(), '400');
    await kcal.fill('310');
    await vu('Ajouter une copie').click();
    // Étiquette pour 100 g, kcal calculées avec les macros.
    await vu('Manuel', { exact: true }).click();
    await vu('Étiquette (100 g)').click();
    await page.getByPlaceholder('Poulet riz brocolis').fill('Granola');
    await page.getByPlaceholder('80', { exact: true }).fill('50');
    const champs = page.locator('input:visible');
    const total = await champs.count();
    for (const [i, v] of [[3, '10'], [2, '60'], [1, '20']]) await champs.nth(total - i).fill(v);
    await vu('Kcal calculées avec les macros : 460 pour 100 g').waitFor();
    await photo('repas-05-etiquette');
    await vu('Ajouter 230 kcal').click();
    // Boissons.
    await vu('Boisson', { exact: true }).click();
    await vu(/^Bière/).click();
    await vu('2', { exact: true }).last().click();
    await vu('Ajouter 210 kcal').click();
    await vu(/^✓ Ajouté : Bière/).waitFor();
    await page.waitForTimeout(400);
    await photo('repas-06-boissons');
    await pasDeDebordement('Boissons');
    assert.deepEqual(await repas(), [
      ['Riz blanc cuit 200 g, Œuf (dur ou au plat) 110 g', 'diner', 435],
      ['Poulet riz (×0,5)', 'diner', 310],
      ['Poulet riz (×0,5)', 'diner', 310],
      ['Granola · 50 g', 'diner', 230],
      ['Bière (demi 25 cl) (×2)', 'boisson', 210],
    ]);
    // Huit jours en arrière : la semaine affichée suit, et on revient d'un jour avec ›.
    for (let i = 0; i < 8; i++) await page.getByLabel('Jour précédent').click();
    const jour = await page.evaluate(() => new Date(Date.now() - 8 * 864e5).toLocaleDateString('sv-SE'));
    await page.getByLabel(`Voir les repas du ${jour}`).waitFor();
    await page.getByLabel('Jour suivant').click();
    await vu('Revenir à aujourd’hui').click();
    return { ctx, erreurs };
  },
  async 'Repas : gros repas prévu (annoncer, accueil, jour J, profil, annuler)'() {
    const { ctx, page, erreurs, photo, dialogue, onglet } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    const profil = () => page.evaluate(() => JSON.parse(localStorage.getItem('appli-minceur/v1')).profil);
    const midi = new Date();
    midi.setHours(12, 0, 0, 0);
    await page.clock.install({ time: midi });
    await page.goto(`${URL_APPLI}repas`);
    await vu('Au restaurant ? Le coach t’aide à choisir').waitFor();
    // Pas encore validée : absente de la version de tout le monde.
    if (process.env.APPLI_ESSAI !== '1') {
      assert.equal(await page.getByText(/Gros repas/).count(), 0);
      return { ctx, erreurs };
    }
    const total = async () => Number((await vu(/^\d+ \/ \d+ kcal/i).textContent()).match(/\/ (\d+)/)[1]);
    const base = await total();
    await vu('Gros repas prévu ? Prépare ta semaine').click();
    await vu('TON OBJECTIF, JOUR PAR JOUR').waitFor();
    await page.clock.runFor(600);
    await photo('gros-repas-01-fenetre');
    await vu('Demain', { exact: true }).click();
    await vu('Fête', { exact: true }).click();
    await vu(/^150 kcal de moins pendant 6 jours.*Ta moyenne ne bouge pas/).waitFor();
    await photo('gros-repas-02-fete');
    await vu('C’est prévu').click();
    await vu(/^Gros repas demain soir : 900 kcal en plus ce jour-là/).waitFor();
    assert.equal(await total(), base);
    // Un deuxième gros repas : les jours déjà allégés ne le sont pas deux fois.
    await vu(/^Gros repas demain soir/).click();
    await vu(/^Tes autres jours ne sont pas allégés davantage : ce serait trop bas/).waitFor();
    await page.getByRole('button', { name: 'Fermer la fenêtre' }).click();
    // L'accueil le rappelle ; enregistrer le Profil ne l'efface pas et montre l'objectif habituel.
    await onglet("Aujourd'hui");
    await vu(/^Gros repas demain soir/).waitFor();
    await page.clock.runFor(2000);
    await page.waitForTimeout(500);
    await photo('gros-repas-03-accueil');
    await onglet('Profil');
    await vu(new RegExp(`^Objectif : ${base} kcal`)).waitFor();
    await page.getByPlaceholder('Roman').filter({ visible: true }).fill('Sam');
    await vu('Enregistrer', { exact: true }).click();
    await vu('Salut Sam 👋').waitFor();
    assert.equal((await profil()).grosRepas.length, 1);
    // Le jour J, puis un jour allégé.
    const aller = async (n) => {
      const d = new Date(midi);
      d.setDate(d.getDate() + n);
      await page.clock.setSystemTime(d);
      await page.goto(`${URL_APPLI}repas`);
      await vu('Dîner', { exact: true }).click();
    };
    await aller(1);
    await vu(/^Gros repas ce soir : 900 kcal en plus aujourd’hui/).waitFor();
    assert.equal(await total(), base + 900);
    await photo('gros-repas-04-jour-j');
    const dinerPrevu = Number((await vu(/Au dîner, vise environ/).textContent()).match(/(\d+) kcal/)[1]);
    await vu('Déjeuner', { exact: true }).click();
    const midiPrevu = Number((await vu(/Au déjeuner, vise environ/).textContent()).match(/(\d+) kcal/)[1]);
    assert.ok(dinerPrevu > 1300 && midiPrevu < base * 0.6, `${dinerPrevu} / ${midiPrevu}`);
    await aller(2);
    await vu(/^Gros repas hier soir : 150 kcal de moins aujourd’hui/).waitFor();
    assert.equal(await total(), base - 150);
    await photo('gros-repas-05-lendemain');
    // Arrêter : l'objectif habituel revient, hier garde le sien.
    await vu(/^Gros repas hier soir/).click();
    await page.getByRole('button', { name: 'Arrêter : hier soir' }).click();
    await dialogue.getByText('Arrêter', { exact: true }).click();
    await page.getByRole('button', { name: 'Fermer la fenêtre' }).click();
    await vu('Gros repas prévu ? Prépare ta semaine').waitFor();
    assert.equal(await total(), base);
    await page.getByLabel('Jour précédent').click();
    assert.equal(await total(), base + 900);
    return { ctx, erreurs };
  },
  async 'Repas : recettes maison (créer, noter une part, au poids, modifier, supprimer)'() {
    const { ctx, page, erreurs, photo, dialogue } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    const donnees = () => page.evaluate(() => JSON.parse(localStorage.getItem('appli-minceur/v1')));
    await page.goto(`${URL_APPLI}repas`);
    await vu('Dîner', { exact: true }).click();
    await vu('Aliments', { exact: true }).click();
    await vu('Compose ton assiette').waitFor();
    // Pas encore validée : absente de la version de tout le monde.
    if (process.env.APPLI_ESSAI !== '1') {
      assert.equal(await page.getByText('Mes recettes maison').count(), 0);
      return { ctx, erreurs };
    }
    // Un produit déjà scanné sert d'ingrédient.
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      const produit = { code: '1', nom: 'Épices chili', marque: 'Test', image: null, kcal100g: 300, proteines100g: 10, glucides100g: 40, lipides100g: 10, sucres100g: null, sel100g: null, graissesSaturees100g: null, portionG: null, portionTexte: null, nutriScore: null, nova: null, additifs: [], niveaux: {}, bio: false, liquide: false, allergenes: [], traces: [], ingredients: '', vegetarien: null };
      d.produitsScannes = [{ produit, grammes: 20 }];
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
    });
    await page.reload();
    await vu('Dîner', { exact: true }).click();
    await vu('Aliments', { exact: true }).click();
    await page.waitForTimeout(400);
    await photo('recettes-01-vide');
    await vu('+ Créer une recette').click();
    await vu('Enregistrer la recette').click();
    await vu('Donne un nom à ta recette.').waitFor();
    await page.getByLabel('Nom du plat').fill('Chili maison');
    const chercher = page.getByLabel('Chercher un aliment').last();
    for (const [mot, nom] of [['boeuf hache 5', 'Bœuf haché 5 % cru'], ['haricots rouges', 'Haricots rouges cuits'], ['tomates conc', 'Tomates concassées en boîte'], ['epices', 'Épices chili (Test)']]) {
      await chercher.fill(mot);
      await page.getByLabel(`Ajouter ${nom}`).click();
    }
    // Clavier ouvert (écran réduit) et 4 ingrédients déjà choisis : le résultat reste visible au-dessus du bouton.
    const taille = page.viewportSize();
    await page.setViewportSize({ width: taille.width, height: 480 });
    await chercher.fill('riz');
    await page.waitForTimeout(600);
    const [riz, bouton] = await Promise.all([page.getByLabel('Ajouter Riz blanc cuit').last().boundingBox(), vu('Enregistrer la recette').boundingBox()]);
    assert.ok(riz.y > 0 && riz.y + riz.height < bouton.y, `Résultat caché par le bas de la fenêtre : ${riz.y} / ${bouton.y}`);
    await chercher.fill('');
    await page.setViewportSize(taille);
    // Toucher un poids le sélectionne : taper le remplace.
    await page.getByLabel('Grammes de Bœuf haché 5 % cru').click();
    await page.waitForTimeout(200);
    await page.keyboard.type('500');
    await page.getByLabel('Grammes de Haricots rouges cuits').fill('400');
    // 625 + 460 + 100 + 60 = 1 245 kcal, en 4 parts.
    await vu('1 part = 311 kcal').waitFor();
    await page.waitForTimeout(400);
    await photo('recettes-02-creer');
    assert.ok(await vu('Enregistrer la recette').boundingBox().then((b) => b.y + b.height < 740), 'Enregistrer doit être visible sans défiler');
    // Fermer sans enregistrer prévient, et ne perd rien si on continue.
    await page.getByLabel('Fermer la fenêtre').click();
    await dialogue.getByRole('button', { name: 'Continuer la recette' }).click();
    await vu('Enregistrer la recette').click();
    await vu('311 kcal la part · 4 parts').waitFor();
    // Une part et demie au dîner.
    await page.getByRole('button', { name: 'Manger Chili maison' }).click();
    await vu('1,5', { exact: true }).click();
    await page.waitForTimeout(400);
    await photo('recettes-03-part');
    await vu('Ajouter 467 kcal').click();
    await vu(/^✓ Ajouté : Chili maison \(×1,5\)/).waitFor();
    // Plat cuit pesé : 1 000 g, donc 200 g = 249 kcal.
    await page.getByRole('button', { name: 'Modifier la recette Chili maison' }).click();
    await page.getByLabel('Poids du plat cuit').fill('1000');
    await vu('Enregistrer la recette').click();
    await page.reload();
    await vu('Dîner', { exact: true }).click();
    await vu('Aliments', { exact: true }).click();
    await page.getByRole('button', { name: 'Manger Chili maison' }).click();
    await vu('Au poids', { exact: true }).click();
    assert.equal(await page.getByLabel('Poids dans ton assiette').inputValue(), '250');
    await page.getByLabel('Poids dans ton assiette').fill('200');
    await vu('Ajouter 249 kcal').click();
    await vu(/^✓ Ajouté : Chili maison 200 g/).waitFor();
    await page.waitForTimeout(400);
    await photo('recettes-04-liste');
    const d = await donnees();
    assert.deepEqual(d.repas.slice(1).map((r) => [r.nom, r.moment, r.kcal]), [['Chili maison (×1,5)', 'diner', 467], ['Chili maison 200 g', 'diner', 249]]);
    assert.deepEqual(d.recettesMaison.map((r) => [r.nom, r.parts, r.poidsCuitG, r.ingredients.length]), [['Chili maison', 4, 1000, 4]]);
    // Supprimer, puis annuler ; les repas notés restent.
    await page.getByRole('button', { name: 'Modifier la recette Chili maison' }).click();
    await vu('Supprimer cette recette').click();
    await page.getByRole('button', { name: 'Manger Chili maison' }).waitFor({ state: 'detached' });
    await vu('Annuler', { exact: true }).click();
    await page.getByRole('button', { name: 'Manger Chili maison' }).waitFor();
    assert.equal((await donnees()).repas.length, 3);
    const large = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(large <= 0, `Recettes déborde de ${large} px`);
    return { ctx, erreurs };
  },
  async 'Photo d’un repas : part mangée, grammes, aliment oublié ; restaurant retenu'() {
    const { ctx, page, erreurs, photo } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    const plat = { nom: 'Pâtes', grammes: 200, grammesMin: 190, grammesMax: 210, cuisson: 'cuites', kcal100g: 140, proteines100g: 5, lipides100g: 1, glucides100g: 27, confiance: 0.9 };
    await page.goto(`${URL_APPLI}profil`);
    await page.getByPlaceholder('AIza...').fill('AIzaFAUSSE-CLE-DE-TEST');
    await page.getByText('3. Tester et enregistrer', { exact: true }).click();
    await page.getByText('Clé valide et enregistrée').waitFor();
    let texte = JSON.stringify({ aliments: [plat], questions: [], remarque: '' });
    await ctx.route(/generativelanguage\.googleapis\.com/, (route) =>
      route.request().method() === 'OPTIONS'
        ? route.fulfill({ status: 200, headers: cors })
        : route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: texte }] }, finishReason: 'STOP' }] }) }));
    await page.goto(`${URL_APPLI}repas`);
    await choisirPhoto(page, () => vu('Galerie', { exact: true }).click(), await grandePhoto(page));
    const attendu = 376;
    await page.getByLabel('Grammes de Pâtes').fill('');
    await page.getByLabel('Grammes de Pâtes').fill('300');
    // Aller voir un autre onglet ne perd pas l'analyse.
    await vu('Aliments', { exact: true }).click();
    await vu('Compose ton assiette').waitFor();
    await vu('Photo', { exact: true }).click();
    assert.equal(await page.getByLabel('Grammes de Pâtes').inputValue(), '300');
    await vu('+ Ajouter un aliment oublié').click();
    await page.getByLabel('Chercher un aliment').fill('parmesan');
    await page.getByLabel('Ajouter Parmesan').click();
    // Absent de la liste : l'IA l'estime, les grammes corrigés ne bougent pas.
    texte = JSON.stringify({ aliments: [{ ...plat, nom: 'Tiramisu', grammes: 100, grammesMin: 90, grammesMax: 110, kcal100g: 300 }], questions: [], remarque: '' });
    await vu('+ Ajouter un aliment oublié').click();
    await page.getByLabel('Chercher un aliment').fill('tiramisu');
    await vu('Demander à l’IA : tiramisu').click();
    await vu('Tiramisu', { exact: true }).waitFor();
    assert.equal(await page.getByLabel('Grammes de Pâtes').inputValue(), '300');
    await vu('Moitié', { exact: true }).click();
    await vu('Moitié de 752 kcal').waitFor(); // 300 × 1,4 + 8 × 4 + 300
    const large = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(large <= 0, `Estimation déborde de ${large} px`);
    await vu(`Ajouter ${attendu} kcal`).scrollIntoViewIfNeeded();
    await photo('repas-07-photo-part');
    await vu(`Ajouter ${attendu} kcal`).click();
    await page.waitForFunction((k) => JSON.parse(localStorage.getItem('appli-minceur/v1')).repas.at(-1).kcal === k, attendu);
    // Rien de reconnu : on peut quand même ajouter un aliment.
    texte = JSON.stringify({ aliments: [], questions: [], remarque: 'Je ne vois pas de nourriture.' });
    await choisirPhoto(page, () => vu('Galerie', { exact: true }).click(), await grandePhoto(page));
    await vu('Je ne vois pas de nourriture.').waitFor();
    await vu('+ Ajouter un aliment oublié').click();
    await page.getByLabel('Chercher un aliment').fill('banane');
    await page.getByLabel('Ajouter Banane').click();
    await vu('Ajouter 108 kcal').waitFor();
    await vu('Annuler', { exact: true }).click();
    // Restaurant : le nom tapé est proposé la fois suivante.
    texte = JSON.stringify({ resume: 'Prends la salade.', plats: [{ nom: 'Salade', categorie: 'conseille', kcal: 400, kcalMin: 350, kcalMax: 450, proteinesG: 30, glucidesG: 10, lipidesG: 20, pourquoi: '', astuce: '' }] });
    await vu(/^Au restaurant/).click();
    await page.getByPlaceholder(/Chez Paulette/).fill('Chez Mario');
    await vu('Conseille-moi').click();
    await vu('Prends la salade.').waitFor();
    await vu('Autre restaurant').click();
    await vu('TES DERNIERS RESTAURANTS').waitFor();
    await vu('Chez Mario').click();
    assert.equal(await page.getByPlaceholder(/Chez Paulette/).inputValue(), 'Chez Mario');
    await page.waitForTimeout(400);
    await photo('repas-08-restaurants');
    return { ctx, erreurs };
  },
  async 'Modifier un repas : le nouveau nom recalcule les valeurs ; repas habituels du Profil'() {
    const { ctx, page, erreurs, photo } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    const case_ = (nom) => page.getByLabel(nom, { exact: true });
    await page.goto(`${URL_APPLI}profil`);
    await page.getByPlaceholder('AIza...').fill('AIzaFAUSSE-CLE-DE-TEST');
    await page.getByText('3. Tester et enregistrer', { exact: true }).click();
    await page.getByText('Clé valide et enregistrée').waitFor();
    // Repas habituels : rien d'imposé, on choisit déjeuner et dîner.
    await vu(/Rien de choisi : l’appli compte sur un déjeuner et un dîner/).waitFor();
    await page.getByLabel('Déjeuner : repas habituel', { exact: true }).click();
    await page.getByLabel('Dîner : repas habituel').click();
    await page.getByLabel('Dîner : repas habituel').scrollIntoViewIfNeeded();
    await photo('repas-10-habituels');
    page.on('dialog', (d) => d.accept());
    await vu('Enregistrer', { exact: true }).click();
    await page.waitForFunction(() => String(JSON.parse(localStorage.getItem('appli-minceur/v1')).profil.repasHabituels) === 'dejeuner,diner');

    let reponse = { aliments: [{ nom: 'Lasagnes', grammes: 400, grammesMin: 380, grammesMax: 420, cuisson: '', kcal100g: 150, proteines100g: 8, lipides100g: 7, glucides100g: 14, confiance: 0.9 }], questions: [], remarque: '' };
    let echec = false;
    let appels = 0;
    await ctx.route(/generativelanguage\.googleapis\.com/, async (route) => {
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors });
      appels++;
      if (echec) return route.fulfill({ status: 400, headers: cors, contentType: 'application/json', body: JSON.stringify({ error: { code: 400, message: 'non' } }) });
      await new Promise((r) => setTimeout(r, 600));
      return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify(reponse) }] }, finishReason: 'STOP' }] }) });
    });
    const repas = () => page.evaluate(() => JSON.parse(localStorage.getItem('appli-minceur/v1')).repas.map((r) => [r.nom, r.kcal, r.proteinesG]));
    await page.goto(`${URL_APPLI}repas`);
    await page.getByText('Poulet riz', { exact: true }).last().click();
    const nom = case_('ALIMENT OU PLAT');
    await nom.fill('Lasagnes');
    // Un seul appui sur Enregistrer montre d'abord les nouvelles valeurs, sans rien noter.
    await vu('Enregistrer', { exact: true }).click();
    await vu(/Je recalcule les valeurs/).waitFor();
    await vu(/Les autres valeurs ont suivi : 620 → 600 kcal/).waitFor();
    assert.equal(await case_('PROT. (G)').inputValue(), '32');
    assert.deepEqual(await repas(), [['Poulet riz', 620, 45]]);
    // Une case tapée à la main reste, même si le nom change encore.
    await case_('PROT. (G)').fill('40');
    assert.equal(await case_('KCAL').inputValue(), '632');
    await page.waitForTimeout(300);
    await photo('repas-09-valeurs-suivent');
    await nom.fill('Riz blanc cuit 200 g');
    await case_('LIP. (G)').focus();
    assert.equal(await case_('PROT. (G)').inputValue(), '40');
    assert.equal(appels, 1, 'un aliment connu ne demande pas l’IA');
    // Tout remettre.
    await vu('Remettre comme avant').click();
    assert.equal(await nom.inputValue(), 'Poulet riz');
    assert.equal(await case_('KCAL').inputValue(), '620');
    // IA en panne : on peut quand même enregistrer.
    echec = true;
    await nom.fill('Plat inconnu');
    await vu('Enregistrer', { exact: true }).click();
    await vu(/Les valeurs n’ont pas changé/).waitFor({ timeout: 20000 });
    await vu('Enregistrer', { exact: true }).click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('appli-minceur/v1')).repas[0].nom === 'Plat inconnu');
    assert.deepEqual(await repas(), [['Plat inconnu', 620, 45]]);
    return { ctx, erreurs };
  },
  async 'Scanner : allergies du profil, produit gardé, utilisable sans réseau'() {
    const { ctx, page, erreurs, photo } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    const adresse = /openfoodfacts\.org\/api/;
    await ctx.route(adresse, (route) =>
      route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ status: 1, product: { product_name_fr: 'Nutella', brands: 'Ferrero', nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9 }, nutriscore_grade: 'e', nova_group: 4, additives_tags: ['en:e322'], allergens_tags: ['en:milk', 'en:nuts', 'en:soybeans'], ingredients_text_fr: 'Sucre, huile de palme, noisettes, lait écrémé en poudre', serving_quantity: 15, serving_size: '15 g' } }) }));
    await page.goto(URL_APPLI);
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      d.profil.regime = 'Allergie aux noisettes et aux œufs';
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
    });
    await page.goto(`${URL_APPLI}repas?mode=scan&t=1`);
    await page.getByPlaceholder('3017620422003').fill('3017620422003');
    await vu('OK', { exact: true }).click();
    await vu(/Contient : fruits à coque/).waitFor();
    await vu('Pas trouvé dans la fiche : œuf').waitFor();
    await vu(/Contient :/).scrollIntoViewIfNeeded();
    await photo('repas-09-allergies');
    await vu(/^2 portions/).click();
    await vu(/^Il te restera/).waitFor();
    await vu('Ajouter au repas').click();
    // Relance sans réseau : la fiche gardée s'ouvre avec la dernière quantité.
    await ctx.unroute(adresse);
    await ctx.route(adresse, (route) => route.abort());
    await page.reload();
    await page.getByLabel('Revoir Nutella').waitFor();
    await page.getByLabel('Revoir Nutella').scrollIntoViewIfNeeded();
    await photo('repas-10-deja-scannes');
    await page.getByPlaceholder('3017620422003').fill('3017620422003');
    await vu('OK', { exact: true }).click();
    await vu('KCAL POUR 30 G').waitFor();
    return { ctx, erreurs };
  },
  async 'Clé Gemini gardée, coach avec photo de 24 Mpx'() {
    const { ctx, page, erreurs, dialogue, photo, onglet } = await iphone();
    await page.goto(`${URL_APPLI}profil`);
    await page.getByPlaceholder('AIza...').fill('AIzaFAUSSE-CLE-DE-TEST');
    await page.getByText('3. Tester et enregistrer', { exact: true }).click();
    await page.getByText('Clé valide et enregistrée').waitFor();
    await page.reload();
    await page.getByText('✓ Une clé est enregistrée').waitFor();
    await onglet('Coach');
    const gros = await grandePhoto(page);
    await page.getByText('📷').filter({ visible: true }).last().click();
    await dialogue.waitFor();
    await photo('06-coach-photo');
    await choisirPhoto(page, () => dialogue.getByRole('button', { name: 'Choisir dans la galerie' }).click(), gros);
    await page.getByText('Photo jointe').waitFor();
    const [q] = await Promise.all([page.waitForRequest((r) => /googleapis/.test(r.url()) && r.method() === 'POST'), page.getByText('➤').click()]);
    const image = JSON.stringify(q.postDataJSON()).match(/"data":"([^"]+)"/)[1];
    const taille = await page.evaluate(async (b) => { const i = new Image(); i.src = `data:image/jpeg;base64,${b}`; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, image);
    assert.deepEqual(taille, [1024, 1365]);
    await page.getByText('omelette aux légumes').first().waitFor();
    await photo('07-coach');
    assert.ok((await page.evaluate(() => localStorage.getItem('appli-minceur/coach-v1').length)) < 5000, 'la photo ne doit pas remplir le stockage');
    return { ctx, erreurs };
  },
  async 'Coach : copier, ajouter les kcal au journal, annuler, question rapide'() {
    const { ctx, page, erreurs, photo, onglet } = await iphone();
    await page.goto(`${URL_APPLI}profil`);
    await page.getByPlaceholder('AIza...').fill('AIzaFAUSSE-CLE-DE-TEST');
    await page.getByText('3. Tester et enregistrer', { exact: true }).click();
    await page.getByText('Clé valide et enregistrée').waitFor();
    const journal = () => page.evaluate(() => JSON.parse(localStorage.getItem('appli-minceur/v1')).repas.filter((r) => r.id !== 'r1'));
    const reste = async () => Number((await page.getByText(/^il te reste \d+ kcal$/i).filter({ visible: true }).first().textContent()).match(/\d+/)[0]);
    await onglet('Coach');
    const avant = await reste();
    await page.waitForTimeout(400);
    await photo('11-coach-vide');
    await page.getByPlaceholder('Écris au coach…').fill('Je mange quoi ?');
    await page.getByText('➤').click();
    await page.getByText('📋 Copier').waitFor();
    assert.equal(await page.getByText(/REPAS\||SUITE\||\*\*/).count(), 0);
    // La conversation suit la réponse jusqu'aux questions rapides, tout en bas.
    await page.waitForTimeout(800);
    const bas = await page.getByText('Une idée sans œufs ?').boundingBox();
    const champ = await page.getByPlaceholder('Écris au coach…').boundingBox();
    assert.ok(bas.y + bas.height <= champ.y, 'questions rapides cachées sous la zone de texte');
    await photo('12-coach-reponse');

    await page.getByText('📋 Copier').click();
    await page.getByText('✓ Copié').waitFor();
    const copie = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(copie, /omelette aux légumes, environ 400 kcal/);
    assert.doesNotMatch(copie, /\[\[|\*\*/);

    await page.getByLabel('Ajouter Omelette aux légumes au journal').click();
    await page.getByText('Ajouter à mon journal').waitFor();
    await page.getByText('1,5', { exact: true }).click();
    await page.getByText(`Il te restera ${avant - 600} kcal`).waitFor();
    await photo('13-coach-ajouter');
    await page.getByText('Ajouter 600 kcal').click();
    await page.getByText('✓ 600 kcal au dîner').waitFor();
    assert.deepEqual((await journal()).map(({ nom, moment, kcal, proteinesG }) => ({ nom, moment, kcal, proteinesG })), [{ nom: 'Omelette aux légumes (×1,5)', moment: 'diner', kcal: 600, proteinesG: 42 }]);
    assert.equal(await reste(), avant - 600);
    await photo('14-coach-ajoute');

    // L'ajout est retenu après relance : pas de double comptage.
    await page.reload();
    await page.getByLabel('Annuler l’ajout de Omelette aux légumes').click();
    await page.getByLabel('Ajouter Omelette aux légumes au journal').waitFor();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('appli-minceur/v1')).repas.length === 1);
    assert.equal(await reste(), avant);

    // Une question rapide part avec l'historique et garde le brouillon en cours.
    await page.getByPlaceholder('Écris au coach…').fill('brouillon');
    const [q] = await Promise.all([page.waitForRequest((r) => /googleapis/.test(r.url()) && r.method() === 'POST'), page.getByText('Oui, donne-moi la recette').click()]);
    assert.match(JSON.stringify(q.postDataJSON()), /semaine 1 sur 12/);
    const envoi = q.postDataJSON().contents;
    assert.equal(envoi.at(-1).parts[0].text, 'Oui, donne-moi la recette');
    assert.match(envoi.at(-2).parts[0].text, /\[\[REPAS\|Omelette aux légumes\|diner\|400/);
    await page.getByText('📋 Copier').nth(1).waitFor();
    assert.equal(await page.getByPlaceholder('Écris au coach…').inputValue(), 'brouillon');
    return { ctx, erreurs };
  },
  async 'Coach : ton, mémoire, autre réponse, réponses gardées'() {
    const { ctx, page, erreurs, photo, onglet } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    const coach = () => page.evaluate(() => JSON.parse(localStorage.getItem('appli-minceur/v1')).coach);
    await page.goto(`${URL_APPLI}profil`);
    await page.getByPlaceholder('AIza...').fill('AIzaFAUSSE-CLE-DE-TEST');
    await page.getByText('3. Tester et enregistrer', { exact: true }).click();
    await page.getByText('Clé valide et enregistrée').waitFor();
    await onglet('Coach');
    await page.getByRole('button', { name: 'Mon coach' }).click();
    await vu('🎯 Direct').click();
    await page.getByPlaceholder('Ex. j’ai un airfryer').fill('Dîne vers 21 h');
    await page.getByRole('button', { name: 'Retenir', exact: true }).click();
    await vu('• Dîne vers 21 h').waitFor();
    await page.getByRole('button', { name: 'Fermer Mon coach' }).click();
    await page.getByRole('button', { name: 'Fermer Mon coach' }).waitFor({ state: 'detached' });

    // Ce que dit la personne est retenu, montré, et peut être oublié.
    await page.getByPlaceholder('Écris au coach…').fill('J’ai un airfryer et je n’aime pas le poisson');
    const [q1] = await Promise.all([page.waitForRequest((r) => /googleapis/.test(r.url()) && r.method() === 'POST'), page.getByText('➤').click()]);
    assert.match(JSON.stringify(q1.postDataJSON()), /Ton : direct.*Dîne vers 21 h/s);
    await vu('🧠 Retenu : A un airfryer').waitFor();
    assert.equal(await page.getByText(/RETENIR/).count(), 0);
    await photo('30-coach-memoire');
    await page.getByRole('button', { name: 'Oublier A un airfryer' }).click();
    assert.deepEqual((await coach()).souvenirs, ['Dîne vers 21 h', 'N’aime pas le poisson']);

    // Une nouvelle question connaît le refus ; « Autre réponse » remplace la dernière.
    await page.getByPlaceholder('Écris au coach…').fill('Je mange quoi ?');
    const [q2] = await Promise.all([page.waitForRequest((r) => /googleapis/.test(r.url()) && r.method() === 'POST'), page.getByText('➤').click()]);
    assert.match(q2.postDataJSON().system_instruction.parts[0].text, /Régime \/ allergies : N’aime pas le poisson/);
    await vu(/omelette aux légumes, environ/).waitFor();
    await page.getByRole('button', { name: 'Autre réponse' }).click();
    await vu(/^Autre idée : une soupe/).waitFor();
    assert.equal(await page.getByText(/omelette aux légumes, environ/).count(), 0);
    await page.getByText('📌 Garder').last().click();
    await vu('✓ Gardée').waitFor();
    await page.waitForTimeout(500);
    await photo('31-coach-autre-reponse');
    await page.reload();
    await page.getByRole('button', { name: 'Mon coach' }).click();
    await page.getByText(/^Autre idée : une soupe/).last().waitFor();
    await page.waitForTimeout(500);
    await photo('32-mon-coach');
    return { ctx, erreurs };
  },
  async 'Menus : réglages, changer, échanger, cuisiner, préférées, noter'() {
    const { ctx, page, erreurs, photo, onglet } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    const lire = (cle) => page.evaluate((c) => JSON.parse(localStorage.getItem(c)), cle);
    const appel = (action) => Promise.all([page.waitForRequest((r) => /googleapis/.test(r.url()) && r.method() === 'POST'), action()]).then(([q]) => q.postDataJSON());
    await page.goto(`${URL_APPLI}profil`);
    await page.getByPlaceholder('AIza...').fill('AIzaFAUSSE-CLE-DE-TEST');
    await page.getByText('3. Tester et enregistrer', { exact: true }).click();
    await page.getByText('Clé valide et enregistrée').waitFor();
    await onglet('Coach');
    await page.getByRole('button', { name: 'Menus de la semaine' }).click();
    await page.getByPlaceholder(/4 œufs/).fill('6 œufs');
    // Comme Roman : ni petit-déj ni collation.
    await page.getByRole('checkbox', { name: 'Petit-déj' }).click();
    await page.getByRole('checkbox', { name: 'Collation' }).click();
    await vu('2', { exact: true }).click();
    await vu('En avance', { exact: true }).click();
    await vu('Petit budget').click();
    // Gardés même sans préparer la semaine.
    await page.reload();
    await page.getByRole('button', { name: 'Menus de la semaine' }).click();
    assert.equal(await page.getByPlaceholder(/4 œufs/).inputValue(), '6 œufs');
    await vu(/^Tu cuisines 2 fois/).waitFor();
    assert.deepEqual((await lire('appli-minceur/v1')).profil.repasHabituels, ['dejeuner', 'diner']);
    await page.waitForTimeout(500);
    await photo('33-menus-reglages');
    const consigne = (await appel(() => vu('Préparer ma semaine').click())).system_instruction.parts[0].text;
    for (const m of [/pour 2 personnes/, /2 fois dans la semaine/, /petit budget/, /Déjà à la maison : 6 œufs/, /dans cet ordre : déjeuner \(environ \d+ kcal\), dîner \(environ \d+ kcal\)\./]) assert.match(consigne, m);
    // Les réglages se retrouvent en haut des menus ; y passer ne perd rien.
    await vu('déjeuner et dîner · 2 personnes · cuisine 2 fois par semaine · petit budget').waitFor();
    await page.getByRole('button', { name: 'Modifier les réglages des menus' }).click();
    await vu('Remplacer mes menus').waitFor();
    await page.waitForTimeout(500);
    await photo('40-menus-modifier-reglages');
    await vu('Garder mes menus actuels').click();
    assert.equal(await page.getByText('PETIT-DÉJ', { exact: true }).count(), 0);
    // Chaque jour atteint l'objectif, le dernier compris.
    await vu('Chili sin carne').waitFor();
    await page.waitForFunction(() => !!localStorage.getItem('appli-minceur/planning-v1'));
    const semaine = await lire('appli-minceur/planning-v1');
    for (const j of semaine.jours) {
      const total = j.repas.reduce((s, x) => s + x.kcal, 0);
      assert.ok(Math.abs(total - semaine.objectifKcal) <= semaine.objectifKcal * 0.03 + 4, `${j.date} : ${total} kcal pour ${semaine.objectifKcal}`);
    }
    await page.getByText(String(Number(semaine.jours[6].date.slice(8))), { exact: true }).last().click();
    await vu('✓ dans ton objectif').waitFor();
    await photo('39-menus-dernier-jour');
    await vu('Auj.').click();

    // Préférée, puis changer avec une raison.
    await vu('Chili sin carne').waitFor();
    await page.getByRole('button', { name: 'Mettre Chili sin carne dans les préférées' }).click();
    await page.getByText('🔄 Changer').last().click();
    await page.getByText('⚡ Plus rapide').scrollIntoViewIfNeeded();
    await photo('34-menus-changer');
    const change = await appel(() => page.getByText('⚡ Plus rapide').click());
    assert.match(change.contents[0].parts[0].text, /10 minutes maximum/);
    await vu('Salade de lentilles et feta').waitFor();
    // Échanger le dîner avec un autre jour.
    await page.getByText('🔄 Changer').last().click();
    await page.getByText(/^⇄ /).first().click();
    await vu('Curry de pois chiches').waitFor();
    // Remettre la recette préférée à la place.
    await page.getByText('🔄 Changer').last().click();
    await page.getByText(/^♥ Chili sin carne/).click();
    await vu('Chili sin carne').waitFor();

    // Mode cuisine avec minuteur.
    // (la recette est restée ouverte depuis le premier changement)
    await vu('INGRÉDIENTS (2 PERSONNES)').waitFor();
    await vu('🍳 Cuisiner pas à pas').click();
    await page.clock.install();
    await vu('Commencer').click();
    await vu('Étape suivante').click();
    await vu('⏱ Lancer 10:00').click();
    await page.clock.runFor(2000);
    await photo('35-mode-cuisine');
    await vu('Étape suivante').click();
    await page.clock.fastForward(600_000);
    await page.clock.runFor(500);
    await vu('⏱ C’est prêt !').waitFor();
    await vu('Terminé, bon appétit !').click();
    await page.clock.runFor(1000);

    // Noté dans le journal, puis annulé.
    await page.getByText('Je mange ça').last().click();
    await vu('✓ Noté dans Repas').waitFor();
    assert.deepEqual((await lire('appli-minceur/v1')).repas.at(-1).nom, 'Chili sin carne');
    await page.getByText('Annuler', { exact: true }).last().click();
    await page.getByText('✓ Noté dans Repas').waitFor({ state: 'detached' });
    assert.equal((await lire('appli-minceur/v1')).repas.length, 1);
    await vu('Préférées', { exact: true }).click();
    await page.clock.runFor(500);
    await photo('36-recettes-preferees');
    const large = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(large <= 0, `Menus déborde de ${large} px`);

    // Courses : ingrédients du plat changé, cases, article perso, partage du reste ; gardé après relance.
    await vu('Courses', { exact: true }).click();
    await vu('PLATS CHANGÉS').waitFor();
    await page.getByPlaceholder(/café, éponges/).fill('Café, éponges');
    await page.getByRole('button', { name: 'Ajouter à la liste' }).click();
    await page.getByRole('checkbox', { name: '14 pommes' }).click();
    await page.getByRole('checkbox', { name: 'Café' }).click();
    await page.clock.runFor(500);
    await photo('37-courses');
    await vu('Partager ce qui reste').click();
    const partage = await page.evaluate(() => window.__partages.at(-1).texte);
    assert.match(partage, /8 tomates[\s\S]*éponges/);
    assert.doesNotMatch(partage, /pommes|Café/);
    await page.reload();
    await page.getByRole('button', { name: 'Liste de courses' }).waitFor();
    await page.clock.runFor(500);
    await photo('38-coach-accueil');
    await page.getByRole('button', { name: 'Liste de courses' }).click();
    await page.getByRole('checkbox', { name: '14 pommes', checked: true }).waitFor();
    // Le coach connaît les menus du jour.
    await page.clock.runFor(1000);
    await page.getByText('✕').filter({ visible: true }).first().click();
    await page.clock.runFor(1000);
    await page.getByPlaceholder('Écris au coach…').fill('Et ce soir ?');
    const q = await appel(() => page.getByText('➤').click());
    assert.match(q.system_instruction.parts[0].text, /dîner : Chili sin carne \(\d+ kcal\)/);
    return { ctx, erreurs };
  },
  async 'Menus : un gros repas prévu met le plat de côté, l’annuler le fait revenir'() {
    const { ctx, page, erreurs, photo, dialogue, onglet } = await iphone();
    const vu = (t, o) => page.getByText(t, o).filter({ visible: true }).first();
    const lire = (cle) => page.evaluate((c) => JSON.parse(localStorage.getItem(c)), cle);
    const appel = (action) => Promise.all([page.waitForRequest((r) => /googleapis/.test(r.url()) && r.method() === 'POST'), action()]).then(([q]) => q.postDataJSON());
    const essai = process.env.APPLI_ESSAI === '1';
    const demain = new Date();
    demain.setDate(demain.getDate() + 1);
    const ouvrirMenus = async () => {
      await onglet('Coach');
      await page.getByRole('button', { name: 'Menus de la semaine' }).click();
      await page.waitForTimeout(500);
    };
    const jourMenu = (n) => page.getByText(String(n), { exact: true }).last().click();
    await page.goto(`${URL_APPLI}profil`);
    await page.getByPlaceholder('AIza...').fill('AIzaFAUSSE-CLE-DE-TEST');
    await page.getByText('3. Tester et enregistrer', { exact: true }).click();
    await page.getByText('Clé valide et enregistrée').waitFor();
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      d.profil.repasHabituels = ['dejeuner', 'diner'];
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
    });
    await page.reload();
    await ouvrirMenus();
    const avant = (await appel(() => vu('Préparer ma semaine').click())).system_instruction.parts[0].text;
    assert.doesNotMatch(avant, /Exceptions/);
    await vu('Chili sin carne').waitFor();
    await page.waitForFunction(() => !!localStorage.getItem('appli-minceur/planning-v1'));
    const base = (await lire('appli-minceur/planning-v1')).objectifKcal;
    const nb = (n) => new RegExp(`/ ${String(n).replace(/(\d)(\d{3})$/, '$1\\s$2')} kcal`);

    // Fête demain soir, annoncée après la préparation des menus.
    await page.evaluate(([date, legers]) => {
      const d = JSON.parse(localStorage.getItem('appli-minceur/v1'));
      d.profil.grosRepas = [{ date, moment: 'diner', extraKcal: 900, parJourKcal: 150, joursLegers: legers }];
      localStorage.setItem('appli-minceur/v1', JSON.stringify(d));
    }, [demain.toLocaleDateString('sv-SE'), [2, 3, 4, 5, 6, 7].map((n) => new Date(demain.getFullYear(), demain.getMonth(), demain.getDate() + n - 1, 12).toLocaleDateString('sv-SE'))]);
    await page.reload();
    await ouvrirMenus();
    await vu(nb(base)).waitFor();
    await jourMenu(demain.getDate());
    // Pas encore validée : la version de tout le monde ne change pas.
    if (!essai) {
      await vu('Curry de pois chiches').waitFor();
      await vu(nb(base)).waitFor();
      assert.equal(await page.getByText(/Gros repas|mis de côté|Rien de prévu/).filter({ visible: true }).count(), 0);
      return { ctx, erreurs };
    }
    await vu('🎉 Gros repas prévu : rien à cuisiner').waitFor();
    await vu(nb(base + 900)).waitFor();
    await vu('✓ dans ton objectif').waitFor();
    await vu(/^« Curry de pois chiches » est mis de côté/).waitFor();
    await photo('menus-gros-repas-01-jour-j');
    // Un jour allégé : les portions s'ajustent à la demande.
    const apres = new Date(demain);
    apres.setDate(apres.getDate() + 1);
    await jourMenu(apres.getDate());
    await vu(nb(base - 150)).waitFor();
    await vu('Jour un peu allégé autour de ton gros repas.').waitFor();
    await photo('menus-gros-repas-02-jour-allege');
    await vu(/^Ajuster les portions à/i).click();
    await page.getByText(/^Ajuster les portions à/i).waitFor({ state: 'detached' });
    const jour2 = (await lire('appli-minceur/planning-v1')).jours[2].repas.reduce((s, r) => s + r.kcal, 0);
    assert.ok(Math.abs(jour2 - (base - 150)) <= 60, `${jour2}`);
    // On ne peut pas envoyer un autre plat le soir de la fête.
    await page.getByText('🔄 Changer').last().click();
    assert.equal(await page.getByText(/^⇄ /).filter({ visible: true }).count(), 5);
    assert.equal((await lire('appli-minceur/planning-v1')).jours[1].repas.length, 2);

    // Nouvelle semaine : l'IA sait que demain soir est pris.
    await vu('Préparer une nouvelle semaine').click();
    await vu(/Gros repas demain soir : environ .* rien à cuisiner/).scrollIntoViewIfNeeded();
    await photo('menus-gros-repas-03-preparation');
    const consigne = (await appel(() => vu('Remplacer mes menus').click())).system_instruction.parts[0].text;
    assert.match(consigne, /Exceptions, .*pour le dîner, ne le prévois pas/);
    await vu('Chili sin carne').waitFor();
    await jourMenu(demain.getDate());
    await vu('🎉 Gros repas prévu : rien à cuisiner').waitFor();
    assert.equal(await page.getByText(/est mis de côté/).filter({ visible: true }).count(), 0);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('appli-minceur/planning-v1')).jours[1].repas.length === 1);

    // Fête annulée : le dîner manque, le coach en propose un.
    await page.getByText('✕').filter({ visible: true }).first().click();
    await onglet('Repas');
    await vu(/^Gros repas demain soir/).click();
    await page.getByRole('button', { name: 'Annuler : demain soir' }).click();
    await dialogue.getByText('Oui, annuler', { exact: true }).click();
    await page.getByRole('button', { name: 'Fermer la fenêtre' }).click();
    await ouvrirMenus();
    await jourMenu(demain.getDate());
    await vu(/^Rien de prévu\. Il reste environ/).waitFor();
    assert.equal(await page.getByText(/^Ajuster les/i).filter({ visible: true }).count(), 0);
    await photo('menus-gros-repas-04-annule');
    const demande = (await appel(() => vu('Demander un plat au coach').click())).contents[0].parts[0].text;
    assert.match(demande, /^Propose un dîner pour /);
    await vu('Salade de lentilles et feta').waitFor();
    await vu(nb(base)).waitFor();
    await vu('✓ dans ton objectif').waitFor();
    const large = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(large <= 0, `Menus déborde de ${large} px`);
    return { ctx, erreurs };
  },
  async 'Scanner : code-barres lu par la caméra, sans serveur tiers'() {
    const { ctx, page, erreurs, photo } = await iphone();
    const demandes = [];
    page.on('request', (r) => demandes.push(r.url()));
    await page.goto(`${URL_APPLI}repas?mode=scanner`);
    const bouton = page.getByText('📷 Scanner le code-barres');
    if (!(await bouton.isVisible().catch(() => false))) await page.getByText(/Scanner/).filter({ visible: true }).first().click();
    await bouton.click();
    await page.getByText('Nutella').waitFor();
    await photo('08-scanner');
    assert.ok(demandes.some((u) => u.endsWith('/app/zxing_reader.wasm')));
    assert.ok(!demandes.some((u) => /jsdelivr/.test(u)));
    return { ctx, erreurs };
  },
  async 'Photos de progression : gardées hors du stockage des repas'() {
    const { ctx, page, erreurs, photo } = await iphone();
    await page.goto(URL_APPLI);
    await page.getByText(/Photos/).first().click();
    const gros = await grandePhoto(page);
    await choisirPhoto(page, () => page.getByText('📸 Prendre').click(), gros);
    await page.getByText(/^(Enregistrer|Garder|Ajouter)/).filter({ visible: true }).last().click();
    await page.waitForFunction(() => new Promise((ok) => {
      const o = indexedDB.open('appli-minceur', 1);
      o.onsuccess = () => {
        const g = o.result.transaction('album').objectStore('album').get('appli-minceur/photos-progression/v1');
        g.onsuccess = () => { o.result.close(); ok(!!g.result && JSON.parse(g.result).photos.length === 1); };
      };
    }));
    await photo('09-photos');
    await page.reload();
    await page.getByText('Salut Alex').waitFor();
    await page.getByText('1 photo').first().waitFor();
    assert.equal(await page.evaluate(() => Object.keys(localStorage).filter((k) => /photos/.test(k)).length), 0);
    return { ctx, erreurs };
  },
  async 'Sauvegarde : partage, annulation, restauration'() {
    const { ctx, page, erreurs } = await iphone();
    await page.goto(`${URL_APPLI}profil`);
    await page.evaluate(() => { window.__annulerPartage = true; });
    await page.getByText('Sauvegarder mes données').click();
    await page.waitForFunction(() => window.__partages.length === 1);
    await page.getByText('Aucune sauvegarde pour l’instant').waitFor();
    await page.evaluate(() => { window.__annulerPartage = false; });
    await page.getByText('Sauvegarder mes données').click();
    await page.getByText('Sauvegarde prête ✓').waitFor();
    const { fichier, contenu } = await page.evaluate(() => window.__partages[1]);
    assert.match(fichier, /\.json$/);
    const [sel] = await Promise.all([page.waitForEvent('filechooser'), page.getByText('Restaurer une sauvegarde').filter({ visible: true }).last().click()]);
    await sel.setFiles({ name: fichier, mimeType: 'application/json', buffer: Buffer.from(contenu) });
    await page.getByText('Oui, restaurer').click();
    await page.getByText('Données restaurées ✓').waitFor();
    return { ctx, erreurs };
  },
  async 'Hors connexion et mise à jour en un appui'() {
    const { ctx, page, erreurs, photo, onglet } = await iphone({ sw: 'allow' });
    await page.goto(URL_APPLI);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await ctx.setOffline(true);
    await page.goto(`${URL_APPLI}profil`);
    await page.getByText('Prénom (facultatif)').waitFor();
    await onglet('Sport');
    await page.getByText('Semaine').filter({ visible: true }).first().waitFor();
    await ctx.setOffline(false);
    await onglet("Aujourd'hui");
    assert.equal(await page.getByText('Nouveautés prêtes').count(), 0);
    swSuffixe = 'nouveau';
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.getByText('Nouveautés prêtes').waitFor();
    await photo('10-nouveautes');
    await Promise.all([page.waitForEvent('load'), page.getByText('Appliquer', { exact: true }).click()]);
    await page.getByText('Salut Alex').waitFor();
    assert.equal(await page.getByText('Nouveautés prêtes').count(), 0);
    assert.deepEqual(await page.evaluate(async () => (await caches.keys()).filter((k) => !k.endsWith('nouveau'))), []);
    return { ctx, erreurs };
  },
};

let rates = 0;
// Un seul parcours : FILTRE="Hors connexion" node qa/web/test-iphone.mjs
const file = Object.entries(tests).filter(([nom]) => nom.includes(process.env.FILTRE ?? ''));
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let t = file.shift(); t; t = file.shift()) {
    try {
      const { ctx, erreurs } = await t[1]();
      await ctx.close();
      assert.deepEqual(erreurs, []);
      console.log(`✓ ${t[0]}`);
    } catch (e) {
      rates++;
      console.log(`✗ ${t[0]}\n${String(e.stack ?? e).split('\n').slice(0, 14).join('\n')}`);
    }
  }
}));
await navigateur.close();
serveur.close();
process.exit(rates ? 1 : 0);
