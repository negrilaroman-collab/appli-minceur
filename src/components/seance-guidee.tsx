// Séance guidée pas à pas : l'exercice en cours, la série, le repos minuté, puis la charge pour la prochaine fois.
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';

import { AnimationExercice } from '@/components/animation-exercice';
import { Barre, Bouton, C, Champ, Texte } from '@/components/ui';
import { BoutonVoix, useAnnonce } from '@/components/voix-seance';
import { animationExercice } from '@/lib/animations-exercices';
import { consigneExercice, formatMinuteur } from '@/lib/exercices';
import { avecCharge, etapesSeance, kgTexte, prochaineCharge, type Ressenti } from '@/lib/seance-guidee';
import { useEcranAllume } from '@/lib/ecran-allume';
import { preparerSignal, signaler } from '@/lib/signal';
import { aujourdhui, useStore } from '@/lib/store';
import type { Lieu, Seance } from '@/lib/training';
import { direRepos, direSerie } from '@/lib/voix-texte';

type Phase = 'effort' | 'charge' | 'repos' | 'fin';

type Props = {
  seance: Seance | null;
  numero: number; // numéro de la séance dans la semaine (1, 2…)
  lieu: Lieu;
  onFermer: () => void;
  /** Appelé à la fin de la dernière série, avec la durée réelle : coche la séance. */
  onTerminee: (dureeMin: number) => void;
  /** Ouvre les étirements guidés après la séance. */
  onEtirements: () => void;
  /** Séance reprise : où elle en était. */
  reprise?: { etape: number; faitMs: number };
  /** Appelé à chaque avancée, pour pouvoir reprendre plus tard. */
  onAvance: (etape: number, total: number, faitMs: number) => void;
};

export function SeanceGuidee(props: Props) {
  if (!props.seance) return null;
  return <Deroule key={props.seance.titre + props.numero} {...props} seance={props.seance} />;
}

