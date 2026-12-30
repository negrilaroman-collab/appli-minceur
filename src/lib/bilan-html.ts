// Page du bilan PDF (30 jours), à montrer à un médecin, un coach ou à garder. Sans React, pour pouvoir la tester.
import { depenseTotale, objectifMacros, sansGrosRepas } from './nutrition.ts';
import type { Donnees } from './donnees.ts';
import { datesSeances, lundiDe } from './journal-sport.ts';
import { ZONES, joursNotes, objectifDuJour, signe, statsSemaine, virgule } from './progres.ts';
import { decalerJour } from './suivi.ts';

export const JOURS_BILAN = 30;

const propre = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const jjmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const jjmmaaaa = (iso: string) => `${jjmm(iso)}/${iso.slice(0, 4)}`;

function courbe(pesees: { date: string; poidsKg: number }[], debut: string): string {
  if (pesees.length < 2) return '<p class="gris">Pas assez de pesées pour tracer une courbe.</p>';
  const [L, H, G, B] = [640, 200, 46, 24];
  const kg = pesees.map((p) => p.poidsKg);
  const [min, max] = [Math.floor(Math.min(...kg) - 0.5), Math.ceil(Math.max(...kg) + 0.5)];
  const rang = (d: string) => (Date.parse(d) - Date.parse(debut)) / 86_400_000;
  const x = (d: string) => G + (rang(d) / (JOURS_BILAN - 1)) * (L - G - 10);
  const y = (v: number) => 10 + ((max - v) / (max - min)) * (H - B - 10);
  const points = pesees.map((p) => `${x(p.date).toFixed(1)},${y(p.poidsKg).toFixed(1)}`);
  const reperes = [min, (min + max) / 2, max];
  return `<svg viewBox="0 0 ${L} ${H}" width="100%">
${reperes.map((v) => `<line x1="${G}" x2="${L}" y1="${y(v)}" y2="${y(v)}" stroke="#dde1e7"/><text x="${G - 6}" y="${y(v) + 4}" text-anchor="end">${virgule(v)}</text>`).join('')}
<polyline points="${points.join(' ')}" fill="none" stroke="#3E9B0F" stroke-width="2"/>
${pesees.map((p) => `<circle cx="${x(p.date).toFixed(1)}" cy="${y(p.poidsKg).toFixed(1)}" r="3" fill="#3E9B0F"/>`).join('')}
<text x="${G}" y="${H - 4}">${jjmm(debut)}</text><text x="${L}" y="${H - 4}" text-anchor="end">${jjmm(decalerJour(debut, JOURS_BILAN - 1))}</text></svg>`;
}

