// Fenêtre pour corriger un repas déjà noté (quantité, nom, kcal, macros, moment, jour) ou le copier.
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';

import { QUANTITES } from '@/components/portion-repas';
import { Bouton, C, Champ, Choix, Segments, Texte } from '@/components/ui';
import { multiplierRepas, type RepasFavori } from '@/lib/repas-rapides';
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

  const auj = aujourdhui();
  const nomJour = (d: string) => (d === auj ? 'Aujourd’hui' : d === decalerJour(auj, -1) ? 'Hier' : new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }));
  const jours = [...new Set([auj, decalerJour(auj, -1), decalerJour(auj, -2), repas.date])].map((d) => ({ valeur: d, texte: nomJour(d) }));

  // Chiffres pour une quantité de 1 : le repas noté, ou ce qui a été corrigé à la main depuis.
  // Sans ça, choisir une quantité effacerait une correction déjà tapée.
  const [base, setBase] = useState<RepasFavori>(repas);
  const corriger = (cle: keyof RepasFavori, texte: string, changer: (t: string) => void) => {
    changer(texte);
    const q = Number(quantite);
    setBase((b) => ({ ...b, [cle]: cle !== 'nom' ? n(texte) / q : / \(×[\d,]+\)$/.test(texte) ? multiplierRepas({ ...b, nom: texte }, 1 / q).nom : texte }));
  };
  const changerQuantite = (q: string) => {
    const v = multiplierRepas(base, Number(q));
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
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16 }}>
            <Texte type="gras" style={{ fontSize: 20 }}>
              Modifier le repas
            </Texte>
            <Pressable accessibilityRole="button" accessibilityLabel="Fermer sans enregistrer" onPress={onFermer} hitSlop={10} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.backgroundSelected }}>
              <Texte type="gras">✕</Texte>
            </Pressable>
          </View>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 20, paddingTop: 12, gap: 12 }} keyboardShouldPersistTaps="handled">
            <Champ libelle="ALIMENT OU PLAT" value={nom} onChangeText={(t) => corriger('nom', t, setNom)} />
            <Texte type="label">QUANTITÉ</Texte>
            <Segments valeur={quantite} onChange={changerQuantite} options={QUANTITES} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(
                [
                  ['KCAL', 'kcal', kcal, setKcal],
                  ['PROT. (G)', 'proteinesG', p, setP],
                  ['GLUC. (G)', 'glucidesG', g, setG],
                  ['LIP. (G)', 'lipidesG', l, setL],
                ] as const
              ).map(([libelle, cle, valeur, changer]) => (
                <View key={cle} style={{ flex: 1 }}>
                  <Champ libelle={libelle} accessibilityLabel={libelle} keyboardType="number-pad" value={valeur} onChangeText={(t) => corriger(cle, t, changer)} selectTextOnFocus style={{ paddingHorizontal: 10 }} />
                </View>
              ))}
            </View>
            <Choix libelle="MOMENT" valeur={moment} onChange={setMoment} options={moments} />
            <Choix libelle="JOUR" valeur={jour} onChange={setJour} options={jours} />
          </ScrollView>
          {/* Toujours visible, sans avoir à défiler. */}
          <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24, gap: 12, borderTopWidth: 1, borderTopColor: C.bordure }}>
            <Bouton titre="Enregistrer" onPress={() => valider((r) => onEnregistrer(repas.id, r))} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Pressable accessibilityRole="button" onPress={() => valider(onDupliquer)} hitSlop={8} style={{ paddingVertical: 8 }}>
                <Texte type="gras">Ajouter une copie</Texte>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => onSupprimer(repas.id)} hitSlop={8} style={{ paddingVertical: 8 }}>
                <Texte type="gras" couleur={C.danger}>
                  Supprimer ce repas
                </Texte>
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
