// Courbe du poids : pesées (points) et tendance sur 7 jours (ligne), avec la cible si elle est proche.
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import { C, Segments, Texte } from '@/components/ui';
import { signe } from '@/lib/progres';
import { courbePoids, decalerJour, ecartJours } from '@/lib/suivi';

type Periode = '30' | '90' | '180' | 'tout';
const H = 170;
const MARGE = { haut: 12, bas: 22, gauche: 34, droite: 8 };
const virgule = (n: number, d = 1) => n.toFixed(d).replace('.', ',');

export interface PropsCourbe {
  pesees: { date: string; poidsKg: number }[];
  cible: number;
  aujourdhui: string;
}

export function TraceCourbe({ pesees, cible, aujourdhui }: PropsCourbe) {
  const [periode, setPeriode] = useState<Periode>('30');
  const [largeur, setLargeur] = useState(0);
  const [choisi, setChoisi] = useState<string | null>(null);

  const depuis = periode === 'tout' ? undefined : decalerJour(aujourdhui, -Number(periode) + 1);
  const pts = courbePoids(pesees, depuis);

  if (pesees.length < 2) {
    return <Texte type="petit">Pèse-toi au moins 2 jours (idéalement chaque matin) pour voir ta courbe apparaître ici.</Texte>;
  }

  const debut = depuis ?? pts[0]?.date ?? aujourdhui;
  const duree = Math.max(1, ecartJours(debut, aujourdhui));
  const valeurs = pts.flatMap((p) => [p.poidsKg, p.tendanceKg]);
  let min = Math.min(...valeurs);
  let max = Math.max(...valeurs);
  const cibleVisible = pts.length > 0 && cible > 0 && cible >= min - 3 && cible <= max + 3;
  if (cibleVisible) {
    min = Math.min(min, cible);
    max = Math.max(max, cible);
  }
  if (max - min < 2) {
    const milieu = (max + min) / 2;
    min = milieu - 1;
    max = milieu + 1;
  }
  const w = largeur - MARGE.gauche - MARGE.droite;
  const h = H - MARGE.haut - MARGE.bas;
  const x = (date: string) => MARGE.gauche + (ecartJours(debut, date) / duree) * w;
  const y = (kg: number) => MARGE.haut + ((max - kg) / (max - min)) * h;
  const ligne = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.tendanceKg).toFixed(1)}`).join(' ');
  const toucher = (px: number) => {
    if (!pts.length || w <= 0) return;
    setChoisi(pts.reduce((m, p) => (Math.abs(x(p.date) - px) < Math.abs(x(m.date) - px) ? p : m)).date);
  };
  const i = pts.findIndex((p) => p.date === choisi);
  const point = i >= 0 ? pts[i] : null;
  const graduations = [max, (max + min) / 2, min];
  const court = (iso: string) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(duree > 330 ? { year: '2-digit' } : {}) });

  return (
    <View style={{ gap: 8 }}>
      <Segments
        valeur={periode}
        onChange={setPeriode}
        options={[
          { valeur: '30', texte: '1 mois' },
          { valeur: '90', texte: '3 mois' },
          { valeur: '180', texte: '6 mois' },
          { valeur: 'tout', texte: 'Tout' },
        ]}
      />
      {pts.length === 0 ? (
        <Texte type="petit">Aucune pesée sur cette période : choisis « Tout » pour voir tes anciennes pesées.</Texte>
      ) : (
      <View
        testID="courbe-poids"
        accessibilityLabel="Courbe de poids. Touche un point pour voir la pesée."
        onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => toucher(e.nativeEvent.locationX)}
        onResponderMove={(e) => toucher(e.nativeEvent.locationX)}
        style={{ height: H }}>
        {largeur > 0 && (
          <Svg width={largeur} height={H} pointerEvents="none">
            {graduations.map((g) => (
              <Line key={g} x1={MARGE.gauche} x2={largeur - MARGE.droite} y1={y(g)} y2={y(g)} stroke={C.bordure} strokeWidth={1} />
            ))}
            {graduations.map((g) => (
              <SvgText key={`t${g}`} x={MARGE.gauche - 4} y={y(g) + 4} fill={C.textSecondary} fontSize={10} textAnchor="end">
                {virgule(g)}
              </SvgText>
            ))}
            {cibleVisible && (
              <>
                <Line x1={MARGE.gauche} x2={largeur - MARGE.droite} y1={y(cible)} y2={y(cible)} stroke={C.orange} strokeWidth={1.5} strokeDasharray="5,4" />
                <SvgText x={largeur - MARGE.droite} y={y(cible) - 4} fill={C.orange} fontSize={10} textAnchor="end">
                  objectif
                </SvgText>
              </>
            )}
            {pts.map((p) => (
              <Circle key={p.date} cx={x(p.date)} cy={y(p.poidsKg)} r={3} fill={C.textSecondary} />
            ))}
            {pts.length > 1 && <Path d={ligne} stroke={C.accent} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />}
            {point && (
              <>
                <Line x1={x(point.date)} x2={x(point.date)} y1={MARGE.haut} y2={H - MARGE.bas} stroke={C.text} strokeWidth={1} />
                <Circle cx={x(point.date)} cy={y(point.poidsKg)} r={6} fill={C.text} />
              </>
            )}
            <SvgText x={MARGE.gauche} y={H - 6} fill={C.textSecondary} fontSize={10}>
              {court(debut)}
            </SvgText>
            <SvgText x={largeur - MARGE.droite} y={H - 6} fill={C.textSecondary} fontSize={10} textAnchor="end">
              {court(aujourdhui)}
            </SvgText>
          </Svg>
        )}
      </View>
      )}
      {point ? (
        <Texte type="petit" couleur={C.text}>
          {court(point.date)} : <Texte type="gras">{virgule(point.poidsKg)} kg</Texte>
          {i > 0 ? ` (${signe(point.poidsKg - pts[i - 1].poidsKg)} depuis la pesée d’avant)` : ''} · tendance {virgule(point.tendanceKg)} kg
        </Texte>
      ) : (
        <Texte type="petit">Points : tes pesées. Ligne de couleur : ta tendance sur 7 jours. Touche la courbe pour lire un jour.</Texte>
      )}
    </View>
  );
}
