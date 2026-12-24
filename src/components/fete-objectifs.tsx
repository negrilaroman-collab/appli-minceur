// Récompense à chaque objectif du jour rempli, de plus en plus belle : du petit éclat au feu d'artifice.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { C, Texte } from '@/components/ui';
import { nbFaits, texteFete, type CleObjectif, type ObjectifJour } from '@/lib/objectifs-jour';
import { signaler } from '@/lib/signal';

const CLE_FETE = 'appli-minceur/fete-du-jour';
export const COULEURS_OBJECTIF: Record<CleObjectif, string> = { repas: C.accent, proteines: C.orange, eau: C.cyan, bouger: C.jaune };
const TEINTES = Object.values(COULEURS_OBJECTIF);

export interface FeteEnCours {
  /** Nombre d'objectifs remplis : plus il est haut, plus c'est grand. */
  niveau: number;
  nouveaux: ObjectifJour[];
  sansMouvement: boolean;
}

/**
 * Repère les objectifs qui viennent d'être remplis. Ils le sont souvent depuis Repas ou Sport : on attend que
 * l'accueil soit à l'écran (`cache` = une fenêtre est ouverte par-dessus), sinon personne ne verrait la fête.
 */
export function useFeteObjectifs({ jour, objectifs, actif, cache }: { jour: string; objectifs: ObjectifJour[]; actif: boolean; cache: boolean }) {
  const [fete, setFete] = useState<FeteEnCours | null>(null);
  const visible = useIsFocused() && !cache && actif;
  const cles = objectifs.filter((o) => o.fait).map((o) => o.cle).join(',');

  useEffect(() => {
    if (!cles || !visible) return;
    let annule = false;
    const attente = setTimeout(async () => {
      try {
        const [date, vus = ''] = ((await AsyncStorage.getItem(CLE_FETE)) ?? '').split('|');
        const dejaVus = date === jour ? vus.split(',') : [];
        const nouveaux = objectifs.filter((o) => o.fait && !dejaVus.includes(o.cle));
        if (!nouveaux.length) return;
        const sansMouvement = await AccessibilityInfo.isReduceMotionEnabled();
        if (annule) return;
        // Un objectif défait puis refait (verre d'eau retiré) n'est pas fêté deux fois.
        await AsyncStorage.setItem(CLE_FETE, `${jour}|${[...new Set([...dejaVus, ...cles.split(',')])].filter(Boolean).join(',')}`);
        setFete({ niveau: nbFaits(objectifs), nouveaux, sansMouvement });
        signaler(nbFaits(objectifs) >= 3 ? 'fin' : 'court');
      } catch {
        // Pas de fête, rien de grave.
      }
    }, 500);
    return () => {
      annule = true;
      clearTimeout(attente);
    };
    // `objectifs` est recréé à chaque affichage : seuls ceux qui sont remplis comptent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cles, visible, jour]);

  return {
    fete,
    finir: () => setFete(null),
    revoir: () => setFete({ niveau: nbFaits(objectifs), nouveaux: [], sansMouvement: false }),
  };
}

interface Particule {
  x: number;
  y: number;
  dx: number;
  dy: number;
  chute: number;
  /** Départ, entre 0 et 1 de la durée. */
  depart: number;
  taille: number;
  couleur: string;
  emoji?: string;
}

/** Hasard fixe : les mêmes nombres à chaque affichage. */
const hasard = (n: number) => {
  const v = Math.sin(n * 12.9898) * 43758.5453;
  return v - Math.floor(v);
};

function eclat(nb: number, graine: number, o: { x: number; y: number; force: number; depart?: number; teintes?: string[]; emojis?: string[]; de?: number; a?: number; chute?: number }): Particule[] {
  const { de = 0, a = 360, teintes = TEINTES, chute = 160 } = o;
  return Array.from({ length: nb }, (_, i) => {
    const angle = ((de + ((a - de) * (i + hasard(graine + i))) / nb) * Math.PI) / 180;
    const force = o.force * (0.45 + 0.55 * hasard(graine + i * 7 + 1));
    const emoji = o.emojis && i % 5 === 0 ? o.emojis[(i / 5) % o.emojis.length] : undefined;
    return { x: o.x, y: o.y, dx: Math.cos(angle) * force, dy: -Math.sin(angle) * force, chute: chute * (0.6 + hasard(graine + i * 3)), depart: o.depart ?? 0, taille: 6 + Math.round(hasard(graine + i * 5) * 5), couleur: teintes[i % teintes.length], emoji };
  });
}

function particules(f: FeteEnCours, l: number, h: number): Particule[] {
  const teintes = f.nouveaux.length ? f.nouveaux.map((o) => COULEURS_OBJECTIF[o.cle]) : TEINTES;
  const milieu = { x: l / 2, y: h * 0.42 };
  if (f.niveau <= 1) return eclat(22, 1, { ...milieu, force: 130, teintes });
  if (f.niveau === 2) return [...eclat(26, 1, { x: l * 0.3, y: h * 0.45, force: 160 }), ...eclat(26, 90, { x: l * 0.7, y: h * 0.4, force: 160, depart: 0.12 })];
  // Deux canons depuis les coins du bas.
  const canons = [
    ...eclat(32, 1, { x: 0, y: h * 0.8, force: h * 0.62, de: 48, a: 84, emojis: ['⭐'], chute: 260 }),
    ...eclat(32, 200, { x: l, y: h * 0.8, force: h * 0.62, de: 96, a: 132, emojis: ['⭐'], chute: 260 }),
  ];
  if (f.niveau === 3) return canons;
  const or = [C.jaune, C.orange, C.accent];
  return [
    ...canons,
    ...eclat(22, 400, { x: l * 0.25, y: h * 0.25, force: 150, depart: 0.2, teintes: or }),
    ...eclat(22, 500, { x: l * 0.78, y: h * 0.2, force: 150, depart: 0.34, teintes: [C.cyan, C.accent] }),
    ...eclat(26, 600, { x: l * 0.5, y: h * 0.33, force: 200, depart: 0.48, teintes: or, emojis: ['🌟', '🎉', '🏆'] }),
  ];
}

const DUREES = [2200, 2400, 3200, 4200];

/** À poser par-dessus l'écran (`dessus` d'Ecran). Ne bloque aucun appui. */
export function FeteObjectifs({ fete, onFin }: { fete: FeteEnCours; onFin: () => void }) {
  const { width, height } = useWindowDimensions();
  const [t] = useState(() => new Animated.Value(0));
  const [liste] = useState(() => (fete.sansMouvement ? [] : particules(fete, width, height)));
  const { emoji, titre, detail } = texteFete(fete.niveau, fete.nouveaux);

  useEffect(() => {
    const anim = Animated.timing(t, { toValue: 1, duration: DUREES[Math.min(4, Math.max(1, fete.niveau)) - 1], easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' });
    anim.start(({ finished }) => {
      if (finished) onFin();
    });
    return () => anim.stop();
    // Une seule fois, à l'apparition.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const grand = fete.niveau >= 3;
  return (
    <View testID="fete" style={[StyleSheet.absoluteFill, { pointerEvents: 'none', overflow: 'hidden' }]}>
      {liste.map((p, i) => (
        <Confetti key={i} p={p} t={t} sens={i % 2 ? 1 : -1} long={i % 3 === 0} />
      ))}
      <Animated.View
        accessibilityLiveRegion="polite"
        style={{
          position: 'absolute',
          top: height * 0.14,
          alignSelf: 'center',
          alignItems: 'center',
          maxWidth: width - 48,
          gap: 2,
          paddingHorizontal: 22,
          paddingVertical: grand ? 16 : 10,
          borderRadius: 24,
          borderWidth: grand ? 2 : 1,
          borderColor: grand ? C.jaune : C.accent,
          backgroundColor: C.backgroundElement,
          opacity: t.interpolate({ inputRange: [0, 0.06, 0.86, 1], outputRange: [0, 1, 1, 0] }),
          transform: fete.sansMouvement ? [] : [{ scale: t.interpolate({ inputRange: [0, 0.08, 0.13, 1], outputRange: [0.5, grand ? 1.12 : 1.05, 1, 1] }) }],
        }}>
        <Texte style={{ fontSize: grand ? 46 : 28, lineHeight: grand ? 56 : 36 }}>{emoji}</Texte>
        <Texte type={grand ? 'chiffre' : 'gras'} style={{ textAlign: 'center' }}>
          {titre}
        </Texte>
        <Texte type="petit" style={{ textAlign: 'center' }}>
          {detail}
        </Texte>
      </Animated.View>
    </View>
  );
}

function Confetti({ p, t, sens, long }: { p: Particule; t: Animated.Value; sens: number; long: boolean }) {
  const d = p.depart;
  const fin = Math.min(1, d + 0.62);
  const sommet = d + (fin - d) * 0.45;
  // Rien avant le départ (les bornes doivent toujours augmenter).
  const avant = d > 0 ? [0] : [];
  const bornes = (...v: number[]) => [...avant, ...v];
  const valeurs = <T,>(...v: T[]) => [...(d > 0 ? [v[0]] : []), ...v];
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: p.x,
        top: p.y,
        opacity: t.interpolate({ inputRange: bornes(d + 0.0001, d + 0.01, d + (fin - d) * 0.75, fin), outputRange: valeurs(0, 1, 1, 0), extrapolate: 'clamp' }),
        transform: [
          { translateX: t.interpolate({ inputRange: bornes(d + 0.0001, sommet, fin), outputRange: valeurs(0, p.dx * 0.85, p.dx), extrapolate: 'clamp' }) },
          { translateY: t.interpolate({ inputRange: bornes(d + 0.0001, d + (sommet - d) * 0.5, sommet, fin), outputRange: valeurs(0, p.dy * 0.75, p.dy, p.dy + p.chute), extrapolate: 'clamp' }) },
          { rotate: t.interpolate({ inputRange: bornes(d + 0.0001, fin), outputRange: valeurs('0deg', `${sens * 540}deg`), extrapolate: 'clamp' }) },
        ],
      }}>
      {p.emoji ? <Texte style={{ fontSize: 20, lineHeight: 26 }}>{p.emoji}</Texte> : <View style={{ width: p.taille, height: long ? p.taille * 1.7 : p.taille, borderRadius: long ? 2 : p.taille / 2, backgroundColor: p.couleur }} />}
    </Animated.View>
  );
}
