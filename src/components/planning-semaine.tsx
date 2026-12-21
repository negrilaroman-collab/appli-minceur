// Menus de la semaine préparés à l'avance par le coach IA, avec recettes et liste de courses.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Share, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Bouton, C, Carte, Champ, Choix, Texte } from '@/components/ui';
import { ErreurAnalyse, lireCleApi } from '@/lib/ia-commun';
import { objectifMacros } from '@/lib/nutrition';
import {
  cleMange,
  ecartJour,
  LIBELLES_MOMENT,
  nomJour,
  nomJourCourt,
  planningEnCours,
  septJours,
  texteCourses,
  totalJour,
  type ContextePlanning,
  type JourPlanifie,
  type Planning,
  type RepasPlanifie,
} from '@/lib/planning';
import { genererPlanning, remplacerDans, remplacerRepas } from '@/lib/planning-ia';
import { aujourdhui, useStore } from '@/lib/store';

const CLE = 'appli-minceur/planning-v1';

/** Planning enregistré sur le téléphone (clé à part, pour ne pas toucher aux autres données). */
export function usePlanning() {
  const [planning, setPlanning] = useState<Planning | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(CLE)
      .then((b) => b && setPlanning(JSON.parse(b)))
      .catch(() => {});
  }, []);
  const enregistrer = (p: Planning | null) => {
    setPlanning(p);
    if (p) AsyncStorage.setItem(CLE, JSON.stringify(p)).catch(() => {});
    else AsyncStorage.removeItem(CLE).catch(() => {});
  };
  return [planning, enregistrer] as const;
}

const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR');

