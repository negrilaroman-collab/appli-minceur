// Lecteur de séance minutée : échauffement, étirements, bonus, cardio du programme, séances créées soi-même.
// Le temps est calculé avec l'horloge : si le téléphone se verrouille, on retombe au bon endroit.
import { useEffect, useRef, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, View } from 'react-native';

import { AnimationExercice } from '@/components/animation-exercice';
import { Anneau, Bouton, C, MiniBarre, Texte } from '@/components/ui';
import { BoutonVoix, useAnnonce } from '@/components/voix-seance';
import { animationExercice } from '@/lib/animations-exercices';
import { dureeTotale, segmentAuTemps, type Segment } from '@/lib/circuits';
import { useEcranAllume } from '@/lib/ecran-allume';
import { consigneExercice, formatMinuteur } from '@/lib/exercices';
import { preparerSignal, signaler } from '@/lib/signal';
import { direEtape } from '@/lib/voix-texte';

type Props = {
  titre: string;
  segments: Segment[];
  onFermer: () => void;
  /** Appelé une fois à la fin (ou si on arrête en gardant ce qui est fait), avec la durée réelle. */
  onFini: (dureeMin: number) => void;
  /** kcal estimées pour cette durée, affichées à la fin. */
  kcal?: (dureeMin: number) => number;
  /** Quand quelque chose suit (échauffement → séance) : bouton de fin et lien pour passer directement. */
  suite?: { bouton: string; passer: string; action: () => void };
};

