// Choix des blocs affichés sur l'accueil.
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { C, Carte, Texte } from '@/components/ui';
import { BLOCS_ACCUEIL } from '@/lib/accueil';
import { useStore } from '@/lib/store';

export function PersonnaliserAccueil() {
  const { accueilMasque, basculerBlocAccueil } = useStore();
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: ouvert }} onPress={() => setOuvert(!ouvert)} hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 6 }}>
        <Texte type="petit" couleur={C.text}>
          {ouvert ? 'Fermer ▴' : '⚙️ Personnaliser l’accueil'}
        </Texte>
      </Pressable>
      {ouvert && (
        <Carte>
          <Texte type="petit">Garde seulement ce qui te sert. Rien n’est effacé, tu peux tout remettre ici.</Texte>
          {BLOCS_ACCUEIL.map((b) => (
            <View key={b.cle} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
              <Texte>{b.nom}</Texte>
              <Switch
                accessibilityLabel={`Afficher ${b.nom.replace(/^\S+ /, '')}`}
                value={!accueilMasque?.includes(b.cle)}
                onValueChange={() => basculerBlocAccueil(b.cle)}
                trackColor={{ true: C.accent, false: C.backgroundSelected }}
                thumbColor={C.text}
                // Couleur du rond allumé dans la version iPhone (react-native-web).
                {...{ activeThumbColor: C.text }}
              />
            </View>
          ))}
        </Carte>
      )}
    </>
  );
}
