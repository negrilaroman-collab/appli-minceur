// Fenêtre pour corriger un repas déjà noté (quantité, nom, kcal, macros, moment, jour) ou le copier.
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';

import { QUANTITES } from '@/components/portion-repas';
import { Bouton, C, Champ, Choix, Segments, Texte } from '@/components/ui';
import { disponible } from '@/lib/essai';
import { multiplierRepas } from '@/lib/repas-rapides';
import { aujourdhui, type Repas } from '@/lib/store';
import { decalerJour } from '@/lib/suivi';

const n = (s: string) => Math.max(0, Number(s.replace(',', '.')) || 0);

type Props = {
  repas: Repas | null;
  moments: { valeur: Repas['moment']; texte: string }[];
  onFermer: () => void;
  onEnregistrer: (id: string, changements: Omit<Repas, 'id'>) => void;
  /** Ajoute une copie, sans toucher au repas d'origine. */
  onDupliquer: (r: Omit<Repas, 'id'>) => void;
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
  onDupliquer,
  onSupprimer,
}: Props & { repas: Repas }) {
  const [nom, setNom] = useState(repas.nom);
  const [kcal, setKcal] = useState(String(repas.kcal));
  const [p, setP] = useState(String(repas.proteinesG));
  const [g, setG] = useState(String(repas.glucidesG));
  const [l, setL] = useState(String(repas.lipidesG));
  const [moment, setMoment] = useState<Repas['moment']>(repas.moment);
  const [jour, setJour] = useState(repas.date);
  const [quantite, setQuantite] = useState('1');

  const complet = disponible('modifier'); // sinon : nom, kcal, macros et moment seulement
  const auj = aujourdhui();
  const nomJour = (d: string) => (d === auj ? 'Aujourd’hui' : d === decalerJour(auj, -1) ? 'Hier' : new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }));
  const jours = [...new Set([auj, decalerJour(auj, -1), decalerJour(auj, -2), repas.date])].map((d) => ({ valeur: d, texte: nomJour(d) }));

  // La quantité repart toujours du repas noté : appuyer sur « 2 » puis « 1 » remet les chiffres d'origine.
  const changerQuantite = (q: string) => {
    const v = multiplierRepas(repas, Number(q));
    setQuantite(q);
    setNom(v.nom);
    setKcal(String(v.kcal));
    setP(String(v.proteinesG));
    setG(String(v.glucidesG));
    setL(String(v.lipidesG));
  };

  const valider = (suite: (r: Omit<Repas, 'id'>) => void) => {
    if (!nom.trim() || n(kcal) === 0) {
      Alert.alert('Repas incomplet', 'Indique au moins un nom et les kcal.');
      return;
    }
    suite({
      date: jour,
      nom: nom.trim(),
      moment,
      kcal: Math.round(n(kcal)),
      proteinesG: Math.round(n(p)),
      glucidesG: Math.round(n(g)),
      lipidesG: Math.round(n(l)),
    });
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onFermer}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <Pressable style={{ flex: 1 }} onPress={onFermer} accessibilityLabel="Fermer" />
        <View style={{ backgroundColor: C.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderColor: C.bordure, borderWidth: 1, maxHeight: '90%' }}>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
            <Texte type="gras">Modifier le repas</Texte>
            {complet && (
              <>
                <Texte type="label">J’EN AI MANGÉ (PAR RAPPORT À CE QUI EST NOTÉ)</Texte>
                <Segments valeur={quantite} onChange={changerQuantite} options={QUANTITES} />
              </>
            )}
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
            <Choix libelle="MOMENT" valeur={moment} onChange={setMoment} options={moments} />
            {complet && <Choix libelle="JOUR" valeur={jour} onChange={setJour} options={jours} />}
            <Bouton titre="Enregistrer" onPress={() => valider((r) => onEnregistrer(repas.id, r))} />
            {complet && <Bouton titre="Ajouter une copie" secondaire onPress={() => valider(onDupliquer)} />}
            <Bouton titre="Annuler" secondaire onPress={onFermer} />
            <Pressable onPress={() => onSupprimer(repas.id)} hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 6 }}>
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
