// Barre d'onglets de la version iPhone (web), en bas de l'écran comme sur Android.
import { TabList, Tabs, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';

const C = Colors.dark;

const ONGLETS = [
  { name: 'index', href: '/', label: "Aujourd'hui", icon: require('@/assets/images/tabIcons/flamme.png') },
  { name: 'repas', href: '/repas', label: 'Repas', icon: require('@/assets/images/tabIcons/repas.png') },
  { name: 'coach', href: '/coach', label: 'Coach', icon: require('@/assets/images/tabIcons/coach.png') },
  { name: 'sport', href: '/sport', label: 'Sport', icon: require('@/assets/images/tabIcons/sport.png') },
  { name: 'profil', href: '/profil', label: 'Profil', icon: require('@/assets/images/tabIcons/profil.png') },
] as const;

export default function AppTabs() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs style={styles.page}>
      <View style={styles.ecran}>
        <TabSlot style={styles.ecran} />
      </View>
      <TabList style={[styles.barre, { paddingBottom: Math.max(6, bottom - 8) }]}>
        {ONGLETS.map((o) => (
          <TabTrigger key={o.name} name={o.name} href={o.href} asChild>
            <Onglet label={o.label} icon={o.icon} />
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}

function Onglet({ label, icon, isFocused, ...props }: TabTriggerSlotProps & { label: string; icon: ImageSourcePropType }) {
  const couleur = isFocused ? C.accent : C.textSecondary;
  return (
    // @ts-expect-error conflit de types ref du modèle Expo (web uniquement)
    <Pressable {...props} accessibilityRole="tab" aria-selected={!!isFocused} style={styles.onglet}>
      <View style={[styles.pastille, isFocused && { backgroundColor: C.backgroundSelected }]}>
        <Image source={icon} tintColor={couleur} style={styles.icone} />
      </View>
      <Text numberOfLines={1} style={[styles.texte, { color: couleur }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.background },
  ecran: { flex: 1, minHeight: 0 },
  barre: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 6, backgroundColor: C.background, borderTopWidth: 1, borderTopColor: C.bordure },
  onglet: { flex: 1, alignItems: 'center', gap: 2, minHeight: 48 },
  pastille: { paddingHorizontal: 16, paddingVertical: 3, borderRadius: 16 },
  icone: { width: 24, height: 24 },
  texte: { fontSize: 11, fontWeight: '700' },
});
