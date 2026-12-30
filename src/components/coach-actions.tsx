// Ce qu'on peut faire avec une réponse du coach : ajouter ses plats au journal, la copier, la partager.
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Alert, Pressable, Share, View } from 'react-native';

import { C, Texte } from '@/components/ui';
import type { PlatCoach } from '@/lib/coach-plats';
import { libelleMoment } from '@/lib/moments';
import type { Repas } from '@/lib/store';

/** Un plat du coach, avec son bouton « + Ajouter » (ou « ✓ Ajouté » une fois dans le journal). */
export function PlatDuCoach({ plat, alertes = [], ajoute, onAjouter, onAnnuler }: { plat: PlatCoach; alertes?: string[]; ajoute?: Repas; onAjouter: () => void; onAnnuler: () => void }) {
  return (
    <View
      style={{
        alignSelf: 'stretch',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: C.backgroundElement,
        borderColor: ajoute ? C.accent : C.bordure,
        borderWidth: 1,
        borderRadius: 14,
        paddingLeft: 12,
        paddingRight: 8,
        paddingVertical: 8,
      }}>
      <View style={{ flex: 1 }}>
        <Texte type="gras" style={{ fontSize: 14 }}>
          {ajoute?.nom ?? plat.nom}
        </Texte>
        <Texte type="petit" couleur={ajoute ? C.accent : C.textSecondary}>
          {ajoute ? `✓ ${ajoute.kcal} kcal ${libelleMoment(ajoute.moment)}` : `${plat.kcal} kcal${plat.proteinesG ? ` · ${plat.proteinesG} g de protéines` : ''}`}
        </Texte>
        {alertes.length > 0 && (
          <Texte type="petit" couleur={C.orange}>
            ⚠️ Contient peut-être : {alertes.join(', ')}. Vérifie les ingrédients.
          </Texte>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={ajoute ? `Annuler l’ajout de ${plat.nom}` : `Ajouter ${plat.nom} au journal`}
        onPress={ajoute ? onAnnuler : onAjouter}
        hitSlop={6}
        style={({ pressed }) => ({ borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: ajoute ? C.backgroundSelected : C.accent, opacity: pressed ? 0.7 : 1 })}>
        <Texte type="gras" couleur={ajoute ? C.text : C.accentText} style={{ fontSize: 14 }}>
          {ajoute ? 'Annuler' : '+ Ajouter'}
        </Texte>
      </Pressable>
    </View>
  );
}

type ActionsReponse = {
  texte: string;
  /** Réponse déjà gardée dans « Mon coach » ? */
  gardee?: boolean;
  onGarder?: () => void;
  /** Redemander une réponse différente (dernière réponse seulement). */
  onAutre?: () => void;
};

/** Boutons discrets sous une réponse : Copier, Partager, Garder, Autre réponse. */
export function CopierPartager({ texte, gardee, onGarder, onAutre }: ActionsReponse) {
  const [copie, setCopie] = useState(false);
  useEffect(() => {
    if (!copie) return;
    const t = setTimeout(() => setCopie(false), 2000);
    return () => clearTimeout(t);
  }, [copie]);

  const copier = async () => {
    const ok = await Clipboard.setStringAsync(texte).catch(() => false);
    if (ok) setCopie(true);
    else Alert.alert('Copie impossible', 'Appuie longtemps sur le message pour le sélectionner, puis touche « Copier ».');
  };
  const partager = () => Share.share({ message: texte }).catch(() => {});

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 8, paddingHorizontal: 6 }}>
      <Pressable accessibilityRole="button" onPress={copier} hitSlop={10}>
        <Texte type="petit" couleur={copie ? C.accent : C.textSecondary}>
          {copie ? '✓ Copié' : '📋 Copier'}
        </Texte>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={partager} hitSlop={10}>
        <Texte type="petit">↗ Partager</Texte>
      </Pressable>
      {onGarder && (
        <Pressable accessibilityRole="button" onPress={onGarder} hitSlop={10}>
          <Texte type="petit" couleur={gardee ? C.accent : C.textSecondary}>
            {gardee ? '✓ Gardée' : '📌 Garder'}
          </Texte>
        </Pressable>
      )}
      {onAutre && (
        <Pressable accessibilityRole="button" accessibilityLabel="Autre réponse" onPress={onAutre} hitSlop={10}>
          <Texte type="petit">🔄 Autre</Texte>
        </Pressable>
      )}
    </View>
  );
}
