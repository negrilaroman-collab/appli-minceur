// Fenêtre pour corriger un repas déjà noté (nom, kcal, macros, moment).
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';

import { Bouton, C, Champ, Choix, Texte } from '@/components/ui';
import type { Repas } from '@/lib/store';

const n = (s: string) => Math.max(0, Number(s.replace(',', '.')) || 0);

type Props = {
  repas: Repas | null;
  moments: { valeur: Repas['moment']; texte: string }[];
  onFermer: () => void;
  onEnregistrer: (id: string, changements: Omit<Repas, 'id' | 'date'>) => void;
  onSupprimer: (id: string) => void;
};

export function ModifierRepas(props: Props) {
  if (!props.repas) return null;
  // La clé recrée le formulaire à chaque repas ouvert, avec ses valeurs de départ.
  return <Formulaire key={props.repas.id} {...props} repas={props.repas} />;
}

function Formulaire({
  repas,
  moments,
  onFermer,
  onEnregistrer,
  onSupprimer,
}: Props & { repas: Repas }) {
  const [nom, setNom] = useState(repas.nom);
  const [kcal, setKcal] = useState(String(repas.kcal));
  const [p, setP] = useState(String(repas.proteinesG));
  const [g, setG] = useState(String(repas.glucidesG));
  const [l, setL] = useState(String(repas.lipidesG));
  const [moment, setMoment] = useState<Repas['moment']>(repas.moment);

  const enregistrer = () => {
    if (!nom.trim() || n(kcal) === 0) {
      Alert.alert('Repas incomplet', 'Indique au moins un nom et les kcal.');
      return;
    }
    onEnregistrer(repas.id, {
      nom: nom.trim(),
      moment,
      kcal: Math.round(n(kcal)),
      proteinesG: Math.round(n(p)),
      glucidesG: Math.round(n(g)),
      lipidesG: Math.round(n(l)),
    });
  };

  const supprimer = () =>
    Alert.alert('Supprimer ce repas ?', repas.nom, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => onSupprimer(repas.id) },
    ]);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onFermer}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <Pressable style={{ flex: 1 }} onPress={onFermer} accessibilityLabel="Fermer" />
        <View style={{ backgroundColor: C.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderColor: C.bordure, borderWidth: 1, maxHeight: '90%' }}>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
            <Texte type="gras">Modifier le repas</Texte>
            <Choix valeur={moment} onChange={setMoment} options={moments} />
            <Champ libelle="ALIMENT OU PLAT" value={nom} onChangeText={setNom} />
            <Champ libelle="KCAL" keyboardType="number-pad" value={kcal} onChangeText={setKcal} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Champ libelle="PROT. (G)" keyboardType="number-pad" value={p} onChangeText={setP} />
              </View>
              <View style={{ flex: 1 }}>
                <Champ libelle="GLUC. (G)" keyboardType="number-pad" value={g} onChangeText={setG} />
              </View>
              <View style={{ flex: 1 }}>
                <Champ libelle="LIP. (G)" keyboardType="number-pad" value={l} onChangeText={setL} />
              </View>
            </View>
            <Bouton titre="Enregistrer" onPress={enregistrer} />
            <Bouton titre="Annuler" secondaire onPress={onFermer} />
            <Pressable onPress={supprimer} hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 6 }}>
              <Texte type="gras" couleur={C.danger}>
                Supprimer ce repas
              </Texte>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
