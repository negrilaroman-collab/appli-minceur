// Construit la version iPhone (appli web installable depuis Safari) dans un dossier.
// Utilisation : node scripts/construire-web.mjs [dossier]   (par défaut dist/app)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const racine = path.resolve(import.meta.dirname, '..');
const sortie = path.resolve(racine, process.argv[2] ?? 'dist/app');
const dans = (...p) => path.join(sortie, ...p);
const require = createRequire(import.meta.url);

const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: racine, encoding: 'utf8' }).trim();
rmSync(sortie, { recursive: true, force: true });
execFileSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', sortie], {
  cwd: racine,
  stdio: 'inherit',
  env: { ...process.env, APPLI_WEB: commit },
});

cpSync(path.join(racine, 'web/icones'), dans('icones'), { recursive: true });
cpSync(path.join(racine, 'web/manifest.json'), dans('manifest.json'));
// Lecteur de codes-barres : la version exacte utilisée par barcode-detector.
const zxing = createRequire(require.resolve('barcode-detector')).resolve('zxing-wasm/reader/zxing_reader.wasm');
cpSync(zxing, dans('zxing_reader.wasm'));

const base = '/appli-minceur/app/';
let html = readFileSync(dans('index.html'), 'utf8');
const remplacer = (motif, par) => {
  if (!motif.test(html)) throw new Error(`index.html a changé de forme, introuvable : ${motif}`);
  html = html.replace(motif, () => par);
};
remplacer(/<html[^>]*>/, '<html lang="fr">');
// maximum-scale : évite que Safari zoome tout seul quand on touche un champ.
remplacer(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" />');
remplacer(
  /<\/head>/,
  `<meta name="robots" content="noindex" />
<meta name="theme-color" content="#0A0B0D" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-title" content="Minceur" />
<meta name="apple-mobile-web-app-status-bar-style" content="black" />
<link rel="manifest" href="${base}manifest.json" />
<link rel="apple-touch-icon" href="${base}icones/apple-touch-icon.png" />
<style>html,body{background:#0A0B0D;overscroll-behavior:none;-webkit-text-size-adjust:100%}*{-webkit-tap-highlight-color:transparent}</style>
<script>if('serviceWorker' in navigator)navigator.serviceWorker.register('${base}sw.js',{scope:'${base}'}).catch(function(){});</script>
</head>`,
);
writeFileSync(dans('index.html'), html);
// GitHub Pages ne connaît que les fichiers : sans ces copies, recharger /app/profil donnerait une erreur 404.
for (const f of readdirSync(path.join(racine, 'src/app'))) {
  const page = f.replace(/\.tsx$/, '');
  if (f.endsWith('.tsx') && page !== 'index' && !page.startsWith('_')) writeFileSync(dans(`${page}.html`), html);
}

const fichiers = readdirSync(sortie, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile())
  .map((d) => path.relative(sortie, path.join(d.parentPath, d.name)).split(path.sep).join('/'))
  .filter((f) => f !== 'metadata.json' && !(f.endsWith('.html') && f !== 'index.html'))
  .sort();
const empreinte = createHash('sha256');
for (const f of fichiers) empreinte.update(f).update(readFileSync(dans(f)));
const version = empreinte.digest('hex').slice(0, 12);
const liste = fichiers.map((f) => (f === 'index.html' ? './' : encodeURI(f)));
const sw = readFileSync(path.join(racine, 'web/sw.js'), 'utf8').replace('__VERSION__', () => version).replace('__FICHIERS__', () => JSON.stringify(liste));
if (/__(VERSION|FICHIERS)__/.test(sw)) throw new Error('web/sw.js : chaque repère ne doit apparaître qu’une fois');
writeFileSync(dans('sw.js'), sw);
console.log(`Version iPhone prête : ${sortie} (${fichiers.length} fichiers, version ${version})`);
