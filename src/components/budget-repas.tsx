// Carte du haut de la page Repas : kcal et macros du jour affiché, et combien viser pour ce repas.
import { View } from 'react-native';

import { C, Carte, Texte } from '@/components/ui';
import { viserAvecGrosRepas } from '@/lib/gros-repas';
import { libelleMoment, type MomentRepas } from '@/lib/moments';
import type { Macros, Profil } from '@/lib/nutrition';
import type { Repas } from '@/lib/store';

export function BudgetRepas({ profil, jour, duJour, objectif, moment, estAujourdhui, habituels }: { profil: Profil | null; jour: string; duJour: Repas[]; objectif: Macros; moment: Repas['moment']; estAujourdhui: boolean; habituels: MomentRepas[] }) {
  const somme = (cle: 'kcal' | 'proteinesG' | 'glucidesG' | 'lipidesG') => Math.round(duJour.reduce((s, r) => s + r[cle], 0));
  const reste = objectif.kcal - somme('kcal');
  const vise = estAujourdhui ? viserAvecGrosRepas(profil, jour, duJour, moment, reste, objectif.kcal, habituels) : null;
  const macros = [
    { nom: 'Prot.', valeur: somme('proteinesG'), cible: objectif.proteinesG, couleur: C.orange },
    { nom: 'Gluc.', valeur: somme('glucidesG'), cible: objectif.glucidesG, couleur: C.cyan },
    { nom: 'Lip.', valeur: somme('lipidesG'), cible: objectif.lipidesG, couleur: C.jaune },
  ];
  return (
    <Carte>
      <Texte>
        <Texte type="chiffre" couleur={reste >= 0 ? C.accent : C.orange}>
          {Math.abs(reste)} kcal
        </Texte>{' '}
        {reste >= 0 ? (estAujourdhui ? 'encore disponibles' : 'sous l’objectif') : 'au-dessus de l’objectif'}
      </Texte>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {macros.map((m) => (
          <View key={m.nom} style={{ flex: 1, gap: 4 }}>
            <Texte type="petit" style={{ fontSize: 12 }}>
              {m.nom}{' '}
              <Texte type="petit" couleur={C.text} style={{ fontSize: 12 }}>
                {m.valeur}/{m.cible} g
              </Texte>
            </Texte>
            <View style={{ height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: C.backgroundSelected }}>
              <View style={{ height: '100%', width: `${m.cible > 0 ? Math.min(100, (m.valeur / m.cible) * 100) : 0}%`, backgroundColor: m.couleur }} />
            </View>
          </View>
        ))}
      </View>
      {vise === 'leger' ? (
        <Texte type="petit">Ne saute pas ce repas pour autant : un repas léger, riche en protéines et en légumes, fait très bien l’affaire.</Texte>
      ) : vise !== null ? (
        <Texte type="petit">
          💡 {libelleMoment(moment).replace(/^./, (c) => c.toUpperCase())}, vise environ <Texte type="petit" couleur={C.accent}>{vise} kcal</Texte>.
        </Texte>
      ) : null}
    </Carte>
  );
}
