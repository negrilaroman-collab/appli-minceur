// Affiché quand on ouvre l'appli dans Safari sur iPhone : il faut l'ajouter à l'écran d'accueil AVANT
// de s'en servir. Safari et l'appli installée ont chacun leurs données (rien n'est recopié), et Safari
// peut effacer celles d'un site pas visité depuis un moment.
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { C, Carte, Texte } from '@/components/ui';
import { estAppareilApple, estInstallee } from '@/lib/installation';

const ETAPES = [
  { titre: 'Ouvre le menu Partager', detail: 'Dans Safari, touche le carré avec une flèche vers le haut. Tu ne le vois pas ? Touche d’abord les trois points « ··· » en bas, puis « Partager ».' },
  { titre: 'Touche « Sur l’écran d’accueil »', detail: 'Fais défiler la liste vers le bas pour le trouver. Laisse « Ouvrir comme app web » activé s’il est affiché.' },
  { titre: 'Touche « Ajouter »', detail: 'L’icône Appli Minceur apparaît avec tes autres applis.' },
  { titre: 'Ouvre l’appli avec son icône', detail: 'Toujours par l’icône, pas par Safari : c’est là que tes repas et ton poids sont gardés.' },
];

export function GuideInstallation() {
  const [visible, setVisible] = useState(() => estAppareilApple() && !estInstallee());
  if (!visible) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: C.background, zIndex: 10 }]}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 14, width: '100%', maxWidth: 520, alignSelf: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Image source={require('@/assets/images/icon.png')} style={{ width: 60, height: 60, borderRadius: 14 }} />
            <View style={{ flex: 1 }}>
              <Texte type="chiffre">Installe Appli Minceur</Texte>
              <Texte type="petit">Gratuit, sans App Store, en 30 secondes.</Texte>
            </View>
          </View>
          {ETAPES.map((e, i) => (
            <Carte key={e.titre}>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
                  <Texte type="gras" couleur={C.accentText}>
                    {i + 1}
                  </Texte>
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Texte type="gras">{e.titre}</Texte>
                  <Texte type="petit">{e.detail}</Texte>
                </View>
              </View>
            </Carte>
          ))}
          <Pressable onPress={() => setVisible(false)} accessibilityRole="button" style={{ alignSelf: 'center', padding: 12 }}>
            <Texte type="petit">Juste regarder dans Safari (données pas gardées dans l’appli)</Texte>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
