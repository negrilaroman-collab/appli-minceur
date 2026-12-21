import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { AnimationExercice } from '@/components/animation-exercice';
import { MinuteurRepos } from '@/components/minuteur-repos';
import { SeanceGuidee } from '@/components/seance-guidee';
import { Bouton, C, Carte, Ecran, Texte } from '@/components/ui';
import { animationExercice } from '@/lib/animations-exercices';
import { consigneExercice, lienVideo } from '@/lib/exercices';
import { aujourdhui, cleSeance, useStore } from '@/lib/store';
import { genererProgramme } from '@/lib/training';

function semaineCourante(debutISO: string): number {
  const jours = Math.floor((Date.now() - new Date(debutISO).getTime()) / (24 * 3600 * 1000));
  return Math.min(12, Math.max(1, Math.floor(jours / 7) + 1));
}

export default function SportScreen() {
  const { profil, enregistrerProfil, seancesFaites, basculerSeance } = useStore();
  const programme = useMemo(
    () => (profil ? genererProgramme({ niveau: profil.niveauSport, lieu: profil.lieuSport, joursParSemaine: profil.joursSport }) : []),
    [profil],
  );
  const [choisie, setChoisie] = useState<number | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [guidee, setGuidee] = useState<number | null>(null);
  // Bouton « ▶ » de l'accueil : lance directement la séance guidée demandée (semaine en cours).
  const { seance, t } = useLocalSearchParams<{ seance?: string; t?: string }>();
  const [demandeVue, setDemandeVue] = useState<string | undefined>(undefined);
  if (t !== demandeVue) {
    setDemandeVue(t);
    if (seance !== undefined) {
      setChoisie(null);
      setGuidee(Number(seance));
    }
  }

  if (!profil) {
    return (
      <Ecran titre="Sport">
        <Carte>
          <Texte>Remplis ton profil pour générer ton programme de 12 semaines.</Texte>
          <Bouton titre="Créer mon profil" onPress={() => router.navigate('/profil')} />
        </Carte>
      </Ecran>
    );
  }

  const actuelle = semaineCourante(profil.debutProgramme);
  const fini = Date.now() - new Date(profil.debutProgramme).getTime() >= 12 * 7 * 24 * 3600 * 1000;
  const recommencer = () => {
    enregistrerProfil({ ...profil, debutProgramme: aujourdhui() });
    setChoisie(null);
  };
  const num = choisie ?? actuelle;
  const semaine = programme[num - 1];

  return (
    <Ecran titre="Sport" sousTitre={`Semaine ${num}/12 · ${semaine.bloc}${num === actuelle ? ' · en cours' : ''}`}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {programme.map((sem) => (
          <View
            key={sem.numero}
            style={{
              flex: 1,
              height: 6,
              borderRadius: 3,
              backgroundColor: sem.numero === num ? C.accent : sem.numero < actuelle ? C.textSecondary : sem.bloc === 'Allègement' ? C.cyan : C.backgroundSelected,
            }}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Bouton titre="‹ Préc." secondaire onPress={() => setChoisie(Math.max(1, num - 1))} />
        </View>
        <View style={{ flex: 1 }}>
          <Bouton titre="Suiv. ›" secondaire onPress={() => setChoisie(Math.min(12, num + 1))} />
        </View>
      </View>

      {fini && (
        <Carte accent={C.accent}>
          <Texte type="gras">Bravo, tu as terminé les 12 semaines ! 🎉</Texte>
          <Texte type="petit">Recommence un cycle : pense à monter d'un niveau dans le Profil si c'était devenu facile.</Texte>
          <Bouton titre="Recommencer un cycle de 12 semaines" onPress={recommencer} />
        </Carte>
      )}

      {semaine.seances.map((s, i) => {
        const cle = cleSeance(profil.debutProgramme, num, i);
        const faite = seancesFaites.includes(cle);
        return (
        <Carte key={i} accent={faite ? C.accent : s.cardio ? C.bordure : undefined}>
          <Texte type="label" couleur={s.cardio ? C.cyan : C.orange}>
            SÉANCE {i + 1}
          </Texte>
          <Texte type="chiffre">{s.titre}</Texte>
          {s.cardio && <Texte>{s.cardio}</Texte>}
          {s.exercices.length > 0 && <Bouton titre="▶ Démarrer la séance guidée" couleur={C.orange} onPress={() => setGuidee(i)} />}
          {s.exercices.map((e) => {
            const cleExo = `${i}:${e.nom}`;
            const deplie = ouvert === cleExo;
            return (
              <View key={e.nom} style={{ paddingVertical: 6, borderTopWidth: 1, borderTopColor: C.bordure, gap: 8 }}>
                <Pressable onPress={() => setOuvert(deplie ? null : cleExo)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Texte>{e.nom}</Texte>
                    <Texte type="petit">repos {e.reposS} s · {deplie ? 'masquer ▴' : 'comment faire ▾'}</Texte>
                  </View>
                  <Texte type="gras" couleur={C.accent}>
                    {e.series} × {e.reps}
                  </Texte>
                </Pressable>
                {deplie && (
                  <View style={{ gap: 8 }}>
                    {animationExercice(e.nom) && <AnimationExercice animation={animationExercice(e.nom)!} />}
                    <Texte type="petit" couleur={C.text}>
                      {consigneExercice(e.nom)}
                    </Texte>
                    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <MinuteurRepos secondes={e.reposS} />
                      <Pressable onPress={() => Linking.openURL(lienVideo(e.nom))} hitSlop={6}>
                        <Texte type="gras" couleur={C.cyan}>
                          ▶ Vraie vidéo
                        </Texte>
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
            );
          })}
          <Bouton
            titre={faite ? '✓ Séance faite' : 'J’ai fait cette séance'}
            secondaire={!faite}
            onPress={() => basculerSeance(cle)}
          />
        </Carte>
        );
      })}

      <SeanceGuidee
        seance={guidee !== null ? semaine.seances[guidee] : null}
        numero={(guidee ?? 0) + 1}
        lieu={profil.lieuSport}
        dejaFaite={guidee !== null && seancesFaites.includes(cleSeance(profil.debutProgramme, num, guidee))}
        onFermer={() => setGuidee(null)}
        onTerminee={() => guidee !== null && basculerSeance(cleSeance(profil.debutProgramme, num, guidee))}
      />

      <Carte>
        <Texte type="label">RÈGLE DE PROGRESSION</Texte>
        <Texte type="petit">
          Avec la séance guidée, note ta charge et ton ressenti : l’appli te dit quoi mettre la fois suivante. Quand tu fais le haut de la fourchette de reps sur toutes les séries sans être à fond (difficulté 8/10 ou moins), augmente la charge ou passe à une variante plus dure à la séance suivante. Échauffe-toi 5 min avant chaque séance.
        </Texte>
      </Carte>
    </Ecran>
  );
}
