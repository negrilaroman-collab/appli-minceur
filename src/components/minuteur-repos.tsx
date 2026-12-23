// Minuteur de repos entre deux séries, avec vibration à la fin.
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { C, Texte } from '@/components/ui';
import { formatMinuteur } from '@/lib/exercices';
import { preparerSignal, signaler } from '@/lib/signal';

export function MinuteurRepos({ secondes }: { secondes: number }) {
  const [fin, setFin] = useState<number | null>(null);
  const [reste, setReste] = useState(secondes);

  useEffect(() => {
    if (fin === null) return;
    const id = setInterval(() => {
      const r = (fin - Date.now()) / 1000;
      if (r <= 0) {
        clearInterval(id);
        setFin(null);
        setReste(secondes);
        signaler('fin');
      } else setReste(r);
    }, 250);
    return () => clearInterval(id);
  }, [fin, secondes]);

  const enCours = fin !== null;
  const demarrer = () => {
    preparerSignal();
    setReste(secondes);
    setFin(Date.now() + secondes * 1000);
  };
  const arreter = () => {
    setFin(null);
    setReste(secondes);
  };

  return (
    <Pressable
      onPress={enCours ? arreter : demarrer}
      accessibilityRole="button"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.backgroundSelected, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, alignSelf: 'flex-start' }}>
      <Texte type="gras" couleur={enCours ? C.orange : C.accent}>
        {enCours ? `⏱ ${formatMinuteur(reste)}` : `⏱ Repos ${secondes} s`}
      </Texte>
      <View>
        <Texte type="petit">{enCours ? 'touche pour arrêter' : 'touche pour lancer'}</Texte>
      </View>
    </Pressable>
  );
}
