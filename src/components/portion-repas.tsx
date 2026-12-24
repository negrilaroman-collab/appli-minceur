// Petite fenêtre « combien ? » avant d'ajouter un repas récent, un favori ou une boisson.
import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';

import { Bouton, C, Segments, Texte } from '@/components/ui';
import { multiplierRepas, type RepasFavori } from '@/lib/repas-rapides';

export const QUANTITES = [
  { valeur: '0.5', texte: 'Moitié' },
  { valeur: '1', texte: '1' },
  { valeur: '1.5', texte: '1,5' },
  { valeur: '2', texte: '2' },
];

type Props = {
  titre: string;
  repas: RepasFavori | null;
  /** Où il va être rangé, ex. « au déjeuner, hier ». */
  detail?: string;
  onFermer: () => void;
  onAjouter: (r: RepasFavori) => void;
};

export function PortionRepas(props: Props) {
  if (!props.repas) return null;
  return <Fenetre {...props} repas={props.repas} />;
}

function Fenetre({ titre, repas, detail, onFermer, onAjouter }: Props & { repas: RepasFavori }) {
  const [quantite, setQuantite] = useState('1');
  const r = multiplierRepas(repas, Number(quantite));
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onFermer}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <Pressable style={{ flex: 1 }} onPress={onFermer} accessibilityLabel="Fermer" />
        <View style={{ backgroundColor: C.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderColor: C.bordure, borderWidth: 1, padding: 20, paddingBottom: 34, gap: 12 }}>
          <Texte type="label">{titre.toUpperCase()}</Texte>
          <View>
            <Texte type="gras" style={{ fontSize: 18 }}>
              {repas.nom}
            </Texte>
            <Texte type="petit">
              {detail ? `${detail} · ` : ''}P {r.proteinesG} g · G {r.glucidesG} g · L {r.lipidesG} g
            </Texte>
          </View>
          <Segments valeur={quantite} onChange={setQuantite} options={QUANTITES} />
          <Bouton titre={`Ajouter ${r.kcal} kcal`} onPress={() => onAjouter(r)} />
          <Bouton titre="Annuler" secondaire onPress={onFermer} />
        </View>
      </View>
    </Modal>
  );
}
