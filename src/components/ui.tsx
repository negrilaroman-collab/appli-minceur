// Composants d'interface partagés — style « sombre et sportif ».
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { BottomTabInset, Colors, Spacing } from '@/constants/theme';
import { toucher } from '@/lib/toucher';

export const C = Colors.dark;
/** Couleur d'accent principale (vert fluo). */
export const VERT = C.accent;

export function Titre({ children, sousTitre, droite }: { children: ReactNode; sousTitre?: string; droite?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
      <View style={{ gap: 2, flexShrink: 1 }}>
        {sousTitre ? <Text style={styles.surTitre}>{sousTitre.toUpperCase()}</Text> : null}
        <Text style={styles.titre}>{children}</Text>
      </View>
      {droite}
    </View>
  );
}

export function Ecran({
  titre,
  sousTitre,
  droite,
  children,
  defilement = true,
  dessus,
}: {
  titre: string;
  sousTitre?: string;
  /** Petit élément affiché à droite du titre (ex. la série de jours). */
  droite?: ReactNode;
  children: ReactNode;
  defilement?: boolean;
  /** Posé par-dessus tout l'écran, sans défiler (ex. la fête des objectifs). */
  dessus?: ReactNode;
}) {
  const contenu = (
    <>
      <Titre sousTitre={sousTitre} droite={droite}>
        {titre}
      </Titre>
      {children}
    </>
  );
  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        {defilement ? (
          <ScrollView contentContainerStyle={styles.contenu} keyboardShouldPersistTaps="handled">
            {contenu}
          </ScrollView>
        ) : (
          <View style={[styles.contenu, { flex: 1, paddingBottom: 0 }]}>{contenu}</View>
        )}
      </SafeAreaView>
      {dessus}
    </View>
  );
}

export function Carte({ children, accent }: { children: ReactNode; accent?: string }) {
  return <View style={[styles.carte, accent ? { borderColor: accent } : null]}>{children}</View>;
}

export function Texte({
  children,
  type = 'normal',
  couleur,
  style,
  selectionnable,
}: {
  children: ReactNode;
  type?: 'normal' | 'petit' | 'gras' | 'label' | 'chiffre' | 'grosChiffre';
  couleur?: string;
  style?: object;
  /** Appui long pour sélectionner et copier un morceau du texte. */
  selectionnable?: boolean;
}) {
  return <Text selectable={selectionnable} style={[styles[type], couleur ? { color: couleur } : null, style]}>{children}</Text>;
}

export function Bouton({
  titre,
  onPress,
  secondaire,
  couleur,
  desactive,
}: {
  titre: string;
  onPress: () => void;
  secondaire?: boolean;
  couleur?: string;
  desactive?: boolean;
}) {
  const fond = secondaire ? C.backgroundSelected : couleur ?? C.accent;
  return (
    <Pressable
      disabled={desactive}
      onPress={() => {
        toucher('bouton');
        onPress();
      }}
      style={({ pressed }) => [styles.bouton, { backgroundColor: fond, opacity: desactive ? 0.4 : pressed ? 0.75 : 1 }]}>
      <Text style={[styles.boutonTexte, { color: secondaire ? C.text : C.accentText }]}>{titre}</Text>
    </Pressable>
  );
}

export function Champ({ libelle, style, ...props }: TextInputProps & { libelle?: string }) {
  return (
    <View style={{ gap: Spacing.one }}>
      {libelle ? <Text style={styles.label}>{libelle}</Text> : null}
      <TextInput placeholderTextColor={C.textSecondary} style={[styles.champ, style]} {...props} />
    </View>
  );
}