export function LecteurCircuit({ titre, segments, onFermer, onFini, kcal, suite }: Props) {
  useEcranAllume();
  const total = dureeTotale(segments);
  // Temps réellement passé = accumule + (maintenant − depuis). `saut` = secondes ajoutées ou retirées en changeant d'étape.
  const [chrono, setChrono] = useState<{ accumule: number; depuis: number | null; saut: number }>(() => ({ accumule: 0, depuis: Date.now(), saut: 0 }));
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const reel = chrono.accumule + (chrono.depuis !== null ? Math.max(0, maintenant - chrono.depuis) / 1000 : 0);
  const position = Math.max(0, reel + chrono.saut);
  const actuel = segmentAuTemps(segments, position);
  const indice = actuel?.indice ?? segments.length;
  const enPause = chrono.depuis === null;
  // Au retour d'un téléphone verrouillé, on ne compte pas le temps passé après la fin.
  // Moins de 30 s (tout a été passé) : rien à noter.
  const passe = total - chrono.saut;
  const dureeFinale = actuel ? null : passe < 30 ? 0 : Math.max(1, Math.round(passe / 60));

  useEffect(() => {
    preparerSignal();
  }, []);

  useEffect(() => {
    if (enPause || dureeFinale !== null) return;
    const id = setInterval(() => setMaintenant(Date.now()), 200);
    return () => clearInterval(id);
  }, [enPause, dureeFinale]);

  // Signal à chaque changement d'étape, et fin de la séance.
  const vu = useRef(0);
  const finir = useRef(onFini);
  useEffect(() => {
    finir.current = onFini;
  }, [onFini]);
  useEffect(() => {
    if (indice === vu.current) return;
    vu.current = indice;
    if (indice < segments.length) return signaler('court');
    signaler('fin');
    if (dureeFinale) finir.current(dureeFinale);
  }, [indice, segments.length, dureeFinale]);

  const pause = () => {
    const t = Date.now();
    preparerSignal();
    setMaintenant(t);
    setChrono((c) => (c.depuis === null ? { ...c, depuis: t } : { ...c, accumule: c.accumule + (t - c.depuis) / 1000, depuis: null }));
  };
  const allerA = (seconde: number) => {
    preparerSignal();
    setChrono((c) => ({ ...c, saut: c.saut + seconde - position }));
  };
  const suivant = () => actuel && allerA(actuel.debut + segments[actuel.indice].secondes);
  const precedent = () => {
    if (!actuel) return;
    // Au début d'une étape, on revient à la précédente ; sinon on recommence celle en cours.
    const retour = position - actuel.debut < 3 && actuel.indice > 0 ? segments[actuel.indice - 1].secondes : 0;
    allerA(actuel.debut - retour);
  };
  const quitter = () => {
    if (dureeFinale !== null || suite || reel < 60) return onFermer();
    const minutes = Math.round(reel / 60);
    Alert.alert('Arrêter la séance ?', `Tu as déjà fait ${minutes} min : tu peux les garder dans ton journal.`, [
      { text: 'Continuer', style: 'cancel' },
      { text: 'Arrêter sans garder', style: 'destructive', onPress: onFermer },
      {
        text: `Garder ${minutes} min`,
        onPress: () => {
          // Le minuteur a pu finir derrière cette fenêtre : la séance est alors déjà notée.
          if (vu.current < segments.length) onFini(minutes);
          onFermer();
        },
      },
    ]);
  };

  const s = actuel ? segments[actuel.indice] : null;
  // Pendant le repos ou la préparation, on montre déjà l'exercice qui arrive.
  const ensuite = actuel ? segments.slice(actuel.indice + 1).find((x) => x.type === 'effort') : undefined;
  // `indice` dans l'annonce : deux étapes de suite peuvent avoir le même nom.
  useAnnonce(s ? direEtape(s, ensuite?.nom) : suite ? null : 'Séance terminée, bravo !', indice);
  const montre = s?.type === 'effort' ? s : ensuite;
  const animation = montre ? animationExercice(montre.nom) : null;
  const efforts = segments.filter((x) => x.type === 'effort');
  const nomEtape = (x: Segment) => (x.precision ? `${x.nom} · ${x.precision}` : x.nom);

  return (
    <Modal visible animationType="slide" onRequestClose={quitter}>
      <View style={{ flex: 1, backgroundColor: C.background }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 44, gap: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <Texte type="label" couleur={C.orange} style={{ flexShrink: 1 }}>
              {titre.toUpperCase()}
            </Texte>
            <Pressable onPress={quitter} hitSlop={10} accessibilityRole="button" accessibilityLabel="Quitter la séance">
              <Texte type="gras" couleur={C.textSecondary}>
                ✕ Quitter
              </Texte>
            </Pressable>
          </View>

          {s && actuel ? (
            <>
              <BoutonVoix />
              <MiniBarre libelle={`Reste ${formatMinuteur(total - position)}`} valeur={efforts.length - segments.slice(actuel.indice).filter((x) => x.type === 'effort').length + (s.type === 'effort' ? 1 : 0)} cible={efforts.length} unite="" couleur={C.cyan} plusEstMieux />
              <View style={{ alignItems: 'center', gap: 4 }}>
                <Texte type="chiffre" style={{ textAlign: 'center' }}>
                  {s.nom}
                </Texte>
                {s.precision ? <Texte couleur={C.cyan}>{s.precision}</Texte> : null}
              </View>
              <View style={{ alignItems: 'center' }}>
                <Anneau valeur={actuel.reste} cible={s.secondes} taille={150} epaisseur={12}>
                  <Texte type="grosChiffre" couleur={s.type === 'effort' ? C.accent : C.orange} style={{ fontSize: 40 }}>
                    {formatMinuteur(actuel.reste)}
                  </Texte>
                </Anneau>
              </View>
              {ensuite && (
                <Texte type="petit" style={{ textAlign: 'center' }}>
                  Ensuite : <Texte type="petit" couleur={C.text}>{nomEtape(ensuite)}</Texte>
                </Texte>
              )}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Bouton titre="‹‹" secondaire onPress={precedent} />
                </View>
                <View style={{ flex: 2 }}>
                  <Bouton titre={enPause ? '▶ Reprendre' : 'Pause'} onPress={pause} />
                </View>
                <View style={{ flex: 1 }}>
                  <Bouton titre="››" secondaire onPress={suivant} />
                </View>
              </View>
              {montre && animation && (
                <>
                  <AnimationExercice key={montre.nom} animation={animation} />
                  <Texte type="petit" couleur={C.text}>
                    {consigneExercice(montre.nom)}
                  </Texte>
                </>
              )}
              {suite && (
                <Pressable onPress={suite.action} hitSlop={8} accessibilityRole="button" style={{ alignSelf: 'center', paddingVertical: 8 }}>
                  <Texte type="gras" couleur={C.textSecondary}>
                    {suite.passer}
                  </Texte>
                </Pressable>
              )}
              <Texte type="petit" style={{ textAlign: 'center' }}>
                {Platform.OS === 'web' ? 'Un bip sonne à chaque changement (pas en mode silencieux).' : 'Le téléphone vibre à chaque changement.'} Arrête si tu as mal.
              </Texte>
            </>
          ) : (
            <View style={{ gap: 14, alignItems: 'center', paddingTop: 30 }}>
              <Texte type="grosChiffre">{suite ? '🔥' : '💪'}</Texte>
              <Texte type="chiffre">{suite ? 'Tu es chaud !' : 'Bien joué !'}</Texte>
              {!suite && dureeFinale !== null && (
                <Texte style={{ textAlign: 'center' }}>
                  {dureeFinale > 0 ? `${dureeFinale} min${kcal ? `, environ ${kcal(dureeFinale)} kcal` : ''}. C’est noté dans ton journal.` : 'Tu as tout passé, donc rien n’est noté dans ton journal.'}
                </Texte>
              )}
              <View style={{ alignSelf: 'stretch' }}>
                <Bouton titre={suite ? suite.bouton : 'Fermer'} onPress={suite ? suite.action : onFermer} />
              </View>
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}
