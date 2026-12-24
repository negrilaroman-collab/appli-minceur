// Numéro de version (bas du Profil) et bandeau « Quoi de neuf » montré une fois après une mise à jour.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Bouton, C, Carte, Repli, Texte } from '@/components/ui';
import { ESSAI } from '@/lib/essai';
import { useStore } from '@/lib/store';
import { VERSION, VERSIONS, type VersionAppli } from '@/lib/versions';

const CLE = 'appli-minceur/version-vue';

function Nouveautes({ version }: { version: VersionAppli }) {
  return (
    <View style={{ gap: 6 }}>
      {version.nouveautes.map((n) => (
        <Texte key={n}>{n}</Texte>
      ))}
    </View>
  );
}

export function BandeauQuoiDeNeuf() {
  const { demarrage } = useStore();
  const [etat, setEtat] = useState<'cache' | 'ferme' | 'ouvert'>('cache');
  const vue = () => AsyncStorage.setItem(CLE, VERSION).catch(() => {});

  useEffect(() => {
    AsyncStorage.getItem(CLE)
      .then((v) => {
        if (v === VERSION) return;
        // Quelqu'un qui vient d'installer l'appli n'a pas besoin de savoir ce qui a changé.
        if (demarrage) vue();
        else setEtat('ferme');
      })
      .catch(() => {});
  }, [demarrage]);

  if (etat === 'cache') return null;
  if (etat === 'ferme') {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => setEtat('ouvert')}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.backgroundElement, borderColor: C.accent, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, opacity: pressed ? 0.75 : 1 })}>
        <Texte>🎉</Texte>
        <View style={{ flex: 1 }}>
          <Texte type="gras">Quoi de neuf dans la v{VERSION} ?</Texte>
        </View>
        <Texte type="gras" couleur={C.accent}>
          Voir ›
        </Texte>
      </Pressable>
    );
  }
  return (
    <Carte accent={C.accent}>
      <Texte type="label" couleur={C.accent}>
        NOUVEAU DANS LA V{VERSION}
      </Texte>
      <Nouveautes version={VERSIONS[0]} />
      <Bouton
        titre="OK, compris"
        onPress={() => {
          vue();
          setEtat('cache');
        }}
      />
    </Carte>
  );
}

export function CarteVersion() {
  return (
    <Repli icone="📱" titre={`${ESSAI ? 'Minceur ESSAI' : 'Appli Minceur'} v${VERSION}`} resume="quoi de neuf">
      <Carte>
        {VERSIONS.map((v) => (
          <View key={v.numero} style={{ gap: 6 }}>
            <Texte type="label">VERSION {v.numero}</Texte>
            <Nouveautes version={v} />
          </View>
        ))}
      </Carte>
    </Repli>
  );
}
