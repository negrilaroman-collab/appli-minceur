// Les 4 objectifs du jour sur une ligne (accueil). La fête est dans fete-objectifs.tsx.
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { COULEURS_OBJECTIF } from '@/components/fete-objectifs';
import { Anneau, C, Texte } from '@/components/ui';
import { nbFaits, POUR_REUSSIR, type CleObjectif, type ObjectifJour } from '@/lib/objectifs-jour';

const PAGES: Partial<Record<CleObjectif, '/repas' | '/sport'>> = { repas: '/repas', proteines: '/repas', bouger: '/sport' };

/** `onRevoir` : rejoue la fête en touchant « Journée réussie » (absent = simple texte). */
export function ObjectifsDuJour({ objectifs, onEau, onRevoir }: { objectifs: ObjectifJour[]; onEau: () => void; onRevoir?: () => void }) {
  const faits = nbFaits(objectifs);
  const reussi = faits >= POUR_REUSSIR;
  const parfait = faits === objectifs.length;
  const reste = objectifs.find((o) => !o.fait);

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Texte type="label">OBJECTIFS DU JOUR</Texte>
        {reussi ? (
          <Pressable accessibilityRole="button" accessibilityHint="Revoir les confettis" disabled={!onRevoir} onPress={onRevoir} hitSlop={10}>
            <Texte type="label" couleur={C.accent}>
              {parfait ? '🌟 JOURNÉE PARFAITE' : '⭐ JOURNÉE RÉUSSIE'}
            </Texte>
          </Pressable>
        ) : (
          <Texte type="label">ENCORE {POUR_REUSSIR - faits} POUR RÉUSSIR</Texte>
        )}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {objectifs.map((o) => {
          const page = PAGES[o.cle];
          const couleur = COULEURS_OBJECTIF[o.cle];
          return (
            <Pressable
              key={o.cle}
              accessibilityRole="button"
              accessibilityLabel={`Objectif ${o.titre} : ${o.fait ? 'fait' : o.detail}${o.cle === 'eau' ? ', ajouter un verre' : ''}`}
              onPress={() => (page ? router.navigate(page) : onEau())}
              style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 3, opacity: pressed ? 0.7 : 1 })}>
              <Anneau valeur={o.avance} cible={1} taille={46} epaisseur={4} couleur={couleur}>
                {o.fait ? (
                  <Texte type="gras" couleur={couleur}>
                    ✓
                  </Texte>
                ) : (
                  <Texte style={{ fontSize: 17, lineHeight: 22 }}>{o.icone}</Texte>
                )}
              </Anneau>
              <Texte type="petit" couleur={C.text} style={{ fontSize: 12, lineHeight: 15, fontWeight: '700' }}>
                {o.titre}
              </Texte>
              <Texte type="petit" style={{ fontSize: 11, lineHeight: 14 }}>
                {o.detail}
                {o.cle === 'eau' && !o.fait ? '  +' : ''}
              </Texte>
            </Pressable>
          );
        })}
      </View>
      {reussi && (
        <Texte type="petit" couleur={C.text} style={{ textAlign: 'center' }}>
          {parfait || !reste ? 'Les 4 objectifs sont remplis, bravo !' : `Bravo, ${faits} objectifs sur 4 ! Avec « ${reste.titre} », ta journée est parfaite.`}
        </Texte>
      )}
    </View>
  );
}
