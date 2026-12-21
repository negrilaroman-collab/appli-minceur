// Carte « Thème » (Profil) : choisir les couleurs de l'appli. Le sombre sportif reste celui par défaut.
import * as Updates from 'expo-updates';
import { Alert, DevSettings, Platform, Pressable, View } from 'react-native';

import { C, Carte, Texte } from '@/components/ui';
import { enregistrerTheme, THEMES, themeActif, type NomTheme } from '@/constants/theme';

async function relancerAppli() {
  if (Platform.OS === 'web') return globalThis.location?.reload();
  try {
    await Updates.reloadAsync();
  } catch {
    // En mode développement, expo-updates ne peut pas relancer : on passe par le menu développeur.
    if (__DEV__) DevSettings.reload();
    else Alert.alert('Thème enregistré', 'Ferme et rouvre l’appli pour voir les nouvelles couleurs.');
  }
}

export function CarteChoixTheme() {
  const choisir = (nom: NomTheme) => {
    if (nom === themeActif) return;
    enregistrerTheme(nom);
    relancerAppli();
  };

  return (
    <Carte>
      <Texte type="label">THÈME</Texte>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {(Object.keys(THEMES) as NomTheme[]).map((nom) => {
          const t = THEMES[nom];
          const actif = nom === themeActif;
          return (
            <Pressable
              key={nom}
              accessibilityRole="button"
              accessibilityState={{ selected: actif }}
              accessibilityLabel={`Thème ${t.nom}`}
              onPress={() => choisir(nom)}
              style={({ pressed }) => ({
                width: '47%',
                flexGrow: 1,
                borderRadius: 16,
                borderWidth: 2,
                borderColor: actif ? C.accent : C.bordure,
                backgroundColor: t.couleurs.background,
                padding: 12,
                gap: 8,
                opacity: pressed ? 0.75 : 1,
              })}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {[t.couleurs.accent, t.couleurs.orange, t.couleurs.cyan].map((c) => (
                  <View key={c} style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: c }} />
                ))}
              </View>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: t.couleurs.backgroundSelected, overflow: 'hidden' }}>
                <View style={{ width: '60%', height: '100%', backgroundColor: t.couleurs.accent }} />
              </View>
              <Texte type="gras" couleur={t.couleurs.text}>
                {actif ? '✓ ' : ''}
                {t.nom}
              </Texte>
            </Pressable>
          );
        })}
      </View>
      <Texte type="petit">L’appli se relance une seconde pour appliquer les couleurs. Tes données ne bougent pas.</Texte>
    </Carte>
  );
}
