// Tour de taille : quand la balance stagne, le tour de taille baisse souvent quand même.
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { CourbeMesures } from '@/components/courbe-mesures';
import { Bouton, C, Carte, Champ, Texte } from '@/components/ui';
import { dateFr } from '@/lib/sauvegarde';
import { bilanTourTaille, kgTexte, tourTailleValide } from '@/lib/seance-guidee';
import { useStore } from '@/lib/store';
import { ecartJours } from '@/lib/suivi';

export function CarteTourTaille({ jour }: { jour: string }) {
  const { tourTaille, ajouterTourTaille, supprimerTourTaille } = useStore();
  const [cm, setCm] = useState('');
  const [aide, setAide] = useState(false);
  const liste = tourTaille ?? [];
  const bilan = bilanTourTaille(liste);
  const duJour = liste.find((m) => m.date === jour);
  const ilYa = bilan ? ecartJours(bilan.dernier.date, jour) : 0;

  const noter = () => {
    const v = Number(cm.replace(',', '.'));
    if (!tourTailleValide(v)) return Alert.alert('Tour de taille', 'Entre ton tour de taille en cm, par exemple 98,5.');
    ajouterTourTaille({ date: jour, cm: Math.round(v * 10) / 10 });
    setCm('');
  };

  return (
    <Carte>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Texte type="label">TOUR DE TAILLE</Texte>
        <Pressable onPress={() => setAide(!aide)} hitSlop={8}>
          <Texte type="petit" couleur={C.cyan}>
            {aide ? 'masquer ▴' : 'comment mesurer ▾'}
          </Texte>
        </Pressable>
      </View>
      {aide && (
        <Texte type="petit" couleur={C.text}>
          Le matin, debout, ventre relâché (sans le rentrer). Mètre ruban à l’horizontale, au niveau du nombril, sans serrer. Une fois par semaine suffit.
        </Texte>
      )}
      {bilan ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <View>
            <Texte type="chiffre">{kgTexte(bilan.dernier.cm)} cm</Texte>
            <Texte type="petit">{ilYa === 0 ? 'mesuré aujourd’hui' : `il y a ${ilYa} jour${ilYa > 1 ? 's' : ''}`}</Texte>
          </View>
          {liste.length > 1 && (
            <View style={{ alignItems: 'flex-end' }}>
              <Texte type="chiffre" couleur={bilan.ecartCm < 0 ? C.accent : C.text}>
                {bilan.ecartCm < 0 ? `−${kgTexte(-bilan.ecartCm)}` : bilan.ecartCm > 0 ? `+${kgTexte(bilan.ecartCm)}` : '0'} cm
              </Texte>
              <Texte type="petit">depuis le {dateFr(bilan.depuis)}</Texte>
            </View>
          )}
        </View>
      ) : (
        <Texte type="petit">Mesure ton tour de taille une fois par semaine : même quand la balance ne bouge pas, il baisse souvent. C’est le signe que tu perds du gras.</Texte>
      )}
      <CourbeMesures liste={liste} />
      {bilan && liste.length > 1 && bilan.ecartCm < 0 && (
        <Texte type="petit" couleur={C.accent}>
          Bravo : ton ventre fond, c’est du gras en moins ! 🎯
        </Texte>
      )}
      {(!bilan || ilYa >= 7 || duJour) && (
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Champ keyboardType="decimal-pad" value={cm} onChangeText={setCm} placeholder={duJour ? `Corriger (${kgTexte(duJour.cm)} cm)` : 'Tour de taille (cm)'} />
          </View>
          <Bouton titre="OK" secondaire onPress={noter} />
        </View>
      )}
      {duJour && (
        <Pressable onPress={() => supprimerTourTaille(jour)} hitSlop={6} style={{ alignSelf: 'flex-start' }}>
          <Texte type="petit" couleur={C.textSecondary}>
            Effacer la mesure du jour
          </Texte>
        </Pressable>
      )}
    </Carte>
  );
}
