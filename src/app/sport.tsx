import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { LigneExercice } from '@/components/fiche-exercice';
import { LecteurCircuit } from '@/components/lecteur-circuit';
import { SeanceGuidee } from '@/components/seance-guidee';
import { SportBonus } from '@/components/sport-bonus';
import { SportProgres } from '@/components/sport-progres';
import { Bouton, C, Carte, Choix, Ecran, Repli, Segments, Texte } from '@/components/ui';
import { alternatives, CATALOGUE } from '@/lib/catalogue';
import { ECHAUFFEMENT, ETIREMENTS, minutesCircuit, segmentsCardio, segmentsCircuit, type Circuit } from '@/lib/circuits';
import { aEviter, GENES, type Gene } from '@/lib/genes';
import { datesSeances, kcalEffort, MET_CARDIO, MET_CIRCUIT, MET_MUSCU, serieSemaines } from '@/lib/journal-sport';
import { texteReps } from '@/lib/reps';
import { garderSeanceEnCours, lireSeanceEnCours, type SeanceEnCours } from '@/lib/seance-en-cours';
import { aujourdhui, cleSeance, semaineEnCours, useStore } from '@/lib/store';
import { avecRepos, dureeEstimee, genererProgramme, versionExpress, type Lieu, type Seance } from '@/lib/training';

/** Séance du programme lancée : figée au départ, pour ne pas changer quand elle se coche. */
type Lancee = { seance: Seance; numero: number; cle: string; lieu: Lieu };
type EnCours = { ecran: 'echauffement' | 'guidee' | 'cardio'; lancee: Lancee; reprise?: SeanceEnCours } | { ecran: 'circuit'; circuit: Circuit } | null;

const SANS_GENE: Gene[] = [];
const LIEUX: { valeur: Lieu; texte: string }[] = [
  { valeur: 'maison', texte: '🏠 Maison' },
  { valeur: 'halteres', texte: '🏋️ Haltères' },
  { valeur: 'salle', texte: '🏟️ Salle' },
];

