// Voix pendant une séance : bouton pour l'activer, et lecture des annonces.
import { useEffect } from 'react';
import { Pressable } from 'react-native';

import { C, Texte } from '@/components/ui';
import { useStore } from '@/lib/store';
import { dire, taire } from '@/lib/voix';

export function BoutonVoix() {
  const { voixSport, definirVoix } = useStore();
  return (
    <Pressable
      onPress={() => {
        // Dit tout de suite quelque chose : Safari n'autorise la voix qu'après un appui.
        if (voixSport) taire();
        else dire('Voix activée');
        definirVoix(!voixSport);
      }}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: !!voixSport }}
      accessibilityLabel="Voix qui annonce les exercices"
      style={{ alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: voixSport ? C.accent : C.backgroundSelected }}>
      <Texte type="petit" couleur={voixSport ? C.accentText : C.text}>
        {voixSport ? '🔊 Voix activée' : '🔇 Voix coupée'}
      </Texte>
    </Pressable>
  );
}

/** Dit `annonce` quand elle change (ou `etape`), si la voix est activée. Se tait en quittant la séance. */
export function useAnnonce(annonce: string | null, etape = 0) {
  const { voixSport } = useStore();
  useEffect(() => {
    if (voixSport && annonce) dire(annonce);
    // `voixSport` absent exprès : activer la voix dit déjà « Voix activée ».
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [annonce, etape]);
  useEffect(() => taire, []);
}
