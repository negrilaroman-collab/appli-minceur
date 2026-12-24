// Liste de courses des menus : on coche au magasin, on ajoute ses propres articles, on partage ce qui reste.
import { useState } from 'react';
import { Alert, Pressable, Share, View } from 'react-native';

import { Bouton, C, Carte, Champ, MiniBarre, Texte } from '@/components/ui';
import type { ModifierPlanning } from '@/hooks/use-planning';
import { ajouterArticles, avancement, cocher, listeCourses, RAYON_CHANGES, RAYON_PERSO, retirerArticle, texteCourses } from '@/lib/courses';
import type { Planning } from '@/lib/planning';

export function CoursesSemaine({ planning, modifier }: { planning: Planning; modifier: ModifierPlanning }) {
  const [saisie, setSaisie] = useState('');
  const [masquer, setMasquer] = useState(false);
  const liste = listeCourses(planning);
  const { faits, total } = avancement(liste);
  const fini = total > 0 && faits === total;
  const personnes = planning.reglages?.personnes ?? 1;

  const ajouter = () => {
    if (!saisie.trim()) return;
    modifier((p) => p && ajouterArticles(p, saisie));
    setSaisie('');
  };
  const partager = () =>
    Share.share({ message: texteCourses(planning), title: 'Liste de courses' }).catch(() => Alert.alert('Partage impossible', 'Réessaie dans un instant.'));
  const toutDecocher = () =>
    Alert.alert('Tout décocher', 'Remettre toute la liste à acheter ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Tout décocher', onPress: () => modifier((p) => p && { ...p, coches: [] }) },
    ]);

  return (
    <>
      <Carte accent={fini ? C.accent : undefined}>
        <MiniBarre libelle={fini ? '🎉 Courses terminées' : 'Dans le panier'} valeur={faits} cible={total} unite="" />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
          <Texte type="petit">{personnes > 1 ? `Pour ${personnes} personnes` : 'Pour 1 personne'}</Texte>
          {faits > 0 && (
            <View style={{ flexDirection: 'row', gap: 18 }}>
              <Pressable accessibilityRole="button" onPress={() => setMasquer(!masquer)} hitSlop={8}>
                <Texte type="petit" couleur={C.accent}>
                  {masquer ? 'Tout montrer' : 'Masquer les cochés'}
                </Texte>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={toutDecocher} hitSlop={8}>
                <Texte type="petit">Tout décocher</Texte>
              </Pressable>
            </View>
          )}
        </View>
      </Carte>

      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Champ value={saisie} onChangeText={setSaisie} onSubmitEditing={ajouter} returnKeyType="done" placeholder="Ajouter : café, éponges…" accessibilityLabel="Article à ajouter" />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ajouter à la liste"
          onPress={ajouter}
          style={{ width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: saisie.trim() ? C.accent : C.backgroundSelected }}>
          <Texte type="gras" couleur={saisie.trim() ? C.accentText : C.textSecondary} style={{ fontSize: 22 }}>
            +
          </Texte>
        </Pressable>
      </View>

      {liste.map((r) => {
        const visibles = masquer ? r.articles.filter((a) => !a.coche) : r.articles;
        if (!visibles.length) return null;
        return (
          <Carte key={r.rayon}>
            <Texte type="label">{r.rayon.toUpperCase()}</Texte>
            {r.rayon === RAYON_CHANGES && <Texte type="petit">Ingrédients de tes nouvelles recettes. Vérifie si tu en as déjà dans le reste de la liste.</Texte>}
            {visibles.map((a) => (
              <View key={a.cle} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Pressable
                  accessibilityRole="checkbox"
                  aria-checked={a.coche}
                  accessibilityLabel={a.nom}
                  onPress={() => modifier((p) => p && cocher(p, a.cle))}
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7 }}>
                  <View style={{ width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: a.coche ? C.accent : C.textSecondary, backgroundColor: a.coche ? C.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                    {a.coche && (
                      <Texte type="gras" couleur={C.accentText} style={{ fontSize: 14, lineHeight: 18 }}>
                        ✓
                      </Texte>
                    )}
                  </View>
                  <Texte couleur={a.coche ? C.textSecondary : C.text} style={{ flex: 1, textDecorationLine: a.coche ? 'line-through' : 'none' }}>
                    {a.nom}
                  </Texte>
                </Pressable>
                {r.rayon === RAYON_PERSO && (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Retirer ${a.nom}`} onPress={() => modifier((p) => p && retirerArticle(p, a.nom))} hitSlop={8} style={{ padding: 8 }}>
                    <Texte couleur={C.textSecondary}>✕</Texte>
                  </Pressable>
                )}
              </View>
            ))}
          </Carte>
        );
      })}
      <Bouton titre={faits && !fini ? 'Partager ce qui reste' : 'Partager la liste'} desactive={fini || !total} onPress={partager} />
    </>
  );
}