export function PlanningSemaine({ visible, onFermer }: { visible: boolean; onFermer: () => void }) {
  const { profil, ajouterRepas } = useStore();
  const [planning, setPlanning] = usePlanning();
  const [envies, setEnvies] = useState('');
  const [collation, setCollation] = useState<'oui' | 'non'>('oui');
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [jourChoisi, setJourChoisi] = useState(aujourdhui());
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [change, setChange] = useState<string | null>(null);
  const [vue, setVue] = useState<'menus' | 'courses'>('menus');
  const [refaire, setRefaire] = useState(false);

  const obj = profil ? objectifMacros(profil) : null;
  const aJour = planningEnCours(planning, aujourdhui()) && !refaire;

  const contexte = (dates: string[]): ContextePlanning => ({
    prenom: profil?.prenom,
    objectifKcal: obj?.kcal ?? 2000,
    proteinesG: obj?.proteinesG ?? 120,
    regime: profil?.regime,
    envies: envies.trim() || undefined,
    avecCollation: collation === 'oui',
    dates,
  });

  const cle = async () => {
    const c = await lireCleApi();
    if (!c) throw new ErreurAnalyse('Ajoute ta clé Gemini gratuite dans l’onglet Profil pour utiliser l’IA.');
    return c;
  };

  const preparer = async () => {
    if (attente) return;
    setAttente(true);
    setErreur(null);
    try {
      const debut = aujourdhui();
      const p = await genererPlanning(await cle(), contexte(septJours(debut)), debut);
      setPlanning(p);
      setJourChoisi(debut);
      setOuvert(null);
      setVue('menus');
      setRefaire(false);
    } catch (e) {
      setErreur(e instanceof ErreurAnalyse ? e.message : 'Erreur inattendue, réessaie.');
    } finally {
      setAttente(false);
    }
  };

  const changer = async (jour: JourPlanifie, r: RepasPlanifie) => {
    if (!planning || change) return;
    const id = cleMange(jour.date, r.moment);
    setChange(id);
    setErreur(null);
    try {
      const nouveau = await remplacerRepas(await cle(), { ...contexte(planning.jours.map((j) => j.date)), envies: planning.envies, regime: profil?.regime }, jour, r);
      setPlanning({ ...planning, jours: remplacerDans(planning.jours, jour.date, nouveau), manges: planning.manges.filter((m) => m !== id) });
      setOuvert(id);
    } catch (e) {
      setErreur(e instanceof ErreurAnalyse ? e.message : 'Erreur inattendue, réessaie.');
    } finally {
      setChange(null);
    }
  };

  const manger = (jour: JourPlanifie, r: RepasPlanifie) => {
    if (!planning) return;
    const id = cleMange(jour.date, r.moment);
    if (planning.manges.includes(id)) return;
    ajouterRepas({ date: aujourdhui(), moment: r.moment, nom: r.nom, kcal: r.kcal, proteinesG: r.proteinesG, lipidesG: r.lipidesG, glucidesG: r.glucidesG });
    setPlanning({ ...planning, manges: [...planning.manges, id] });
  };

  const partagerCourses = async () => {
    if (!planning) return;
    try {
      await Share.share({ message: texteCourses(planning), title: 'Liste de courses' });
    } catch {
      Alert.alert('Partage impossible', 'Réessaie dans un instant.');
    }
  };

  const nouvelleSemaine = () =>
    Alert.alert('Nouvelle semaine', 'Préparer de nouveaux menus ? Ceux d’aujourd’hui seront remplacés.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Oui', onPress: () => setRefaire(true) },
    ]);

  const jour = planning?.jours.find((j) => j.date === jourChoisi) ?? planning?.jours[0];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onFermer}>
      <View style={{ flex: 1, backgroundColor: C.background }}>
        <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, paddingBottom: 8, gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Texte type="label" couleur={C.accent}>
                COACH IA
              </Texte>
              <Texte type="chiffre">Menus de la semaine</Texte>
            </View>
            <Pressable onPress={onFermer} hitSlop={10} style={rond}>
              <Texte type="gras">✕</Texte>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
            {erreur && (
              <Carte accent={C.danger}>
                <Texte couleur={C.danger}>{erreur}</Texte>
                {/clé/i.test(erreur) && (
                  <Bouton
                    titre="Aller au Profil"
                    onPress={() => {
                      onFermer();
                      router.navigate({ pathname: '/profil', params: { cle: '1' } });
                    }}
                  />
                )}
              </Carte>
            )}

            {!aJour || !planning || !jour ? (
              <Preparation
                obj={obj}
                regime={profil?.regime}
                envies={envies}
                setEnvies={setEnvies}
                collation={collation}
                setCollation={setCollation}
                attente={attente}
                onPreparer={preparer}
                onAnnuler={refaire ? () => setRefaire(false) : undefined}
              />
            ) : (
              <>
                <View style={{ flexDirection: 'row', backgroundColor: C.backgroundElement, borderRadius: 16, padding: 4, borderWidth: 1, borderColor: C.bordure }}>
                  {(['menus', 'courses'] as const).map((v) => (
                    <Pressable key={v} onPress={() => setVue(v)} style={{ flex: 1, borderRadius: 12, paddingVertical: 10, alignItems: 'center', backgroundColor: vue === v ? C.accent : 'transparent' }}>
                      <Texte type="gras" couleur={vue === v ? C.accentText : C.textSecondary}>
                        {v === 'menus' ? '🍽️ Menus' : '🛒 Courses'}
                      </Texte>
                    </Pressable>
                  ))}
                </View>

                {vue === 'courses' ? (
                  <Courses planning={planning} onPartager={partagerCourses} />
                ) : (
                  <>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                      {planning.jours.map((j) => {
                        const actif = j.date === jour.date;
                        return (
                          <Pressable
                            key={j.date}
                            onPress={() => {
                              setJourChoisi(j.date);
                              setOuvert(null);
                            }}
                            style={{ alignItems: 'center', width: 54, paddingVertical: 8, borderRadius: 14, backgroundColor: actif ? C.accent : C.backgroundSelected }}>
                            <Texte type="petit" couleur={actif ? C.accentText : C.textSecondary}>
                              {j.date === aujourdhui() ? 'Auj.' : nomJourCourt(j.date)}
                            </Texte>
                            <Texte type="gras" couleur={actif ? C.accentText : C.text}>
                              {Number(j.date.slice(8))}
                            </Texte>
                          </Pressable>
                        );
                      })}
                    </ScrollView>

                    <ResumeJour jour={jour} objectif={planning.objectifKcal} />

                    {jour.repas.map((r) => {
                      const id = cleMange(jour.date, r.moment);
                      return (
                        <CarteRepas
                          key={id}
                          repas={r}
                          ouvert={ouvert === id}
                          mange={planning.manges.includes(id)}
                          enChangement={change === id}
                          occupe={!!change}
                          onOuvrir={() => setOuvert(ouvert === id ? null : id)}
                          onManger={() => manger(jour, r)}
                          onChanger={() => changer(jour, r)}
                        />
                      );
                    })}

                    {planning.conseil ? (
                      <Carte>
                        <Texte type="label">LE CONSEIL DU COACH</Texte>
                        <Texte>{planning.conseil}</Texte>
                      </Carte>
                    ) : null}
                  </>
                )}

                <Pressable onPress={nouvelleSemaine} style={{ alignSelf: 'center', padding: 8 }}>
                  <Texte type="petit">Préparer une nouvelle semaine</Texte>
                </Pressable>
              </>
            )}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function Preparation(props: {
  obj: { kcal: number; proteinesG: number } | null;
  regime?: string;
  envies: string;
  setEnvies: (s: string) => void;
  collation: 'oui' | 'non';
  setCollation: (v: 'oui' | 'non') => void;
  attente: boolean;
  onPreparer: () => void;
  onAnnuler?: () => void;
}) {
  return (
    <>
      <Texte type="petit">
        Le coach prépare tes repas des 7 prochains jours, avec les recettes et la liste de courses, en respectant ton objectif et ton régime.
      </Texte>
      <Carte>
        <Texte type="label">CE QUE LE COACH VA RESPECTER</Texte>
        {props.obj ? (
          <Texte>
            🎯 {fmt(props.obj.kcal)} kcal par jour, dont {props.obj.proteinesG} g de protéines
          </Texte>
        ) : (
          <Texte couleur={C.orange}>Remplis ton profil pour avoir un objectif kcal sur mesure (sinon : 2 000 kcal).</Texte>
        )}
        <Texte>{props.regime ? `🚫 ${props.regime}` : '🚫 Aucun régime ni allergie indiqué (à remplir dans le Profil si besoin)'}</Texte>
      </Carte>
      <Champ
        libelle="Tes envies (facultatif)"
        value={props.envies}
        onChangeText={props.setEnvies}
        placeholder="Ex. j’adore le poulet, petit budget, pas de cuisine le midi"
        multiline
      />
      <Choix
        libelle="Une collation l’après-midi ?"
        options={[
          { valeur: 'oui', texte: 'Oui' },
          { valeur: 'non', texte: 'Non, 3 repas' },
        ]}
        valeur={props.collation}
        onChange={props.setCollation}
      />
      {props.attente ? (
        <Carte>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <ActivityIndicator color={C.accent} />
            <Texte type="gras">Le coach prépare ta semaine…</Texte>
          </View>
          <Texte type="petit">Ça prend environ 30 secondes à 1 minute. Ne ferme pas l’appli.</Texte>
        </Carte>
      ) : (
        <Bouton titre="Préparer ma semaine" onPress={props.onPreparer} />
      )}
      {props.onAnnuler && !props.attente && <Bouton titre="Garder mes menus actuels" secondaire onPress={props.onAnnuler} />}
    </>
  );
}

