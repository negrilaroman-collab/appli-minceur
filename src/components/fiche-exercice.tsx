// Une ligne d'exercice qui s'ouvre : animation, consigne, vidéo, et (dans le programme) remplacement.
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { AnimationExercice } from '@/components/animation-exercice';
import { MinuteurRepos } from '@/components/minuteur-repos';
import { C, Texte } from '@/components/ui';
import { animationExercice } from '@/lib/animations-exercices';
import { CATALOGUE } from '@/lib/catalogue';
import { consigneExercice, lienVideo } from '@/lib/exercices';

export function LigneExercice({
  nom,
  detail,
  droite,
  reposS,
  remplacement,
}: {
  nom: string;
  detail: string;
  droite?: string;
  reposS?: number;
  remplacement?: { options: string[]; original?: string; choisir: (nom: string | null) => void };
}) {
  const [ouvert, setOuvert] = useState(false);
  const [change, setChange] = useState(false);
  const animation = ouvert ? animationExercice(nom) : null;
  const choisir = (n: string | null) => {
    setChange(false);
    remplacement?.choisir(n);
  };
  return (
    <View style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.bordure, gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: ouvert }}
        onPress={() => setOuvert(!ouvert)}
        style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Texte>{nom}</Texte>
          <Texte type="petit">{detail}</Texte>
        </View>
        {droite ? (
          <Texte type="gras" couleur={C.accent} style={{ flexShrink: 1, maxWidth: '45%', textAlign: 'right' }}>
            {droite}
          </Texte>
        ) : null}
        <Texte type="gras" couleur={C.textSecondary}>
          {ouvert ? '▴' : '▾'}
        </Texte>
      </Pressable>
      {ouvert && (
        <View style={{ gap: 10 }}>
          {animation && <AnimationExercice animation={animation} />}
          <Texte type="petit" couleur={C.text}>
            {consigneExercice(nom)}
          </Texte>
          <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
            {reposS ? <MinuteurRepos secondes={reposS} /> : null}
            <Pressable onPress={() => Linking.openURL(lienVideo(nom))} hitSlop={8} accessibilityRole="link">
              <Texte type="gras" couleur={C.cyan}>
                ▶ Vraie vidéo
              </Texte>
            </Pressable>
            {remplacement && (remplacement.options.length > 0 || remplacement.original) ? (
              <Pressable onPress={() => setChange(!change)} hitSlop={8} accessibilityRole="button">
                <Texte type="gras" couleur={C.orange}>
                  ⇄ Remplacer
                </Texte>
              </Pressable>
            ) : null}
          </View>
          {change && remplacement && (
            <View style={{ gap: 6 }}>
              <Texte type="petit">Ça fait mal, pas le matériel, ou juste envie de changer ? Ton choix est gardé pour tout le programme.</Texte>
              {remplacement.original ? <OptionExo nom={remplacement.original} detail="l’exercice prévu au départ" onPress={() => choisir(null)} /> : null}
              {remplacement.options
                .filter((n) => n !== remplacement.original)
                .map((n) => (
                  <OptionExo key={n} nom={n} detail={[CATALOGUE[n].muscles, CATALOGUE[n].note].filter(Boolean).join(' · ')} onPress={() => choisir(n)} />
                ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

function OptionExo({ nom, detail, onPress }: { nom: string; detail: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ backgroundColor: C.backgroundSelected, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, opacity: pressed ? 0.7 : 1 })}>
      <Texte type="gras">{nom}</Texte>
      <Texte type="petit">{detail}</Texte>
    </Pressable>
  );
}
