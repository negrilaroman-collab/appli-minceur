// Un aliment et son poids, réglable au bouton ou en grammes (assiette, recettes maison).
import { Pressable, View } from 'react-native';

import { C, Champ, Texte } from '@/components/ui';
import { changerQuantite, texteUnites, type Ingredient } from '@/lib/aliments';

export function LigneIngredient({ ingredient: x, onChange, onRetirer }: { ingredient: Ingredient; onChange: (i: Ingredient) => void; onRetirer: () => void }) {
  const rond = { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.backgroundSelected } as const;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ flex: 1 }}>
        <Texte type="gras" style={{ fontSize: 14 }}>
          {x.aliment.nom}
        </Texte>
        <Texte type="petit">
          {Math.round((x.aliment.kcal * x.grammes) / 100)} kcal{texteUnites(x) ? ` · ${texteUnites(x)}` : ''}
        </Texte>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Moins de ${x.aliment.nom}`} onPress={() => onChange(changerQuantite(x, -1))} style={rond} hitSlop={4}>
        <Texte type="gras">−</Texte>
      </Pressable>
      <Champ
        accessibilityLabel={`Grammes de ${x.aliment.nom}`}
        keyboardType="number-pad"
        value={x.grammes ? String(x.grammes) : ''}
        onChangeText={(t) => onChange({ ...x, grammes: Math.min(3000, Number(t.replace(/\D/g, ''))) })}
        selectTextOnFocus
        style={{ width: 56, paddingHorizontal: 6, paddingVertical: 7, textAlign: 'center' }}
      />
      <Texte type="petit">g</Texte>
      <Pressable accessibilityRole="button" accessibilityLabel={`Plus de ${x.aliment.nom}`} onPress={() => onChange(changerQuantite(x, 1))} style={rond} hitSlop={4}>
        <Texte type="gras">+</Texte>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Retirer ${x.aliment.nom}`} onPress={onRetirer} hitSlop={8} style={{ paddingLeft: 4 }}>
        <Texte couleur={C.danger}>✕</Texte>
      </Pressable>
    </View>
  );
}
