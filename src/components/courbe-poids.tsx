// Carte Poids de l'accueil : la courbe et l'entrée vers l'écran « Mon suivi ».
import { useState } from 'react';
import { View } from 'react-native';

import { MonSuivi } from '@/components/mon-suivi';
import { TraceCourbe, type PropsCourbe } from '@/components/trace-courbe';
import { Bouton } from '@/components/ui';

export function CourbePoids(props: PropsCourbe) {
  const [suivi, setSuivi] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <TraceCourbe {...props} />
      <Bouton titre="Voir tout mon suivi" secondaire onPress={() => setSuivi(true)} />
      <MonSuivi visible={suivi} onFermer={() => setSuivi(false)} />
    </View>
  );
}