function ResumeJour({ jour, objectif }: { jour: JourPlanifie; objectif: number }) {
  const t = totalJour(jour);
  const ecart = ecartJour(jour, objectif);
  const couleur = ecart === 'ok' ? C.accent : C.orange;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
      <View>
        <Texte type="label">{nomJour(jour.date).toUpperCase()}</Texte>
        <Texte type="chiffre">
          {fmt(t.kcal)}
          <Texte type="petit">{` / ${fmt(objectif)} kcal`}</Texte>
        </Texte>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Texte type="petit" couleur={couleur}>
          {ecart === 'ok' ? '✓ dans ton objectif' : ecart === 'trop' ? 'un peu au-dessus' : 'un peu en dessous'}
        </Texte>
        <Texte type="petit">{fmt(t.proteinesG)} g de protéines</Texte>
      </View>
    </View>
  );
}

function CarteRepas(props: {
  repas: RepasPlanifie;
  ouvert: boolean;
  mange: boolean;
  enChangement: boolean;
  occupe: boolean;
  onOuvrir: () => void;
  onManger: () => void;
  onChanger: () => void;
}) {
  const r = props.repas;
  const alerte = !!r.alertes?.length;
  return (
    <Carte accent={alerte ? C.orange : props.mange ? C.accent : undefined}>
      <Pressable onPress={props.onOuvrir} style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Texte type="label" couleur={C.accent}>
            {LIBELLES_MOMENT[r.moment].toUpperCase()}
          </Texte>
          <Texte type="petit">{props.ouvert ? 'Fermer ▲' : 'Recette ▼'}</Texte>
        </View>
        <Texte type="gras">{r.nom}</Texte>
        <Texte type="petit">
          {fmt(r.kcal)} kcal · {r.proteinesG} g protéines{r.tempsMin ? ` · ⏱ ${r.tempsMin} min` : ''}
        </Texte>
        {alerte && <Texte couleur={C.orange}>⚠️ Contient peut-être : {r.alertes!.join(', ')}. Touche « Changer ».</Texte>}
      </Pressable>

      {props.ouvert && (
        <View style={{ gap: 6, marginTop: 4 }}>
          <Texte type="label">INGRÉDIENTS (1 PERSONNE)</Texte>
          {r.ingredients.map((i, k) => (
            <Texte key={k}>• {i}</Texte>
          ))}
          <Texte type="label" style={{ marginTop: 6 }}>
            PRÉPARATION
          </Texte>
          {r.etapes.map((e, k) => (
            <Texte key={k}>
              {k + 1}. {e}
            </Texte>
          ))}
        </View>
      )}

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
        <Pressable
          disabled={props.mange}
          onPress={props.onManger}
          style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: props.mange ? C.backgroundSelected : C.accent }}>
          <Texte type="gras" couleur={props.mange ? C.accent : C.accentText}>
            {props.mange ? '✓ Noté dans Repas' : 'Je mange ça'}
          </Texte>
        </Pressable>
        <Pressable
          disabled={props.occupe}
          onPress={props.onChanger}
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: C.backgroundSelected, opacity: props.occupe && !props.enChangement ? 0.5 : 1 }}>
          {props.enChangement ? <ActivityIndicator color={C.accent} /> : <Texte type="gras">🔄 Changer</Texte>}
        </Pressable>
      </View>
    </Carte>
  );
}

function Courses({ planning, onPartager }: { planning: Planning; onPartager: () => void }) {
  return (
    <>
      <Texte type="petit">Tout ce qu’il faut pour les 7 jours. Partage-la sur WhatsApp ou dans tes notes avant d’aller au magasin.</Texte>
      {planning.courses.map((r) => (
        <Carte key={r.rayon}>
          <Texte type="label">{r.rayon.toUpperCase()}</Texte>
          {r.articles.map((a, k) => (
            <Texte key={k}>• {a}</Texte>
          ))}
        </Carte>
      ))}
      <Bouton titre="Partager la liste" onPress={onPartager} />
    </>
  );
}

const rond = { width: 42, height: 42, borderRadius: 21, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: C.backgroundSelected };
