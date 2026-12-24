// Message qui reste quelques secondes en bas de l'écran, avec « Annuler ».
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';

import { C, Texte } from '@/components/ui';
import { BottomTabInset } from '@/constants/theme';

export interface ActionAnnulable {
  texte: string;
  annuler: () => void;
}

const DUREE_MS = 7000;

export function BandeauAnnuler({ action, onFin }: { action: ActionAnnulable | null; onFin: () => void }) {
  useEffect(() => {
    if (!action) return;
    const minuteur = setTimeout(onFin, DUREE_MS);
    return () => clearTimeout(minuteur);
    // Le compte à rebours ne repart que pour une nouvelle action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action]);
  if (!action) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ position: 'absolute', left: 16, right: 16, bottom: BottomTabInset + 12, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.backgroundSelected, borderColor: C.accent, borderWidth: 1, borderRadius: 16, paddingLeft: 14 }}>
      <Texte type="petit" couleur={C.text} style={{ flex: 1, paddingVertical: 10 }}>
        {action.texte}
      </Texte>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Annuler la dernière action"
        onPress={() => {
          action.annuler();
          onFin();
        }}
        style={{ paddingHorizontal: 14, minHeight: 46, justifyContent: 'center' }}>
        <Texte type="gras" couleur={C.accent}>
          Annuler
        </Texte>
      </Pressable>
    </View>
  );
}