export function Choix<T extends string>({
  libelle,
  options,
  valeur,
  onChange,
}: {
  libelle?: string;
  options: { valeur: T; texte: string }[];
  valeur: T;
  onChange: (v: T) => void;
}) {
  const choisir = (v: T) => {
    toucher('choix');
    onChange(v);
  };
  return (
    <View style={{ gap: Spacing.one }}>
      {libelle ? <Text style={styles.label}>{libelle}</Text> : null}
      <View style={styles.choix}>
        {options.map((o) => {
          const actif = o.valeur === valeur;
          return (
            <Pressable key={o.valeur} onPress={() => choisir(o.valeur)} style={[styles.puce, actif ? styles.puceActive : null]}>
              <Text style={[styles.puceTexte, { color: actif ? C.accentText : C.text }]}>{o.texte}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Onglets segmentés (ex. Photo / Décrire / À la main). */
export function Segments<T extends string>({ options, valeur, onChange }: { options: { valeur: T; texte: string }[]; valeur: T; onChange: (v: T) => void }) {
  const choisir = (v: T) => {
    toucher('choix');
    onChange(v);
  };
  return (
    <View style={styles.segments}>
      {options.map((o) => {
        const actif = o.valeur === valeur;
        return (
          <Pressable key={o.valeur} onPress={() => choisir(o.valeur)} style={[styles.segment, actif ? { backgroundColor: C.accent } : null]}>
            <Text style={[styles.puceTexte, { color: actif ? C.accentText : C.textSecondary, fontWeight: '800' }]}>{o.texte}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Barre({
  libelle,
  valeur,
  cible,
  unite,
  couleur = C.accent,
  decimales = 0,
  plusEstMieux = false,
}: {
  libelle: string;
  valeur: number;
  cible: number;
  unite: string;
  couleur?: string;
  decimales?: number;
  plusEstMieux?: boolean;
}) {
  const ratio = cible > 0 ? Math.min(valeur / cible, 1) : 0;
  const depasse = valeur > cible && !plusEstMieux;
  const fmt = (n: number) => n.toFixed(decimales).replace('.', ',');
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <Text style={styles.label}>{libelle.toUpperCase()}</Text>
      <Text style={styles.chiffre} numberOfLines={1} adjustsFontSizeToFit>
        {decimales ? fmt(valeur) : Math.round(valeur)}
        <Text style={styles.petit}>{` / ${decimales ? String(Number(cible.toFixed(decimales))).replace('.', ',') : cible} ${unite}`}</Text>
      </Text>
      <View style={styles.piste}>
        <View style={[styles.remplissage, { width: `${ratio * 100}%`, backgroundColor: depasse ? C.danger : couleur }]} />
      </View>
    </View>
  );
}

/** Anneau de progression des kcal. */
export function Anneau({ valeur, cible, taille = 210, epaisseur = 16, couleur: choisie, children }: { valeur: number; cible: number; taille?: number; epaisseur?: number; couleur?: string; children?: ReactNode }) {
  const r = (taille - epaisseur) / 2;
  const circonference = 2 * Math.PI * r;
  const ratio = cible > 0 ? Math.min(valeur / cible, 1) : 0;
  const couleur = choisie ?? (valeur > cible ? C.orange : C.accent);
  return (
    <View style={{ width: taille, height: taille, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={taille} height={taille} style={StyleSheet.absoluteFill}>
        <Circle cx={taille / 2} cy={taille / 2} r={r} stroke={C.backgroundSelected} strokeWidth={epaisseur} fill="none" />
        <Circle
          cx={taille / 2}
          cy={taille / 2}
          r={r}
          stroke={couleur}
          strokeWidth={epaisseur}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circonference} ${circonference}`}
          strokeDashoffset={circonference * (1 - ratio)}
          transform={`rotate(-90 ${taille / 2} ${taille / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

/** Barre fine sur une ligne : « Protéines 57/143 g ». Pour les écrans où la place compte. */
export function MiniBarre({
  libelle,
  valeur,
  cible,
  unite,
  couleur = C.accent,
  decimales = 0,
  plusEstMieux = false,
}: {
  libelle: string;
  valeur: number;
  cible: number;
  unite: string;
  couleur?: string;
  decimales?: number;
  plusEstMieux?: boolean;
}) {
  const ratio = cible > 0 ? Math.min(valeur / cible, 1) : 0;
  const fmt = (n: number) => (decimales ? n.toFixed(decimales) : Math.round(n).toLocaleString('fr-FR')).replace('.', ',').replace(/[\u202f\u00a0]/g, ' ');
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6 }}>
        <Text style={styles.petit} numberOfLines={1}>
          {libelle}
        </Text>
        <Text style={[styles.petit, { color: C.text, fontWeight: '800' }]}>
          {fmt(valeur)}
          <Text style={styles.petit}>{` / ${fmt(cible)}${unite ? ` ${unite}` : ''}`}</Text>
        </Text>
      </View>
      <View style={[styles.piste, { height: 6 }]}>
        <View style={[styles.remplissage, { width: `${ratio * 100}%`, backgroundColor: valeur > cible && !plusEstMieux ? C.danger : couleur }]} />
      </View>
    </View>
  );
}

/** Gros bouton carré de l'accueil : une icône (emoji) et un mot. */
export function Raccourci({ icone, titre, onPress, couleur = C.accent }: { icone: string; titre: string; onPress: () => void; couleur?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={titre}
      onPress={onPress}
      style={({ pressed }) => [styles.raccourci, { opacity: pressed ? 0.7 : 1 }]}>
      <View style={[styles.raccourciRond, { backgroundColor: couleur }]}>
        <Text style={{ fontSize: 20 }}>{icone}</Text>
      </View>
      <Text style={styles.raccourciTexte} numberOfLines={1} adjustsFontSizeToFit>
        {titre}
      </Text>
    </Pressable>
  );
}

const CLE_REPLIS = 'appli-minceur/replis-ouverts';

/**
 * Ligne repliable : titre + petit résumé, on touche pour ouvrir le contenu complet.
 * Sert à ranger ce qui n'est pas utile tous les jours sans le cacher.
 * Avec `cle`, l'appli se souvient si la ligne était ouverte (ex. le défi qu'on regarde tous les jours).
 */
export function Repli({
  icone,
  titre,
  resume,
  couleurResume,
  cle,
  children,
}: {
  icone: string;
  titre: string;
  resume?: string;
  couleurResume?: string;
  cle?: string;
  children: ReactNode;
}) {
  const [ouvert, setOuvertLocal] = useState(false);
  useEffect(() => {
    if (!cle) return;
    AsyncStorage.getItem(CLE_REPLIS)
      .then((brut) => {
        if (brut && (JSON.parse(brut) as string[]).includes(cle)) setOuvertLocal(true);
      })
      .catch(() => {});
  }, [cle]);
  const setOuvert = (v: boolean) => {
    setOuvertLocal(v);
    if (!cle) return;
    AsyncStorage.getItem(CLE_REPLIS)
      .then((brut) => {
        const liste = new Set<string>(brut ? JSON.parse(brut) : []);
        if (v) liste.add(cle);
        else liste.delete(cle);
        return AsyncStorage.setItem(CLE_REPLIS, JSON.stringify([...liste]));
      })
      .catch(() => {});
  };
  return (
    <View style={{ gap: Spacing.two }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: ouvert }}
        onPress={() => setOuvert(!ouvert)}
        style={({ pressed }) => [styles.repli, ouvert ? { borderColor: C.textSecondary } : null, { opacity: pressed ? 0.75 : 1 }]}>
        <Text style={{ fontSize: 18 }}>{icone}</Text>
        <Text style={[styles.gras, { flex: 1 }]} numberOfLines={1}>
          {titre}
        </Text>
        {resume ? (
          <Text style={[styles.petit, couleurResume ? { color: couleurResume } : null]} numberOfLines={1}>
            {resume}
          </Text>
        ) : null}
        <Text style={[styles.gras, { color: C.textSecondary }]}>{ouvert ? '▴' : '▾'}</Text>
      </Pressable>
      {ouvert ? children : null}
    </View>
  );
}

const styles = StyleSheet.create({
  raccourci: { flex: 1, alignItems: 'center', gap: 6, backgroundColor: C.backgroundElement, borderRadius: 18, paddingVertical: 12, borderWidth: 1, borderColor: C.bordure },
  raccourciRond: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  raccourciTexte: { color: C.text, fontSize: 12, fontWeight: '800' },
  repli: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.backgroundElement,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: C.bordure,
  },
  contenu: { padding: Spacing.three, gap: Spacing.three, paddingBottom: BottomTabInset + Spacing.four },
  surTitre: { color: C.accent, fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  titre: { color: C.text, fontSize: 32, fontWeight: '900', letterSpacing: -0.5 },
  carte: { backgroundColor: C.backgroundElement, borderRadius: 22, padding: Spacing.three, gap: Spacing.two, borderWidth: 1, borderColor: C.bordure },
  normal: { color: C.text, fontSize: 16, lineHeight: 23 },
  petit: { color: C.textSecondary, fontSize: 13, lineHeight: 19, fontWeight: '500' },
  gras: { color: C.text, fontSize: 16, fontWeight: '800' },
  label: { color: C.textSecondary, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  chiffre: { color: C.text, fontSize: 22, fontWeight: '900' },
  grosChiffre: { color: C.text, fontSize: 48, fontWeight: '900', letterSpacing: -1 },
  bouton: { borderRadius: 16, paddingVertical: 15, paddingHorizontal: 16, alignItems: 'center' },
  boutonTexte: { fontSize: 15, fontWeight: '900', letterSpacing: 0.5, textTransform: 'uppercase' },
  champ: {
    borderWidth: 1,
    borderColor: C.bordure,
    backgroundColor: C.background,
    color: C.text,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  choix: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  puce: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: C.backgroundSelected },
  puceActive: { backgroundColor: C.accent },
  puceTexte: { fontSize: 13, fontWeight: '700' },
  segments: { flexDirection: 'row', backgroundColor: C.backgroundElement, borderRadius: 16, padding: 4, borderWidth: 1, borderColor: C.bordure },
  segment: { flex: 1, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  piste: { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: C.backgroundSelected },
  remplissage: { height: '100%', borderRadius: 4 },
});