export default function SportScreen() {
  const { jour, profil, enregistrerProfil, seancesFaites, semaineSport, choisirSemaine, basculerSeance, journalSport, noterSeance, remplacements, remplacerExercice, sansEchauffement, definirEchauffement, genes = SANS_GENE, basculerGene, reposSport = 'normal', definirRepos } = useStore();
  const [onglet, setOnglet] = useState<'programme' | 'bonus' | 'progres'>('programme');
  const [choisie, setChoisie] = useState<number | null>(null); // semaine affichée
  const [seanceVue, setSeanceVue] = useState<number | null>(null); // séance affichée dans la semaine
  const [lieuJour, setLieuJour] = useState<Lieu | null>(null);
  const [express, setExpress] = useState(false);
  const [enCours, setEnCours] = useState<EnCours>(null);
  // Séance interrompue, relue à l'ouverture de la page et après chaque séance.
  const [arretee, setArretee] = useState<SeanceEnCours | null>(null);
  const ouverte = enCours !== null;
  useEffect(() => {
    if (!ouverte) lireSeanceEnCours().then(setArretee);
  }, [ouverte]);
  const { historiqueReps } = useStore();
  const lieu = lieuJour ?? profil?.lieuSport ?? 'maison';
  const programme = useMemo(
    () => (profil ? genererProgramme({ niveau: profil.niveauSport, lieu, joursParSemaine: profil.joursSport, remplacements, genes }) : []),
    [profil, lieu, remplacements, genes],
  );
  // Bouton « ▶ » de l'accueil : lance directement la séance guidée demandée (semaine en cours).
  const { seance: demandee, t } = useLocalSearchParams<{ seance?: string; t?: string }>();
  const [demandeVue, setDemandeVue] = useState<string | undefined>(undefined);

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

  const actuelle = semaineEnCours({ profil, seancesFaites, semaineSport }, programme);
  const seanceFaite = (n: number, i: number) => seancesFaites.includes(cleSeance(profil.debutProgramme, n, i));
  const semaineFinie = (n: number) => programme[n - 1].seances.every((_, i) => seanceFaite(n, i));
  const commencee = (n: number) => programme[n - 1].seances.some((_, i) => seanceFaite(n, i));
  const fini = semaineFinie(12);
  const num = choisie ?? actuelle;
  const semaine = programme[num - 1];
  const estFaite = (i: number) => seanceFaite(num, i);
  const prochaine = semaine.seances.findIndex((_, i) => !estFaite(i));
  const vue = Math.min(seanceVue ?? Math.max(0, prochaine), semaine.seances.length - 1);
  const complete = avecRepos(semaine.seances[vue], reposSport);
  const seance = express && complete.exercices.length ? versionExpress(complete) : complete;
  const cle = cleSeance(profil.debutProgramme, num, vue);
  const faite = seancesFaites.includes(cle);
  const minutes = dureeEstimee(seance);
  const metSeance = (s: Seance) => (s.planCardio?.type === 'intervalles' ? MET_CIRCUIT.cardio : s.planCardio ? MET_CARDIO : MET_MUSCU);
  const kcal = (met: number, min: number) => kcalEffort(met, profil.poidsKg, min);
  const muscles = [...new Set(seance.exercices.flatMap((e) => CATALOGUE[e.nom]?.muscles.split(', ') ?? []))].slice(0, 4).join(', ');
  const serie = serieSemaines(datesSeances(journalSport ?? [], seancesFaites, jour), jour);

  const derniereSerie = (nom: string) => {
    const p = historiqueReps?.[nom]?.at(-1);
    return p ? ` · dernière fois ${texteReps(nom, p.n)}` : '';
  };

  const allerSemaine = (n: number) => {
    setChoisie(Math.min(12, Math.max(1, n)));
    setSeanceVue(null);
  };
  // Changer de semaine à la main : avancer, ou revenir si on est passé trop vite (rien de coché après).
  const semaineProposee = num === actuelle ? num + 1 : num;
  const peutChanger = semaineProposee > actuelle ? semaineProposee <= 12 : !semaineFinie(num) && !programme.slice(num).some((s) => commencee(s.numero));
  const changerSemaine = () => {
    const appliquer = () => {
      choisirSemaine(semaineProposee);
      setChoisie(null);
      setSeanceVue(null);
    };
    if (semaineProposee < actuelle) return appliquer();
    Alert.alert(`Passer à la semaine ${semaineProposee} ?`, 'Il reste des séances non cochées avant. Elles restent visibles avec la flèche ‹ et tu pourras revenir en arrière.', [
      { text: 'Annuler', style: 'cancel' },
      { text: `Passer à la semaine ${semaineProposee}`, onPress: appliquer },
    ]);
  };
  const lancer = (lancee: Lancee) => setEnCours({ ecran: lancee.seance.planCardio ? 'cardio' : sansEchauffement ? 'guidee' : 'echauffement', lancee });
  const noter = ({ seance: s, cle: c }: Lancee, dureeMin: number) => {
    // Un cardio terminé ne fait pas perdre la place gardée dans une séance de muscu.
    if (!s.planCardio) garderSeanceEnCours(null);
    setSeanceVue(null);
    const notee = { date: aujourdhui(), titre: s.titre, type: s.planCardio ? ('cardio' as const) : ('muscu' as const), dureeMin, kcal: kcal(metSeance(s), dureeMin) };
    // Séance refaite : elle reste cochée, on ajoute juste une ligne au journal.
    if (seancesFaites.includes(c)) noterSeance(notee);
    else basculerSeance(c, notee);
  };
  const cocher = () => {
    if (!seancesFaites.includes(cle)) setSeanceVue(null);
    basculerSeance(cle, {
      date: jour,
      titre: seance.titre,
      type: seance.planCardio ? 'cardio' : 'muscu',
      dureeMin: minutes,
      kcal: kcal(metSeance(seance), minutes),
    });
  };

  if (t !== demandeVue) {
    setDemandeVue(t);
    const s = demandee !== undefined ? programme[actuelle - 1].seances[Number(demandee)] : undefined;
    if (s) {
      setOnglet('programme');
      setChoisie(null);
      setSeanceVue(null);
      lancer({ seance: avecRepos(s, reposSport), numero: Number(demandee) + 1, cle: cleSeance(profil.debutProgramme, actuelle, Number(demandee)), lieu });
    }
  }

  return (
    <Ecran
      titre="Sport"
      sousTitre={`Semaine ${actuelle}/12`}
      droite={
        serie >= 2 ? (
          <View accessibilityLabel={`${serie} semaines de suite`} style={{ backgroundColor: C.backgroundElement, borderColor: C.orange, borderWidth: 1, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, marginBottom: 6 }}>
            <Texte type="gras" couleur={C.orange}>
              🔥 {serie} sem.
            </Texte>
          </View>
        ) : null
      }>
      <Segments
        valeur={onglet}
        onChange={setOnglet}
        options={[
          { valeur: 'programme', texte: 'Programme' },
          { valeur: 'bonus', texte: 'Bonus' },
          { valeur: 'progres', texte: 'Progrès' },
        ]}
      />

      {onglet === 'bonus' && <SportBonus poidsKg={profil.poidsKg} onLancer={(circuit) => setEnCours({ ecran: 'circuit', circuit })} />}
      {onglet === 'progres' && <SportProgres jour={jour} />}

      {onglet === 'programme' && (
        <>
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Fleche sens="‹" libelle="Semaine précédente" inactif={num === 1} onPress={() => allerSemaine(num - 1)} />
              <Pressable onPress={() => { setChoisie(null); setSeanceVue(null); }} style={{ alignItems: 'center' }}>
                <Texte type="gras">
                  Semaine {num} · {semaine.bloc}
                </Texte>
                <Texte type="petit">{num === actuelle ? 'en cours, à ton rythme' : `touche pour revenir à la semaine ${actuelle}`}</Texte>
              </Pressable>
              <Fleche sens="›" libelle="Semaine suivante" inactif={num === 12} onPress={() => allerSemaine(num + 1)} />
            </View>
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {programme.map((sem) => (
                <Pressable key={sem.numero} hitSlop={{ top: 8, bottom: 8 }} accessibilityLabel={`Semaine ${sem.numero}`} onPress={() => allerSemaine(sem.numero)} style={{ flex: 1 }}>
                  <View
                    style={{
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: sem.numero === num ? C.accent : sem.numero < actuelle ? C.textSecondary : sem.bloc === 'Allègement' ? C.cyan : C.backgroundSelected,
                    }}
                  />
                </Pressable>
              ))}
            </View>
          </View>

          {arretee && !ouverte && (
            <Carte accent={C.orange}>
              <Texte type="gras">⏸ {arretee.lancee.seance.titre} : tu en étais à la série {arretee.etape + 1} sur {arretee.total}</Texte>
              <Bouton titre="Reprendre ma séance" couleur={C.orange} onPress={() => setEnCours({ ecran: 'guidee', lancee: arretee.lancee, reprise: arretee })} />
              <Bouton
                titre="Abandonner"
                secondaire
                onPress={() => {
                  garderSeanceEnCours(null);
                  setArretee(null);
                }}
              />
            </Carte>
          )}

          {fini && (
            <Carte accent={C.accent}>
              <Texte type="gras">Bravo, tu as terminé les 12 semaines ! 🎉</Texte>
              <Texte type="petit">Recommence un cycle : pense à monter d’un niveau dans le Profil si c’était devenu facile.</Texte>
              <Bouton
                titre="Recommencer un cycle de 12 semaines"
                onPress={() => {
                  enregistrerProfil({ ...profil, debutProgramme: aujourdhui() });
                  setChoisie(null);
                  setSeanceVue(null);
                }}
              />
            </Carte>
          )}

          <View style={{ flexDirection: 'row', gap: 6 }}>
            {semaine.seances.map((s, i) => (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={`Séance ${i + 1} : ${s.titre}${estFaite(i) ? ', faite' : ''}`}
                onPress={() => setSeanceVue(i)}
                style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: 8, borderRadius: 14, borderWidth: 1.5, borderColor: i === vue ? C.accent : C.bordure, backgroundColor: C.backgroundElement }}>
                <Texte style={{ fontSize: 18 }}>{estFaite(i) ? '✅' : s.cardio ? '🏃' : '💪'}</Texte>
                <Texte type="petit" couleur={i === vue ? C.text : C.textSecondary}>
                  {i + 1}
                </Texte>
              </Pressable>
            ))}
          </View>
          {num === actuelle && num > 1 && semaineFinie(num - 1) && !commencee(num) && (
            <Texte type="gras" couleur={C.accent}>
              Semaine {num - 1} terminée 💪 Voici la semaine {num}.
            </Texte>
          )}
          {prochaine < 0 && num === actuelle && (
            <Texte type="gras" couleur={C.accent}>
              Toutes les séances de la semaine sont faites 💪
            </Texte>
          )}

          <Carte accent={faite ? C.accent : undefined}>
            <Texte type="label" couleur={seance.cardio ? C.cyan : C.orange}>
              SÉANCE {vue + 1}
              {faite ? ' · FAITE ✓' : ''}
            </Texte>
            <Texte type="chiffre">{seance.titre}</Texte>
            <Texte type="petit">
              ⏱ {minutes} min · 🔥 {kcal(metSeance(seance), minutes)} kcal environ{muscles ? `\n${muscles}` : ''}
            </Texte>
            {seance.cardio && <Texte>{seance.cardio}</Texte>}
            <Bouton
              titre={seance.planCardio ? '▶ Démarrer le cardio' : '▶ Démarrer la séance guidée'}
              couleur={C.orange}
              onPress={() => lancer({ seance, numero: vue + 1, cle, lieu })}
            />
            {seance.planCardio ? (
              <Texte type="petit">Marche rapide, vélo, course, rameur… choisis ce que tu aimes : le minuteur te guide.</Texte>
            ) : (
              <>
                <Segments
                  valeur={express ? 'express' : 'complete'}
                  onChange={(v) => setExpress(v === 'express')}
                  options={[
                    { valeur: 'complete', texte: `Complète · ${dureeEstimee(complete)} min` },
                    { valeur: 'express', texte: `Express · ${dureeEstimee(versionExpress(complete))} min` },
                  ]}
                />
                <Choix valeur={lieu} onChange={setLieuJour} options={LIEUX} />
                {lieu !== profil.lieuSport && <Texte type="petit">Juste pour cette fois : ton profil ne change pas.</Texte>}
                <Choix
                  libelle="Repos entre les séries"
                  valeur={reposSport}
                  onChange={definirRepos}
                  options={[
                    { valeur: 'court', texte: 'Court' },
                    { valeur: 'normal', texte: 'Normal' },
                    { valeur: 'long', texte: 'Long' },
                  ]}
                />
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: !sansEchauffement }}
                  onPress={() => definirEchauffement(!!sansEchauffement)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
                  <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: sansEchauffement ? C.textSecondary : C.accent, backgroundColor: sansEchauffement ? 'transparent' : C.accent, alignItems: 'center', justifyContent: 'center' }}>
                    {!sansEchauffement && (
                      <Texte type="petit" couleur={C.accentText} style={{ fontWeight: '900' }}>
                        ✓
                      </Texte>
                    )}
                  </View>
                  <Texte>Échauffement guidé avant ({minutesCircuit(ECHAUFFEMENT)} min)</Texte>
                </Pressable>
                {seance.exercices.map((e) => (
                  <LigneExercice
                    key={e.original ?? e.nom}
                    nom={e.nom}
                    detail={`repos ${e.reposS} s${derniereSerie(e.nom)}${e.adapte ? ' · adapté' : e.original ? ' · remplacé' : ''}`}
                    droite={`${e.series} × ${e.reps}`}
                    reposS={e.reposS}
                    remplacement={{
                      options: alternatives(e.nom, lieu, complete.exercices.map((x) => x.nom)).filter((n) => !aEviter(n, genes)),
                      original: e.adapte ? undefined : e.original,
                      choisir: (n) => remplacerExercice(e.original ?? e.nom, n),
                    }}
                  />
                ))}
              </>
            )}
            <Bouton titre={faite ? '✓ Séance faite' : 'J’ai fait cette séance'} secondaire={!faite} onPress={cocher} />
          </Carte>

          {peutChanger && (
            <Pressable onPress={changerSemaine} hitSlop={8} accessibilityRole="button" style={{ alignSelf: 'center', paddingVertical: 8 }}>
              <Texte type="gras" couleur={C.cyan}>
                {semaineProposee > actuelle ? `Passer à la semaine ${semaineProposee} ›` : `‹ Revenir à la semaine ${semaineProposee}`}
              </Texte>
            </Pressable>
          )}

          <Repli
            icone="🩹"
            titre="J’ai mal quelque part"
            resume={genes.length ? GENES.filter((g) => genes.includes(g.valeur)).map((g) => g.texte.toLowerCase()).join(', ') : undefined}
            couleurResume={C.orange}>
            <Carte>
              <Texte type="petit">Choisis la zone : je remplace les exercices qui la font travailler, ou je les retire s’il n’y a rien de plus doux.</Texte>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {GENES.map((g) => {
                  const choisi = genes.includes(g.valeur);
                  return (
                    <Pressable
                      key={g.valeur}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: choisi }}
                      onPress={() => basculerGene(g.valeur)}
                      style={{ borderRadius: 999, paddingHorizontal: 16, paddingVertical: 11, backgroundColor: choisi ? C.orange : C.backgroundSelected }}>
                      <Texte type="gras" couleur={choisi ? C.accentText : C.text}>
                        {g.texte}
                      </Texte>
                    </Pressable>
                  );
                })}
              </View>
              <Texte type="petit">Ce n’est pas un avis médical. Une douleur vive, ou qui dure plus de quelques jours : arrête et vois un médecin ou un kiné.</Texte>
            </Carte>
          </Repli>
          <Repli icone="📈" titre="Comment progresser">
            <Carte>
              <Texte type="petit">
                Le programme avance à ton rythme : la semaine suivante s’ouvre quand toutes les séances sont cochées. Avec la séance guidée, note ta charge et ton ressenti : l’appli te dit quoi mettre la fois suivante. Quand tu fais le haut de la fourchette de reps sur toutes les séries sans être à fond (difficulté 8/10 ou moins), augmente la charge ou passe à une variante plus dure à la séance suivante.
              </Texte>
            </Carte>
          </Repli>
        </>
      )}

      {enCours?.ecran === 'echauffement' && (
        <LecteurCircuit
          titre="Échauffement"
          segments={segmentsCircuit(ECHAUFFEMENT)}
          onFermer={() => setEnCours(null)}
          onFini={() => {}}
          suite={{ bouton: 'Commencer la séance', passer: 'Passer l’échauffement ›', action: () => setEnCours({ ecran: 'guidee', lancee: enCours.lancee }) }}
        />
      )}
      {enCours?.ecran === 'guidee' && (
        <SeanceGuidee
          seance={enCours.lancee.seance}
          numero={enCours.lancee.numero}
          lieu={enCours.lancee.lieu}
          reprise={enCours.reprise}
          onAvance={(etape, total, faitMs) => garderSeanceEnCours({ lancee: enCours.lancee, etape, total, faitMs, le: Date.now() })}
          onFermer={() => setEnCours(null)}
          onTerminee={(min) => noter(enCours.lancee, min)}
          onEtirements={() => setEnCours({ ecran: 'circuit', circuit: ETIREMENTS })}
        />
      )}
      {enCours?.ecran === 'cardio' && enCours.lancee.seance.planCardio && (
        <LecteurCircuit
          titre={enCours.lancee.seance.titre}
          segments={segmentsCardio(enCours.lancee.seance.planCardio)}
          kcal={(min) => kcal(metSeance(enCours.lancee.seance), min)}
          onFermer={() => setEnCours(null)}
          onFini={(min) => noter(enCours.lancee, min)}
        />
      )}
      {enCours?.ecran === 'circuit' && (
        <LecteurCircuit
          key={enCours.circuit.id}
          titre={enCours.circuit.titre}
          segments={segmentsCircuit(enCours.circuit)}
          kcal={(min) => kcal(MET_CIRCUIT[enCours.circuit.categorie], min)}
          onFermer={() => setEnCours(null)}
          onFini={(min) => {
            const { titre, categorie } = enCours.circuit;
            const type = categorie === 'cardio' ? 'cardio' : categorie === 'renfo' ? 'muscu' : 'souplesse';
            noterSeance({ date: aujourdhui(), titre, type, dureeMin: min, kcal: kcal(MET_CIRCUIT[categorie], min) });
          }}
        />
      )}
    </Ecran>
  );
}

function Fleche({ sens, libelle, inactif, onPress }: { sens: string; libelle: string; inactif: boolean; onPress: () => void }) {
  return (
    <Pressable
      disabled={inactif}
      accessibilityRole="button"
      accessibilityLabel={libelle}
      onPress={onPress}
      style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.backgroundSelected, opacity: inactif ? 0.3 : 1 }}>
      <Texte type="chiffre">{sens}</Texte>
    </Pressable>
  );
}
