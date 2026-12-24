// Petite courbe d'une mesure en cm (tour de taille, hanches…), sans réglage.
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';

import { C } from '@/components/ui';
import { virgule } from '@/lib/progres';
import type { TourTaille } from '@/lib/seance-guidee';
import { ecartJours } from '@/lib/suivi';

const H = 90;
const BORD = 22;
const court = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export function CourbeMesures({ liste }: { liste: TourTaille[] }) {
  const [largeur, setLargeur] = useState(0);
  if (liste.length < 2) return null;
  const premier = liste[0];
  const dernier = liste[liste.length - 1];
  const min = Math.min(...liste.map((m) => m.cm));
  const max = Math.max(...liste.map((m) => m.cm));
  const duree = Math.max(1, ecartJours(premier.date, dernier.date));
  const x = (d: string) => BORD + (ecartJours(premier.date, d) / duree) * (largeur - 2 * BORD);
  // Écart minuscule : ligne au milieu plutôt qu'une fausse montagne.
  const y = (cm: number) => (max - min < 0.5 ? H / 2 : 24 + ((max - cm) / (max - min)) * (H - 52));
  return (
    <View
      accessibilityLabel={`Courbe : ${virgule(premier.cm)} cm le ${court(premier.date)}, ${virgule(dernier.cm)} cm le ${court(dernier.date)}`}
      onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
      style={{ height: H }}>
      {largeur > 0 && (
        <Svg width={largeur} height={H}>
          <Path d={liste.map((m, i) => `${i ? 'L' : 'M'}${x(m.date).toFixed(1)},${y(m.cm).toFixed(1)}`).join(' ')} stroke={C.accent} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          {liste.map((m) => (
            <Circle key={m.date} cx={x(m.date)} cy={y(m.cm)} r={3.5} fill={C.accent} />
          ))}
          {[premier, dernier].map((m, i) => (
            <SvgText key={i} x={x(m.date)} y={y(m.cm) - 9} fill={C.text} fontSize={11} fontWeight="700" textAnchor="middle">
              {virgule(m.cm)}
            </SvgText>
          ))}
          {[premier, dernier].map((m, i) => (
            <SvgText key={`d${i}`} x={x(m.date)} y={H - 4} fill={C.textSecondary} fontSize={10} textAnchor="middle">
              {court(m.date)}
            </SvgText>
          ))}
        </Svg>
      )}
    </View>
  );
}
