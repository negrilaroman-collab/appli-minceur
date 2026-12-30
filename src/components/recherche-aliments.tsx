// Recherche dans les aliments courants (sans IA ni internet), et par rayon quand rien n'est tapé.
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Bouton, C, Champ, Texte } from '@/components/ui';
import { ALIMENTS, chercher, RAYONS, type Aliment, type Rayon } from '@/lib/aliments';
import type { RepasFavori } from '@/lib/repas-rapides';

export function RechercheAliments({
  onChoisir,
  dejaNotes = [],
  onRefaire,
  onAutre,
  liste = ALIMENTS,
  onResultats,
}: {
  onChoisir: (a: Aliment) => void;
  /** Repas de l'historique, cherchés en même temps. */
  dejaNotes?: RepasFavori[];
  onRefaire?: (r: RepasFavori) => void;
  /** Demande à l'IA un aliment qui n'est pas dans la liste. */
  onAutre?: (nom: string) => void;
  /** Où chercher, si ce n'est pas seulement dans les aliments courants. */
  liste?: Aliment[];
  /** Les résultats viennent de changer : hauteur de la recherche dans la page, pour la garder au-dessus du clavier. */
  onResultats?: (y: number) => void;
}) {
  const [texte, setTexte] = useState('');
  const [rayon, setRayon] = useState<Rayon | null>(null);
  const tape = texte.trim().length > 0;
  const aliments = tape ? chercher(liste, texte) : rayon ? liste.filter((a) => a.rayon === rayon) : [];
  const repas = tape && onRefaire ? chercher(dejaNotes, texte, 5) : [];

  const ligne = (cle: string, nom: string, detail: string, label: string, onPress: () => void) => (
    <Pressable
      key={cle}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.bordure, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flex: 1 }}>
        <Texte type="gras" style={{ fontSize: 15 }}>
          {nom}
        </Texte>
        <Texte type="petit">{detail}</Texte>
      </View>
      <Texte type="chiffre" couleur={C.accent}>
        +
      </Texte>
    </Pressable>
  );

  return (
    <View style={{ gap: 10 }} onLayout={(e) => tape && onResultats?.(e.nativeEvent.layout.y)}>
      <Champ value={texte} onChangeText={setTexte} placeholder="Chercher : poulet, riz, banane…" accessibilityLabel="Chercher un aliment" autoCorrect={false} />
      {!tape && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
          {RAYONS.map((r) => {
            const actif = r.valeur === rayon;
            return (
              <Pressable key={r.valeur} accessibilityRole="button" onPress={() => setRayon(actif ? null : r.valeur)} style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: actif ? C.accent : C.backgroundSelected }}>
                <Texte type="petit" couleur={actif ? C.accentText : C.text}>
                  {r.texte}
                </Texte>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
      {(aliments.length > 0 || repas.length > 0) && (
        <View>
          {repas.length > 0 && <Texte type="label">DÉJÀ DANS TON JOURNAL</Texte>}
          {repas.map((r) => ligne(`r-${r.nom}`, r.nom, `${r.kcal} kcal`, `Refaire ${r.nom}`, () => onRefaire?.(r)))}
          {repas.length > 0 && aliments.length > 0 && <Texte type="label" style={{ marginTop: 10 }}>ALIMENTS</Texte>}
          {aliments.map((a) =>
            ligne(`a-${a.nom}`, a.nom, `1 ${a.unite} (${a.poids} g) · ${Math.round((a.kcal * a.poids) / 100)} kcal`, `Ajouter ${a.nom}`, () => {
              onChoisir(a);
              setTexte('');
            }),
          )}
        </View>
      )}
      {tape && !aliments.length && !repas.length && <Texte type="petit">Rien trouvé pour « {texte.trim()} ».{onAutre ? '' : ' Essaie un mot plus simple, ou utilise « Décrire » ou « Manuel ».'}</Texte>}
      {tape && onAutre && <Bouton titre={`Demander à l’IA : ${texte.trim()}`} secondaire onPress={() => onAutre(texte.trim())} />}
    </View>
  );
}