/** Page complète, ou `null` sans profil. */
export function bilanHtml(d: Donnees, jour: string): string | null {
  const { profil } = d;
  if (!profil) return null;
  const debut = decalerJour(jour, -JOURS_BILAN + 1);
  const dedans = (date: string) => date >= debut && date <= jour;
  const pesees = d.pesees.filter((p) => dedans(p.date));
  const jours = joursNotes(d.repas);
  const seances = datesSeances(d.journalSport ?? [], d.seancesFaites, jour);
  const objectif = objectifMacros(sansGrosRepas(profil), jour);

  const lundis: string[] = [];
  for (let l = lundiDe(debut); l <= jour; l = decalerJour(l, 7)) lundis.push(l);
  const semaines = lundis.map((l) => statsSemaine({ jours, pesees: d.pesees, pas: d.pas, datesSeances: seances }, l, jour, (date) => objectifDuJour(profil, d.bilans, date)));

  const notes = [...jours].filter(([date]) => dedans(date) && date < jour).map(([, j]) => j);
  const moyenne = (f: (j: (typeof notes)[number]) => number) => (notes.length ? Math.round(notes.reduce((s, j) => s + f(j), 0) / notes.length) : null);
  const ouTiret = (v: number | string | null, unite = '') => (v === null ? '—' : `${v}${unite}`);
  const perte = pesees.length > 1 ? `${signe(pesees[pesees.length - 1].poidsKg - pesees[0].poidsKg)} kg` : '—';

  const mesures = [{ texte: 'Tour de taille', liste: d.tourTaille ?? [] }, ...ZONES.map((z) => ({ texte: z.texte, liste: d.mensurations?.[z.valeur] ?? [] }))].filter((m) => m.liste.length);
  const carte = (titre: string, valeur: string) => `<div class="carte"><span>${titre}</span><b>${valeur}</b></div>`;

  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Bilan</title><style>
@page{margin:14mm}*{box-sizing:border-box}body{font:13px/1.45 sans-serif;color:#14171c;margin:0}
h1{font-size:22px;margin:0}h2{font-size:15px;margin:22px 0 8px}.gris{color:#5d6776}
.cartes{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.carte{flex:1 1 30%;border:1px solid #dde1e7;border-radius:8px;padding:8px 10px}
.carte span{display:block;color:#5d6776;font-size:11px}.carte b{font-size:17px}
table{width:100%;border-collapse:collapse}th,td{text-align:right;padding:6px 4px;border-bottom:1px solid #dde1e7}th{font-size:11px;color:#5d6776}
th:first-child,td:first-child{text-align:left}tr{page-break-inside:avoid}svg text{font-size:11px;fill:#5d6776}
</style></head><body>
<h1>Bilan de suivi${profil.prenom ? ` · ${propre(profil.prenom)}` : ''}</h1>
<div class="gris">Du ${jjmmaaaa(debut)} au ${jjmmaaaa(jour)} · ${profil.age} ans · ${profil.tailleCm} cm</div>
<div class="cartes">
${carte('Poids actuel', `${virgule(profil.poidsKg)} kg`)}${carte('Évolution sur la période', perte)}${carte('Poids visé', `${virgule(profil.poidsCibleKg)} kg`)}
${carte('Moyenne mangée', ouTiret(moyenne((j) => j.kcal), ' kcal / jour'))}${carte('Protéines', ouTiret(moyenne((j) => j.proteinesG), ' g / jour'))}${carte('Séances de sport', String(seances.filter(dedans).length))}
</div>
<h2>Poids</h2>${courbe(pesees, debut)}
<h2>Semaine par semaine</h2>
<table><tr><th>Semaine du</th><th>Poids moyen</th><th>kcal / jour</th><th>Protéines</th><th>Jours notés</th><th>Séances</th></tr>
${semaines.map((s) => `<tr><td>${jjmm(s.lundi)}</td><td>${ouTiret(s.poidsMoyen === null ? null : virgule(s.poidsMoyen), ' kg')}</td><td>${ouTiret(s.moyenneKcal)}</td><td>${ouTiret(s.moyenneProteines, ' g')}</td><td>${s.joursNotes} / 7</td><td>${s.seances}</td></tr>`).join('')}
</table>
${mesures.length ? `<h2>Mensurations</h2><table><tr><th>Zone</th><th>Première mesure</th><th>Dernière mesure</th><th>Écart</th></tr>${mesures.map(({ texte, liste }) => { const [a, b] = [liste[0], liste[liste.length - 1]]; return `<tr><td>${texte}</td><td>${virgule(a.cm)} cm (${jjmmaaaa(a.date)})</td><td>${virgule(b.cm)} cm (${jjmmaaaa(b.date)})</td><td>${signe(b.cm - a.cm)} cm</td></tr>`; }).join('')}</table>` : ''}
<h2>Objectif actuel</h2>
<p>${objectif.kcal} kcal par jour, dont ${objectif.proteinesG} g de protéines. Dépense estimée : ${depenseTotale(profil)} kcal par jour.${profil.regime ? `<br>Régime ou allergies : ${propre(profil.regime)}.` : ''}</p>
<p class="gris">Valeurs notées par la personne et kcal estimées, à titre indicatif. Fait avec Appli Minceur.</p>
</body></html>`;
}
