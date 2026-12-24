// Les 4 objectifs du jour sur une ligne (accueil), avec une petite fête quand la journée est réussie.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Anneau, C, Texte } from '@/components/ui';
import { disponible } from '@/lib/essai';
import { nbFaits, POUR_REUSSIR, type CleObjectif, type ObjectifJour } from '@/lib/objectifs-jour';
import { signaler } from '@/lib/signal';

const CLE_FETE = 'appli-minceur/fete-du-jour';
const COULEURS: Record<CleObjectif, string> = { repas: C.accent, proteines: C.orange, eau: C.cyan, bouger: C.jaune };
const PAGES: Partial<Record<CleObjectif, '/repas' | '/sport'>> = { repas: '/repas', proteines: '/repas', bouger: '/sport' };

export function ObjectifsDuJour({ jour, objectifs, onEau }: { jour: string; objectifs: ObjectifJour[]; onEau: () => void }) {
  const faits = nbFaits(objectifs);
  const reussi = faits >= POUR_REUSSIR;
  const [fete, setFete] = useState(false);

  // Une seule fête par jour, même si on ferme et rouvre l'appli.
  useEffect(() => {
    if (!reussi || !disponible('reussie')) return;
    let actif = true;
    AsyncStorage.getItem(CLE_FETE)
      .then(async (vu) => {
        if (vu === jour) return;
        await AsyncStorage.setItem(CLE_FETE, jour);
        if (!actif || (await AccessibilityInfo.isReduceMotionEnabled())) return;
        setFete(true);
        signaler('court');
      })
      .catch(() => {});
    return () => {
      actif = false;
    };
  }, [reussi, jour]);

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Texte type="label">OBJECTIFS DU JOUR</Texte>
        <Texte type="label" couleur={reussi ? C.accent : undefined}>
          {faits === 4 ? '🌟 JOURNÉE PARFAITE' : reussi ? '⭐ JOURNÉE RÉUSSIE' : `${faits}/4 · RÉUSSIE À ${POUR_REUSSIR}`}
        </Texte>
      </View>
      <View style={{ flexDirection: 'row' }}>
        {objectifs.map((o) => {
          const page = PAGES[o.cle];
          return (
            <Pressable
              key={o.cle}
              accessibilityRole="button"
              accessibilityLabel={`Objectif ${o.titre} : ${o.fait ? 'fait' : o.detail}${o.cle === 'eau' ? ', ajouter un verre' : ''}`}
              onPress={() => (page ? router.navigate(page) : onEau())}
              style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 3, opacity: pressed ? 0.7 : 1 })}>
              <Anneau valeur={o.avance} cible={1} taille={46} epaisseur={4} couleur={COULEURS[o.cle]}>
                {o.fait ? (
                  <Texte type="gras" couleur={COULEURS[o.cle]}>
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
      {fete && <Confettis onFin={() => setFete(false)} />}
    </View>
  );
}

const NB = 26;
const TEINTES = [C.accent, C.orange, C.cyan, C.jaune];

/** Confettis par-dessus la carte pendant 1,8 s, sans bloquer les appuis. */
function Confettis({ onFin }: { onFin: () => void }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.timing(t, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' });
    anim.start(({ finished }) => {
      if (finished) onFin();
    });
    return () => anim.stop();
    // Une seule fois, à l'apparition.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
      {Array.from({ length: NB }, (_, i) => {
        // Départ au centre, éventail régulier avec un peu de désordre (fixe, pour rester simple).
        const angle = (-160 + (140 * i) / (NB - 1)) * (Math.PI / 180);
        const force = 90 + ((i * 37) % 90);
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: '50%',
              top: '60%',
              width: 7,
              height: i % 3 ? 7 : 12,
              borderRadius: i % 2 ? 4 : 1,
              backgroundColor: TEINTES[i % TEINTES.length],
              opacity: t.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angle) * force * 1.2] }) },
                { translateY: t.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, Math.sin(angle) * force, Math.sin(angle) * force + 110] }) },
                { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(i % 2 ? 1 : -1) * 420}deg`] }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}
