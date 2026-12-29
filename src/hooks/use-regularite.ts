// Tout ce que l'accueil, « Ma régularité » et le défi ont besoin de savoir sur les journées, calculé une seule fois.
import { useMemo } from 'react';

import { OBJECTIF_PAS } from '@/components/activite';
import { objectifEauMl } from '@/lib/eau';
import { compteurVictoires, medaille } from '@/lib/defi';
import type { JourDefi } from '@/lib/defi-groupe';
import { repasHabituels } from '@/lib/moments';
import { objectifMacros } from '@/lib/nutrition';
import { nbFaits, objectifsJour, POUR_REUSSIR, scoreDuJour, suiviJours, type ObjectifJour } from '@/lib/objectifs-jour';
import { objectifDuJour } from '@/lib/progres';
import { calculerSerie, tropheesRegularite, type Exploits, type Serie, type Trophee } from '@/lib/regularite';
import { useStore } from '@/lib/store';

export interface Regularite {
  jour: string;
  serie: Serie;
  trophees: Trophee[];
  premierJour: string | null;
  objectifs: (date: string) => ObjectifJour[];
  score: (date: string) => number | null;
  kcal: (date: string) => number;
  jourDefi: (date: string) => JourDefi;
}

export function useRegularite(jour: string): Regularite | null {
  const { profil, repas, bilans, eauMl, pas, journalSport, seancesFaites, amisDefi } = useStore();
  return useMemo(() => {
    if (!profil) return null;
    const cible = objectifMacros(profil);
    const cibles = { repas: repasHabituels(profil).length, proteinesG: cible.proteinesG, eauMl: objectifEauMl(profil.poidsKg), pas: OBJECTIF_PAS };
    const suivi = suiviJours({ repas, eauMl, pas, journalSport, seancesFaites }, jour);
    const objectifs = (date: string) => objectifsJour(suivi, cibles, date);
    const score = (date: string) => scoreDuJour(suivi, objectifDuJour(profil, bilans, date), date);
    const jourDefi = (date: string): JourDefi => {
      const o = objectifs(date);
      const fait = (cle: ObjectifJour['cle']) => o.some((x) => x.cle === cle && x.fait);
      return {
        note: (suivi.mange.get(date)?.moments ?? 0) > 0,
        // La journée en cours n'est pas jugée : on peut encore manger.
        score: date < jour ? score(date) : null,
        eau: fait('eau'),
        proteines: fait('proteines'),
        bouger: fait('bouger'),
        reussi: nbFaits(o) >= POUR_REUSSIR,
      };
    };

    const notes = [...suivi.mange].filter(([d, m]) => m.moments > 0 && d <= jour).map(([d]) => d).sort();
    const serie = calculerSerie(notes, jour);
    const e: Exploits = { joursNotes: notes.length, record: serie.record, or: 0, diamant: 0, reussies: 0, parfaites: 0, eau: 0, proteines: 0, victoires: 0, duosDeChoc: 0 };
    for (const d of new Set([...notes, ...Object.keys(eauMl).filter((x) => x <= jour)])) {
      const j = jourDefi(d);
      const m = medaille(j.score).cle;
      if (m === 'diamant') e.diamant++;
      if (m === 'diamant' || m === 'or') e.or++;
      if (j.eau) e.eau++;
      if (j.proteines) e.proteines++;
      if (j.reussi) e.reussies++;
      if (nbFaits(objectifs(d)) === 4) e.parfaites++;
    }
    for (const ami of Object.values(amisDefi ?? {})) {
      const c = compteurVictoires(ami, score, jour);
      e.victoires += c.moi;
      e.duosDeChoc += c.duosDeChoc;
    }
    return { jour, serie, trophees: tropheesRegularite(e), premierJour: notes[0] ?? null, objectifs, score, kcal: (d) => Math.round(suivi.mange.get(d)?.kcal ?? 0), jourDefi };
  }, [profil, repas, bilans, eauMl, pas, journalSport, seancesFaites, amisDefi, jour]);
}
