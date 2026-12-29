// Fenêtre « Ajouter au journal » : un plat estimé par le coach, déjà rempli, à ajuster si besoin puis valider.
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, View } from 'react-native';

import { Bouton, C, Champ, Choix, Segments, Texte } from '@/components/ui';
import { platPourJournal, type PlatCoach } from '@/lib/coach-plats';
import { MOMENTS, momentParDefaut } from '@/lib/moments';
import { aujourdhui, type Repas } from '@/lib/store';
import { decalerJour } from '@/lib/suivi';

const QUANTITES = [
  { valeur: '0.5', texte: 'La moitié' },
  { valeur: '1', texte: '1 part' },
  { valeur: '1.5', texte: '1,5' },
  { valeur: '2', texte: '2 parts' },
];
const n = (s: string) => Math.max(0, Math.round(Number(s.replace(',', '.')) || 0));

type Props = {
  plat: PlatCoach | null;
  /** kcal restantes aujourd'hui, avant ce plat. */
  reste: number;
  onFermer: () => void;
  onAjouter: (r: Omit<Repas, 'id'>) => void;
};

export function AjouterPlat(props: Props) {
  if (!props.plat) return null;
  return <Formulaire {...props} plat={props.plat} />;
}

function Formulaire({ plat, reste, onFermer, onAjouter }: Props & { plat: PlatCoach }) {
  const [quantite, setQuantite] = useState('1');
  const [nom, setNom] = useState(plat.nom);
  const [kcal, setKcal] = useState(String(plat.kcal));
  const [p, setP] = useState(String(plat.proteinesG));
  const [g, setG] = useState(String(plat.glucidesG));
  const [l, setL] = useState(String(plat.lipidesG));
  const [moment, setMoment] = useState<Repas['moment']>(plat.moment ?? momentParDefaut());
  const [jour, setJour] = useState<'aujourdhui' | 'hier'>('aujourdhui');

  const changerQuantite = (q: string) => {
    const avant = platPourJournal(plat, Number(quantite));
    const v = platPourJournal(plat, Number(q));
    // Une valeur corrigée à la main suit la quantité au lieu de revenir à l'estimation du coach.
    const suivre = (texte: string, a: number, b: number) => String(n(texte) === a ? b : Math.round((n(texte) * Number(q)) / Number(quantite)));
    setQuantite(q);
    if (nom === avant.nom) setNom(v.nom);
    setKcal(suivre(kcal, avant.kcal, v.kcal));
    setP(suivre(p, avant.proteinesG, v.proteinesG));
    setG(suivre(g, avant.glucidesG, v.glucidesG));
    setL(suivre(l, avant.lipidesG, v.lipidesG));
  };

  const ajouter = () => {
    if (!nom.trim() || n(kcal) === 0) {
      Alert.alert('Repas incomplet', 'Indique au moins un nom et les kcal.');
      return;
    }
    const auj = aujourdhui();
    onAjouter({ date: jour === 'hier' ? decalerJour(auj, -1) : auj, moment, nom: nom.trim(), kcal: n(kcal), proteinesG: n(p), glucidesG: n(g), lipidesG: n(l) });
  };

  const apres = reste - n(kcal);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onFermer}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <Pressable style={{ flex: 1 }} onPress={onFermer} accessibilityLabel="Fermer" />
        <View style={{ backgroundColor: C.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderColor: C.bordure, borderWidth: 1, maxHeight: '90%' }}>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
            <Texte type="gras" style={{ fontSize: 20 }}>
              Ajouter à mon journal
            </Texte>
            <Champ libelle="PLAT" value={nom} onChangeText={setNom} />
            <Segments valeur={quantite} onChange={changerQuantite} options={QUANTITES} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(
                [
                  ['KCAL', kcal, setKcal],
                  ['PROT. (G)', p, setP],
                  ['GLUC. (G)', g, setG],
                  ['LIP. (G)', l, setL],
                ] as const
              ).map(([libelle, valeur, changer]) => (
                <View key={libelle} style={{ flex: 1 }}>
                  <Champ libelle={libelle} accessibilityLabel={libelle} keyboardType="number-pad" value={valeur} onChangeText={changer} selectTextOnFocus />
                </View>
              ))}
            </View>
            <Choix valeur={moment} onChange={setMoment} options={MOMENTS} />
            <Choix
              valeur={jour}
              onChange={setJour}
              options={[
                { valeur: 'aujourdhui', texte: 'Aujourd’hui' },
                { valeur: 'hier', texte: 'Hier' },
              ]}
            />
            {jour === 'aujourdhui' && (
              <Texte type="petit" couleur={apres >= 0 ? C.accent : C.orange}>
                {apres >= 0 ? `Il te restera ${apres} kcal aujourd’hui.` : `Ça fait ${-apres} kcal au-dessus de ton objectif du jour.`}
              </Texte>
            )}
            <Bouton titre={`Ajouter ${n(kcal)} kcal`} onPress={ajouter} />
            <Bouton titre="Annuler" secondaire onPress={onFermer} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
