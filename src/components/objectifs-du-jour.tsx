// Les 4 objectifs du jour sur une ligne (accueil), avec une petite fête quand la journée est réussie.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Anneau, C, Texte } from '@/components/ui';
import { nbFaits, POUR_REUSSIR, type CleObjectif, type ObjectifJour } from '@/lib/objectifs-jour';
import { signaler } from '@/lib/signal';

const CLE_FETE = 'appli-minceur/fete-du-jour';
const COULEURS: Record<CleObjectif, string> = { repas: C.accent, proteines: C.orange, eau: C.cyan, bouger: C.jaune };
const PAGES: Partial<Record<CleObjectif, '/repas' | '/sport'>> = { repas: '/repas', proteines: '/repas', bouger: '/sport' };

/** `cache` : une fenêtre est ouverte par-dessus l'accueil, la fête attend qu'elle se ferme. */
export function ObjectifsDuJour({ jour, objectifs, onEau, cache }: { jour: string; objectifs: ObjectifJour[]; onEau: () => void; cache?: boolean }) {
  const faits = nbFaits(objectifs);
  const reussi = faits >= POUR_REUSSIR;
  const [fete, setFete] = useState(false);

  const parfait = faits === objectifs.length;
  const visible = useIsFocused() && !cache;
  const reste = objectifs.find((o) => !o.fait);

  // Une fête pour la journée réussie, une autre si elle devient parfaite. Le dernier objectif est souvent
  // rempli depuis Repas ou Sport : on attend que l'accueil soit à l'écran, sinon personne ne la voit.
  useEffect(() => {
    if (!reussi || !visible) return;
    const niveau = `${jour}:${parfait ? 'parfaite' : 'reussie'}`;
    let actif = true;
    const attente = setTimeout(async () => {
      try {
        const vu = await AsyncStorage.getItem(CLE_FETE);
        if (!actif || vu === niveau || vu === `${jour}:parfaite`) return;
        await AsyncStorage.setItem(CLE_FETE, niveau);
        signaler('court');
        if (!(await AccessibilityInfo.isReduceMotionEnabled())) setFete(true);
      } catch {
        // Pas de fête, rien de grave.
      }
    }, 500);
    return () => {
      actif = false;
      clearTimeout(attente);
    };
  }, [reussi, parfait, visible, jour]);

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Texte type="label">OBJECTIFS DU JOUR</Texte>
        {reussi ? (
          <Pressable accessibilityRole="button" accessibilityHint="Revoir les confettis" onPress={() => setFete(true)} hitSlop={10}>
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
      {reussi && (
        <Texte type="petit" couleur={C.text} style={{ textAlign: 'center' }}>
          {parfait || !reste ? 'Les 4 objectifs sont remplis, bravo !' : `Bravo, ${faits} objectifs sur 4 ! Avec « ${reste.titre} », ta journée est parfaite.`}
        </Texte>
      )}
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
    <View testID="confettis" style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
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
