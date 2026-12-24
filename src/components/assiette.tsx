// Onglet « Aliments » : composer son assiette avec des aliments courants, sans IA ni internet.
import { Pressable, View } from 'react-native';

import { RechercheAliments } from '@/components/recherche-aliments';
import { Bouton, C, Carte, Champ, Texte } from '@/components/ui';
import { changerQuantite, texteUnites, totalAssiette, type Ingredient } from '@/lib/aliments';
import type { RepasFavori } from '@/lib/repas-rapides';

export function Assiette({
  assiette,
  onChange,
  dejaNotes,
  onRefaire,
  onValider,
}: {
  assiette: Ingredient[];
  onChange: (a: Ingredient[]) => void;
  dejaNotes: RepasFavori[];
  onRefaire: (r: RepasFavori) => void;
  onValider: (r: RepasFavori) => void;
}) {
  const total = totalAssiette(assiette);
  const maj = (i: number, ingredient: Ingredient) => onChange(assiette.map((x, j) => (j === i ? ingredient : x)));
  const rond = { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.backgroundSelected } as const;

  return (
    <Carte>
      <Texte type="gras">Compose ton assiette</Texte>
      <Texte type="petit">Aliments courants, sans IA ni internet. Les kcal sont des moyennes.</Texte>
      {assiette.map((x, i) => (
        <View key={x.aliment.nom} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ flex: 1 }}>
            <Texte type="gras" style={{ fontSize: 14 }}>
              {x.aliment.nom}
            </Texte>
            <Texte type="petit">
              {Math.round((x.aliment.kcal * x.grammes) / 100)} kcal{texteUnites(x) ? ` · ${texteUnites(x)}` : ''}
            </Texte>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Moins de ${x.aliment.nom}`} onPress={() => maj(i, changerQuantite(x, -1))} style={rond} hitSlop={4}>
            <Texte type="gras">−</Texte>
          </Pressable>
          <Champ
            accessibilityLabel={`Grammes de ${x.aliment.nom}`}
            keyboardType="number-pad"
            value={x.grammes ? String(x.grammes) : ''}
            onChangeText={(t) => maj(i, { ...x, grammes: Math.min(3000, Number(t.replace(/\D/g, ''))) })}
            style={{ width: 56, paddingHorizontal: 6, paddingVertical: 7, textAlign: 'center' }}
          />
          <Texte type="petit">g</Texte>
          <Pressable accessibilityRole="button" accessibilityLabel={`Plus de ${x.aliment.nom}`} onPress={() => maj(i, changerQuantite(x, 1))} style={rond} hitSlop={4}>
            <Texte type="gras">+</Texte>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Retirer ${x.aliment.nom}`} onPress={() => onChange(assiette.filter((_, j) => j !== i))} hitSlop={8} style={{ paddingLeft: 4 }}>
            <Texte couleur={C.danger}>✕</Texte>
          </Pressable>
        </View>
      ))}
      {assiette.length > 0 && (
        <>
          <Texte type="petit" style={{ textAlign: 'center' }}>
            P {total.proteinesG} g · G {total.glucidesG} g · L {total.lipidesG} g
          </Texte>
          <Bouton
            titre={`Ajouter ${total.kcal} kcal`}
            desactive={total.kcal === 0}
            onPress={() => {
              onValider(totalAssiette(assiette.filter((x) => x.grammes > 0)));
              onChange([]);
            }}
          />
        </>
      )}
      <RechercheAliments
        dejaNotes={dejaNotes}
        onRefaire={onRefaire}
        onChoisir={(aliment) => {
          // Le même aliment choisi deux fois : on augmente sa quantité.
          const i = assiette.findIndex((x) => x.aliment.nom === aliment.nom);
          if (i >= 0) maj(i, { ...assiette[i], grammes: assiette[i].grammes + aliment.poids });
          else onChange([...assiette, { aliment, grammes: aliment.poids }]);
        }}
      />
    </Carte>
  );
}
