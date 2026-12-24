// Onglet « Manuel » : recopier les kcal d'un plat, ou une étiquette « pour 100 g » avec la quantité mangée.
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Bouton, C, Carte, Champ, Segments, Texte } from '@/components/ui';
import { kcalDesMacros } from '@/lib/budget-repas';
import type { RepasFavori } from '@/lib/repas-rapides';

const n = (s: string) => Math.max(0, Number(s.replace(',', '.')) || 0);

export function SaisieManuelle({ etiquette = false, onValider }: { etiquette?: boolean; onValider: (r: RepasFavori) => void }) {
  const [base, setBase] = useState<'part' | '100g'>(etiquette ? '100g' : 'part');
  const [nom, setNom] = useState('');
  const [kcal, setKcal] = useState('');
  const [p, setP] = useState('');
  const [l, setL] = useState('');
  const [g, setG] = useState('');
  const [quantite, setQuantite] = useState('');

  const calcul = kcalDesMacros(n(p), n(g), n(l));
  const facteur = base === '100g' ? n(quantite) / 100 : 1;
  const total = Math.round((n(kcal) || calcul) * facteur);

  const ajouter = () => {
    if (!nom.trim() || total === 0) {
      Alert.alert('Repas incomplet', base === '100g' ? 'Indique au moins un nom, les kcal pour 100 g et la quantité mangée.' : 'Indique au moins un nom et les kcal.');
      return;
    }
    onValider({
      nom: base === '100g' ? `${nom.trim()} · ${Math.round(n(quantite))} g` : nom.trim(),
      kcal: total,
      proteinesG: Math.round(n(p) * facteur),
      lipidesG: Math.round(n(l) * facteur),
      glucidesG: Math.round(n(g) * facteur),
    });
    [setNom, setKcal, setP, setL, setG, setQuantite].forEach((vider) => vider(''));
  };

  return (
    <Carte>
      <Segments
        valeur={base}
        onChange={setBase}
        options={[
          { valeur: 'part', texte: 'Pour ma part' },
          { valeur: '100g', texte: 'Étiquette (100 g)' },
        ]}
      />
      <Champ libelle="ALIMENT OU PLAT" value={nom} onChangeText={setNom} placeholder="Poulet riz brocolis" />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Champ libelle={base === '100g' ? 'KCAL POUR 100 G' : 'KCAL'} keyboardType="decimal-pad" value={kcal} onChangeText={setKcal} placeholder={base === '100g' ? '250' : '550'} />
        </View>
        {base === '100g' && (
          <View style={{ flex: 1 }}>
            <Champ libelle="QUANTITÉ MANGÉE (G)" keyboardType="decimal-pad" value={quantite} onChangeText={setQuantite} placeholder="80" />
          </View>
        )}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Champ libelle="PROT. (G)" keyboardType="decimal-pad" value={p} onChangeText={setP} />
        </View>
        <View style={{ flex: 1 }}>
          <Champ libelle="GLUC. (G)" keyboardType="decimal-pad" value={g} onChangeText={setG} />
        </View>
        <View style={{ flex: 1 }}>
          <Champ libelle="LIP. (G)" keyboardType="decimal-pad" value={l} onChangeText={setL} />
        </View>
      </View>
      {!n(kcal) && calcul > 0 && (
        <Pressable accessibilityRole="button" onPress={() => setKcal(String(calcul))} hitSlop={6}>
          <Texte type="petit" couleur={C.accent}>
            Kcal calculées avec les macros : {calcul}
            {base === '100g' ? ' pour 100 g' : ''}
          </Texte>
        </Pressable>
      )}
      <Bouton titre={total ? `Ajouter ${total} kcal` : 'Ajouter'} onPress={ajouter} />
    </Carte>
  );
}