function Deroule({ seance, numero, lieu, onFermer, onTerminee, onEtirements, reprise, onAvance }: Props & { seance: Seance }) {
  useEcranAllume();
  const { charges, historiqueCharges, noterCharge } = useStore();
  const etapes = etapesSeance(seance.exercices);
  const [i, setI] = useState(() => Math.min(reprise?.etape ?? 0, etapes.length - 1));
  const [phase, setPhase] = useState<Phase>('effort');
  const [debut] = useState(() => Date.now() - (reprise?.faitMs ?? 0));
  const [bilan, setBilan] = useState<{ minutes: number; records: string[] }>({ minutes: 0, records: [] });
  const etape = etapes[i];
  const exo = seance.exercices[etape.exo];
  const suivante = etapes[i + 1];
  useAnnonce(
    phase === 'effort'
      ? direSerie(exo.nom, etape.serie, etape.totalSeries, exo.reps)
      : phase === 'repos' && suivante
        ? direRepos(exo.reposS, `${seance.exercices[suivante.exo].nom}, série ${suivante.serie}`)
        : phase === 'fin'
          ? 'Séance terminée, bravo !'
          : null,
  );

  const finir = () => {
    setPhase('fin');
    // Une pause oubliée (téléphone posé des heures) ne doit pas gonfler la durée.
    const minutes = Math.min(180, Math.max(1, Math.round((Date.now() - debut) / 60_000)));
    setBilan((b) => ({ ...b, minutes }));
    onTerminee(minutes);
    signaler('court');
  };
  const apresSerie = () => {
    preparerSignal();
    // Dernière série : la place reste gardée tant que la charge n'est pas notée.
    onAvance(Math.min(i + 1, etapes.length - 1), etapes.length, Date.now() - debut);
    if (etape.derniereDeLExo && avecCharge(exo.nom, lieu)) setPhase('charge');
    else if (etape.derniere) finir();
    else setPhase('repos');
  };
  const apresCharge = () => (etape.derniere ? finir() : setPhase('repos'));
  const serieSuivante = () => {
    setI(i + 1);
    setPhase('effort');
  };
  // Machine prise, exercice qu'on ne sent pas : on va au premier de l'exercice suivant.
  const prochainExo = etapes.findIndex((e, n) => n > i && e.exo !== etape.exo);
  const passerExo = () => {
    if (prochainExo < 0) return finir();
    onAvance(prochainExo, etapes.length, Date.now() - debut);
    setI(prochainExo);
  };
  const quitter = () => {
    if (phase === 'fin' || (i === 0 && phase === 'effort')) return onFermer();
    Alert.alert('Arrêter la séance ?', 'Ta place est gardée : tu pourras la reprendre depuis la page Sport.', [
      { text: 'Continuer', style: 'cancel' },
      { text: 'Arrêter', style: 'destructive', onPress: onFermer },
    ]);
  };

  return (
    <Modal visible animationType="slide" onRequestClose={quitter}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.background }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 44, gap: 14 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Texte type="label" couleur={C.orange}>
              SÉANCE {numero} · {seance.titre.toUpperCase()}
            </Texte>
            <Pressable onPress={quitter} hitSlop={10} accessibilityRole="button" accessibilityLabel="Quitter la séance">
              <Texte type="gras" couleur={C.textSecondary}>
                ✕ Quitter
              </Texte>
            </Pressable>
          </View>
          <Barre libelle="Séries faites" valeur={phase === 'fin' ? etapes.length : i + (phase === 'effort' ? 0 : 1)} cible={etapes.length} unite="" couleur={C.cyan} plusEstMieux />

          {phase !== 'fin' && <BoutonVoix />}

          {phase === 'effort' && (
            <>
              <Texte type="chiffre">{exo.nom}</Texte>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                <View>
                  <Texte type="label">SÉRIE</Texte>
                  <Texte type="grosChiffre" couleur={C.accent}>
                    {etape.serie}/{etape.totalSeries}
                  </Texte>
                </View>
                <View style={{ alignItems: 'flex-end', flexShrink: 1 }}>
                  <Texte type="label">À FAIRE</Texte>
                  <Texte type="gras">{/\bs\b/.test(exo.reps.split(',')[0]) ? `tenir ${exo.reps}` : exo.reps.includes(',') ? exo.reps.replace(',', ' reps,') : `${exo.reps} reps`}</Texte>
                  {avecCharge(exo.nom, lieu) && charges?.[exo.nom] && (
                    <Texte type="petit" couleur={C.orange}>
                      Charge conseillée : {kgTexte(charges[exo.nom].prochaineKg)} kg
                    </Texte>
                  )}
                </View>
              </View>
              {animationExercice(exo.nom) && <AnimationExercice animation={animationExercice(exo.nom)!} />}
              <Texte type="petit" couleur={C.text}>
                {consigneExercice(exo.nom)}
              </Texte>
              <Bouton titre={etape.derniere ? 'Dernière série faite ✓' : 'Série faite ✓'} onPress={apresSerie} />
              {(prochainExo >= 0 || i > 0) && (
                <Pressable onPress={passerExo} hitSlop={8} accessibilityRole="button" style={{ alignSelf: 'center', paddingVertical: 8 }}>
                  <Texte type="gras" couleur={C.textSecondary}>
                    {prochainExo >= 0 ? 'Passer cet exercice ›' : 'Terminer sans cet exercice ›'}
                  </Texte>
                </Pressable>
              )}
            </>
          )}

          {phase === 'charge' && (
            <SaisieCharge
              nom={exo.nom}
              defaut={charges?.[exo.nom]?.prochaineKg}
              onValider={(kg, ressenti) => {
                const prochaineKg = prochaineCharge(kg, ressenti, exo.reps, exo.series);
                const avant = [...(historiqueCharges?.[exo.nom] ?? []).map((p) => p.kg), charges?.[exo.nom]?.kg ?? 0];
                const max = Math.max(...avant);
                if (max > 0 && kg > max) setBilan((b) => ({ ...b, records: [...b.records, `${exo.nom} : ${kgTexte(kg)} kg`] }));
                noterCharge(exo.nom, { kg, prochaineKg, date: aujourdhui() });
                apresCharge();
              }}
              onPasser={apresCharge}
            />
          )}

          {phase === 'repos' && suivante && (
            <Repos
              secondes={exo.reposS}
              ensuite={`${seance.exercices[suivante.exo].nom} · série ${suivante.serie}/${suivante.totalSeries}`}
              onFini={serieSuivante}
            />
          )}

          {phase === 'fin' && (
            <View style={{ gap: 14, alignItems: 'center', paddingTop: 30 }}>
              <Texte type="grosChiffre">💪</Texte>
              <Texte type="chiffre">Séance terminée !</Texte>
              <Texte style={{ textAlign: 'center' }}>
                Séance faite en {bilan.minutes} min. C’est noté dans ton journal. Pense à bien boire et à manger des protéines dans les 2 heures.
              </Texte>
              {bilan.records.map((r) => (
                <Texte key={r} type="gras" couleur={C.orange}>
                  🏆 Record ! {r}
                </Texte>
              ))}
              <View style={{ alignSelf: 'stretch', gap: 10 }}>
                <Bouton titre="🧘 M’étirer 5 min" onPress={onEtirements} />
                <Bouton titre="Fermer" secondaire onPress={onFermer} />
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Repos({ secondes, ensuite, onFini }: { secondes: number; ensuite: string; onFini: () => void }) {
  const [fin, setFin] = useState(() => Date.now() + secondes * 1000);
  const [reste, setReste] = useState(secondes);

  useEffect(() => {
    const id = setInterval(() => {
      const r = (fin - Date.now()) / 1000;
      if (r <= 0) {
        clearInterval(id);
        signaler('fin');
        onFini();
      } else setReste(r);
    }, 250);
    return () => clearInterval(id);
  }, [fin, onFini]);

  return (
    <View style={{ gap: 14, alignItems: 'center', paddingTop: 20 }}>
      <Texte type="label">REPOS</Texte>
      <Texte type="grosChiffre" couleur={C.orange}>
        {formatMinuteur(reste)}
      </Texte>
      <Texte type="petit">{Platform.OS === 'web' ? 'Un bip sonne à la fin (pas en mode silencieux).' : 'Le téléphone vibre à la fin.'} Respire, bois une gorgée.</Texte>
      <View style={{ alignSelf: 'stretch', gap: 4 }}>
        <Texte type="label">ENSUITE</Texte>
        <Texte type="gras">{ensuite}</Texte>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
        <View style={{ flex: 1 }}>
          <Bouton titre="+30 s" secondaire onPress={() => setFin((f) => f + 30_000)} />
        </View>
        <View style={{ flex: 1 }}>
          <Bouton titre="Passer le repos" onPress={onFini} />
        </View>
      </View>
    </View>
  );
}

const RESSENTIS: { valeur: Ressenti; texte: string; detail: string }[] = [
  { valeur: 'facile', texte: '😎 Facile', detail: 'toutes les reps sans forcer' },
  { valeur: 'bien', texte: '🙂 Juste bien', detail: 'les dernières reps étaient dures' },
  { valeur: 'dur', texte: '🥵 Trop dur', detail: 'à fond ou reps ratées' },
];

function SaisieCharge({ nom, defaut, onValider, onPasser }: { nom: string; defaut?: number; onValider: (kg: number, r: Ressenti) => void; onPasser: () => void }) {
  const [kg, setKg] = useState(defaut ? kgTexte(defaut) : '');
  const valeur = Number(kg.replace(',', '.'));
  const ok = valeur > 0 && valeur <= 500;
  return (
    <View style={{ gap: 12 }}>
      <Texte type="chiffre">{nom} : fini ✓</Texte>
      <Texte type="petit">Note la charge utilisée : la prochaine fois, je te dirai quoi mettre.</Texte>
      <Champ libelle="CHARGE UTILISÉE (KG)" keyboardType="decimal-pad" value={kg} onChangeText={setKg} placeholder="ex. 12,5" />
      <Texte type="label">C’ÉTAIT COMMENT ?</Texte>
      {RESSENTIS.map((r) => (
        <Pressable
          key={r.valeur}
          disabled={!ok}
          onPress={() => onValider(valeur, r.valeur)}
          style={({ pressed }) => ({ backgroundColor: C.backgroundSelected, borderRadius: 14, padding: 14, opacity: !ok ? 0.4 : pressed ? 0.7 : 1 })}>
          <Texte type="gras">{r.texte}</Texte>
          <Texte type="petit">{r.detail}</Texte>
        </Pressable>
      ))}
      <Pressable onPress={onPasser} hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 6 }}>
        <Texte type="gras" couleur={C.textSecondary}>
          Passer (sans noter de charge)
        </Texte>
      </Pressable>
    </View>
  );
}
