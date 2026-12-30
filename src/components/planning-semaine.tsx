// Menus de la semaine préparés à l'avance par le coach IA, avec recettes et liste de courses.
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CoursesSemaine } from '@/components/courses-semaine';
import { ModeCuisine } from '@/components/mode-cuisine';
import { Bouton, C, Carte, Champ, Choix, Segments, Texte } from '@/components/ui';
import type { ModifierPlanning } from '@/hooks/use-planning';
import { basculerRecette, estPreferee, regimeComplet, type PreferencesMenus } from '@/lib/coach-perso';
import { echanger, estMange, persoRestants } from '@/lib/courses';
import { ErreurAnalyse, lireCleApi } from '@/lib/ia-commun';
import { disponible } from '@/lib/essai';
import { cibleJour, cibleMenus, joursPourIA, menusVisibles, momentsManquants, phraseMenus, type CibleJour } from '@/lib/menus-gros-repas';
import { objectifMacros, sansGrosRepas } from '@/lib/nutrition';
import {
  cleMange,
  ecartJour,
  LIBELLES_MOMENT,
  MOMENTS_PLANNING,
  momentsVoulus,
  nomJour,
  nomJourCourt,
  planningEnCours,
  septJours,
  REGLAGES_DEFAUT,
  resumeReglages,
  totalJour,
  verifierPlanning,
  type ContextePlanning,
  type Cuisine,
  type JourPlanifie,
  type MomentPlanning,
  type Planning,
  type ReglagesMenus,
  type RepasPlanifie,
} from '@/lib/planning';
import { genererPlanning, remplacerDans, remplacerRepas } from '@/lib/planning-ia';
import { ajusterA, ajusterJour, TOLERANCE } from '@/lib/portions';
import { aujourdhui, useStore } from '@/lib/store';

export type VuePlanning = 'menus' | 'courses' | 'recettes';

const VUES: { valeur: VuePlanning; texte: string }[] = [
  { valeur: 'menus', texte: 'Menus' },
  { valeur: 'courses', texte: 'Courses' },
  { valeur: 'recettes', texte: 'Préférées' },
];

/** Ce qu'on peut chercher à la place d'un plat. */
const ENVIES_CHANGER: { texte: string; demande?: string }[] = [
  { texte: '🎲 Surprends-moi' },
  { texte: '⚡ Plus rapide', demande: 'Je veux un plat plus rapide : 10 minutes maximum.' },
  { texte: '💶 Moins cher', demande: 'Je veux un plat moins cher, avec des ingrédients de base.' },
  { texte: '🥦 Sans viande', demande: 'Je veux un plat sans viande ni poisson.' },
  { texte: '❄️ Sans cuisson', demande: 'Je veux un plat froid, sans aucune cuisson.' },
];

const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR');

type Props = {
  visible: boolean;
  onFermer: () => void;
  vue: VuePlanning;
  onVue: (v: VuePlanning) => void;
  planning: Planning | null;
  modifier: ModifierPlanning;
};

export function PlanningSemaine({ visible, onFermer, vue, onVue, planning, modifier }: Props) {
  const { jour: auj, profil, enregistrerProfil, repas, ajouterRepas, supprimerRepas, coach, modifierCoach } = useStore();
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [choisi, setJourChoisi] = useState<string | null>(null);
  const jourChoisi = choisi ?? auj;
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [change, setChange] = useState<string | null>(null);
  const [refaire, setRefaire] = useState(false);
  const [cuisine, setCuisine] = useState<RepasPlanifie | null>(null);

  // Réglages gardés dès qu'on y touche. Sinon, on reprend ceux de la semaine précédente.
  const envies = coach?.menus?.envies ?? planning?.envies ?? '';
  const frigo = coach?.menus?.frigo ?? '';
  const reglages = coach?.menus?.reglages ?? planning?.reglages ?? REGLAGES_DEFAUT;
  // Le même réglage que dans le Profil : le changer ici le change partout.
  const moments = momentsVoulus(profil?.repasHabituels);
  const reglerMoments = (liste: MomentPlanning[]) => profil && enregistrerProfil({ ...profil, repasHabituels: liste });
  const regler = (m: PreferencesMenus) => modifierCoach((c) => ({ menus: { ...c.menus, ...m } }));
  const regime = regimeComplet(profil?.regime, coach?.souvenirs);
  const recettes = coach?.recettes ?? [];
  const idsJournal = new Set(repas.map((r) => r.id));
  const preferer = (r: RepasPlanifie) => modifierCoach((c) => ({ recettes: basculerRecette(c.recettes ?? [], r) }));

  const obj = profil ? objectifMacros(sansGrosRepas(profil), auj) : null;
  // Les menus gardent l'objectif habituel ; celui d'un jour particulier (gros repas, jour allégé) est calculé à l'affichage.
  const suivi = profil && disponible('menus-gros-repas') ? profil : null;
  const base = obj?.kcal ?? 2000;
  const cible = (date: string) => (planning ? cibleMenus(planning, suivi, date, moments, idsJournal) : cibleJour(suivi, base, date, moments));
  const visible7 = planning && menusVisibles(planning, suivi, moments, idsJournal);
  const aJour = planningEnCours(planning, auj) && !refaire;

  const contexte = (dates: string[]): ContextePlanning => ({
    prenom: profil?.prenom,
    objectifKcal: base,
    proteinesG: obj?.proteinesG ?? 120,
    regime,
    envies: envies.trim() || undefined,
    moments,
    dates,
    reglages,
    frigo: frigo.trim() || undefined,
    preferees: recettes.slice(0, 10).map((r) => r.nom),
    souvenirs: coach?.souvenirs,
    parJour: joursPourIA(suivi, base, dates, moments),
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
      modifier((ancien) => ({ ...p, perso: persoRestants(ancien) }));
      setJourChoisi(debut);
      regler({ frigo: undefined });
      setOuvert(null);
      onVue('menus');
      setRefaire(false);
    } catch (e) {
      setErreur(e instanceof ErreurAnalyse ? e.message : 'Erreur inattendue, réessaie.');
    } finally {
      setAttente(false);
    }
  };

  const remplacer = (date: string, r: RepasPlanifie) => modifier((p) => p && { ...p, jours: remplacerDans(p.jours, date, r) });

  /** Ce qu'un plat doit apporter pour que son jour arrive à l'objectif. */
  const kcalVoulues = (jour: JourPlanifie, r: RepasPlanifie) => cible(jour.date).menus - totalJour({ ...jour, repas: jour.repas.filter((x) => x.moment !== r.moment) }).kcal;

  const ajusterPortions = (date: string) =>
    modifier((p) => {
      if (!p) return p;
      const { menus, gros } = cibleMenus(p, suivi, date, moments, idsJournal);
      return {
        ...p,
        jours: p.jours.map((j) => {
          if (j.date !== date) return j;
          // Le plat mis de côté par un gros repas garde sa portion : il revient tel quel si le gros repas est annulé.
          const cote = gros && j.repas.find((r) => r.moment === gros.moment);
          return ajusterJour(j, menus + (cote?.kcal ?? 0), (r) => r === cote || estMange(p, date, r.moment, idsJournal));
        }),
      };
    });

  const changer = async (jour: JourPlanifie, r: RepasPlanifie, demande?: string) => {
    if (!planning || change) return;
    const id = cleMange(jour.date, r.moment);
    setChange(id);
    setErreur(null);
    try {
      const c = { ...contexte(planning.jours.map((j) => j.date)), envies: planning.envies, reglages: planning.reglages, frigo: undefined, preferees: undefined };
      const nouveau = await remplacerRepas(await cle(), c, jour, r, undefined, undefined, demande);
      remplacer(jour.date, ajusterA(nouveau, kcalVoulues(jour, r)));
      setOuvert(id);
    } catch (e) {
      setErreur(e instanceof ErreurAnalyse ? e.message : 'Erreur inattendue, réessaie.');
    } finally {
      setChange(null);
    }
  };

  /** Met une recette préférée à la place, après avoir revérifié le régime. */
  const mettrePreferee = (jour: JourPlanifie, r: RepasPlanifie, choisie: RepasPlanifie) => {
    const [verifie] = verifierPlanning([{ date: jour.date, repas: [{ ...choisie, moment: r.moment, remplace: true }] }], regime)[0].repas;
    remplacer(jour.date, ajusterA(verifie, kcalVoulues(jour, r)));
  };

  /** Note le repas dans le journal, au jour du menu (ou aujourd'hui s'il était prévu plus tard). */
  const manger = (date: string, r: RepasPlanifie) =>
    ajouterRepas({ date: date < aujourdhui() ? date : aujourdhui(), moment: r.moment, nom: r.nom, kcal: r.kcal, proteinesG: r.proteinesG, lipidesG: r.lipidesG, glucidesG: r.glucidesG });

  const basculerMange = (jour: JourPlanifie, r: RepasPlanifie) => {
    if (!planning) return;
    const id = cleMange(jour.date, r.moment);
    if (estMange(planning, jour.date, r.moment, idsJournal)) {
      const note = planning.notes?.[id];
      if (note) supprimerRepas(note);
      modifier((p) => {
        if (!p) return p;
        const { [id]: _retire, ...notes } = p.notes ?? {};
        return { ...p, notes, manges: p.manges.filter((m) => m !== id) };
      });
    } else {
      const note = manger(jour.date, r);
      modifier((p) => p && { ...p, notes: { ...p.notes, [id]: note } });
    }
  };

  // Revérifié à chaque affichage : une allergie ajoutée après la préparation doit se voir sur les menus déjà faits.
  const jourBrut = visible7?.jours.find((j) => j.date === jourChoisi) ?? visible7?.jours[0];
  const jour = jourBrut && verifierPlanning([jourBrut], regime)[0];
  const cibleDuJour = jour ? cible(jour.date) : null;
  const gros = cibleDuJour?.gros;
  const misDeCote = gros && planning?.jours.find((j) => j.date === jour!.date)?.repas.find((r) => r.moment === gros.moment);
  const manquants = suivi && planning && jour && jour.date >= auj ? momentsManquants(planning, jour, gros?.moment) : [];
  const aPrevoir = (j: JourPlanifie, moment: MomentPlanning): RepasPlanifie => {
    const kcal = Math.max(200, Math.round((cible(j.date).menus - totalJour(j).kcal) / manquants.length / 10) * 10);
    return { moment, nom: '', kcal, proteinesG: Math.round((kcal * 0.3) / 4), lipidesG: 0, glucidesG: 0, tempsMin: 0, ingredients: [], etapes: [] };
  };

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

            {(aJour || recettes.length > 0) && <Segments options={VUES} valeur={vue} onChange={onVue} />}

            {vue === 'recettes' && (aJour || recettes.length > 0) ? (
              <RecettesPreferees recettes={verifierPlanning([{ date: '', repas: recettes }], regime)[0].repas} idsJournal={idsJournal} onManger={(r) => manger(aujourdhui(), r)} onAnnuler={supprimerRepas} onRetirer={preferer} onCuisiner={setCuisine} />
            ) : !aJour || !planning || !jour ? (
              <Preparation
                obj={obj}
                grosRepas={phraseMenus(suivi, base, septJours(auj), moments, auj)}
                regime={regime}
                envies={envies}
                frigo={frigo}
                reglages={reglages}
                moments={moments}
                onMoments={reglerMoments}
                onRegler={regler}
                attente={attente}
                onPreparer={preparer}
                onAnnuler={refaire ? () => setRefaire(false) : undefined}
              />
            ) : (
              <>
                {vue === 'courses' ? (
                  <CoursesSemaine planning={visible7 ?? planning} modifier={modifier} />
                ) : (
                  <>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Modifier les réglages des menus"
                      onPress={() => setRefaire(true)}
                      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.backgroundElement, borderColor: C.bordure, borderWidth: 1, borderRadius: 14, padding: 12, opacity: pressed ? 0.7 : 1 })}>
                      <Texte>⚙️</Texte>
                      <Texte type="petit" couleur={C.text} style={{ flex: 1 }}>
                        {resumeReglages(planning.reglages ?? REGLAGES_DEFAUT, MOMENTS_PLANNING.filter((m) => planning.jours.some((j) => j.repas.some((r) => r.moment === m))))}
                      </Texte>
                      <Texte type="petit" couleur={C.accent}>
                        Modifier
                      </Texte>
                    </Pressable>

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
                              {j.date === auj ? 'Auj.' : nomJourCourt(j.date)}
                            </Texte>
                            <Texte type="gras" couleur={actif ? C.accentText : C.text}>
                              {Number(j.date.slice(8))}
                            </Texte>
                          </Pressable>
                        );
                      })}
                    </ScrollView>

                    <ResumeJour
                      jour={jour}
                      cible={cible(jour.date)}
                      habituel={planning.objectifKcal}
                      ajustable={!suivi || (!manquants.length && jour.repas.some((r) => !estMange(planning, jour.date, r.moment, idsJournal)))}
                      onAjuster={() => ajusterPortions(jour.date)}
                    />

                    {jour.repas.map((r) => {
                      const id = cleMange(jour.date, r.moment);
                      return (
                        <CarteRepas
                          key={id}
                          repas={r}
                          ouvert={ouvert === id}
                          mange={estMange(planning, jour.date, r.moment, idsJournal)}
                          enChangement={change === id}
                          occupe={!!change}
                          preferee={estPreferee(recettes, r)}
                          recettes={recettes.filter((x) => x.nom !== r.nom && (x.moment === r.moment || (estRepasPrincipal(x) && estRepasPrincipal(r))))}
                          jours={planning.jours
                            .filter((j) => j.date !== jour.date && j.repas.some((x) => x.moment === r.moment) && !estMange(planning, j.date, r.moment, idsJournal) && cible(j.date).gros?.moment !== r.moment)
                            .map((j) => j.date)}
                          onOuvrir={() => setOuvert(ouvert === id ? null : id)}
                          onManger={() => basculerMange(jour, r)}
                          onChanger={(demande) => changer(jour, r, demande)}
                          onMettre={(x) => mettrePreferee(jour, r, x)}
                          onEchanger={(date) => modifier((p) => p && echanger(p, r.moment, jour.date, date))}
                          onPreferer={() => preferer(r)}
                          onCuisiner={() => setCuisine(r)}
                        />
                      );
                    })}

                    {gros && <CarteGrosRepas gros={gros} plat={misDeCote} />}
                    {manquants.map((m) => {
                      const vide = aPrevoir(jour, m);
                      const choix = recettes.filter((x) => x.moment === m || (estRepasPrincipal(x) && estRepasPrincipal(vide)));
                      return (
                        <Carte key={m}>
                          <Texte type="label" couleur={C.accent}>
                            {LIBELLES_MOMENT[m].toUpperCase()}
                          </Texte>
                          <Texte>Rien de prévu. Il reste environ {fmt(vide.kcal)} kcal.</Texte>
                          {change === cleMange(jour.date, m) ? <ActivityIndicator color={C.accent} /> : <Bouton titre="Demander un plat au coach" onPress={() => changer(jour, vide)} desactive={!!change} />}
                          {choix.length > 0 && (
                            <View style={puces}>
                              {choix.slice(0, 8).map((x) => (
                                <Puce key={x.nom} texte={`♥ ${x.nom} · ${fmt(x.kcal)} kcal`} onPress={() => mettrePreferee(jour, vide, x)} />
                              ))}
                            </View>
                          )}
                        </Carte>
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

                {vue === 'menus' && <Bouton titre="Préparer une nouvelle semaine" secondaire onPress={() => setRefaire(true)} />}
              </>
            )}
          </ScrollView>
        </SafeAreaView>
      </View>
      <ModeCuisine recette={cuisine} onFermer={() => setCuisine(null)} />
    </Modal>
  );
}

const estRepasPrincipal = (r: RepasPlanifie) => r.moment === 'dejeuner' || r.moment === 'diner';

const CUISINES: { valeur: Cuisine; texte: string; detail: string }[] = [
  { valeur: 'normal', texte: 'Normal', detail: 'Tu cuisines chaque jour, 30 minutes maximum par repas.' },
  { valeur: 'rapide', texte: 'Rapide', detail: 'Tu cuisines chaque jour, 15 minutes maximum par repas.' },
  { valeur: 'avance', texte: 'En avance', detail: 'Tu cuisines 2 fois dans la semaine. Les autres jours, tu réchauffes.' },
];

/** Cases « Tes repas » : on en garde au moins un. */
function ChoixRepas({ moments, onChange }: { moments: MomentPlanning[]; onChange: (m: MomentPlanning[]) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <Texte type="label">Les repas que tu prends</Texte>
      <View style={puces}>
        {MOMENTS_PLANNING.map((m) => {
          const pris = moments.includes(m);
          return (
            <Pressable
              key={m}
              accessibilityRole="checkbox"
              aria-checked={pris}
              accessibilityLabel={LIBELLES_MOMENT[m]}
              disabled={pris && moments.length === 1}
              onPress={() => onChange(MOMENTS_PLANNING.filter((x) => (x === m ? !pris : moments.includes(x))))}
              style={{ borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: pris ? C.accent : C.backgroundSelected }}>
              <Texte type="gras" couleur={pris ? C.accentText : C.text} style={{ fontSize: 13 }}>
                {pris ? `✓ ${LIBELLES_MOMENT[m]}` : LIBELLES_MOMENT[m]}
              </Texte>
            </Pressable>
          );
        })}
      </View>
      <Texte type="petit">Tes kcal du jour se partagent entre ces repas. Ce choix vaut pour toute l’appli.</Texte>
    </View>
  );
}

/** À la place du plat, le jour du gros repas. */
function CarteGrosRepas({ gros, plat }: { gros: NonNullable<CibleJour['gros']>; plat?: RepasPlanifie }) {
  return (
    <Carte accent={C.jaune}>
      <Texte type="label" couleur={C.jaune}>
        {LIBELLES_MOMENT[gros.moment].toUpperCase()}
      </Texte>
      <Texte type="gras">🎉 Gros repas prévu : rien à cuisiner</Texte>
      <Texte type="petit">Environ {fmt(gros.kcal)} kcal gardées pour lui. Profite, puis note-le dans Repas.</Texte>
      {plat && (
        <Texte type="petit">
          « {plat.nom} » est mis de côté.{plat.ingredients.length ? ` Si tu n’as pas fait tes courses, tu peux acheter en moins : ${plat.ingredients.join(', ')}.` : ''}
        </Texte>
      )}
    </Carte>
  );
}

function Preparation(props: {
  obj: { kcal: number; proteinesG: number } | null;
  /** Ce qu'un gros repas prévu change dans la semaine. */
  grosRepas: string | null;
  regime?: string;
  envies: string;
  frigo: string;
  reglages: ReglagesMenus;
  moments: MomentPlanning[];
  onMoments: (m: MomentPlanning[]) => void;
  onRegler: (m: PreferencesMenus) => void;
  attente: boolean;
  onPreparer: () => void;
  /** Présent quand des menus existent déjà : revenir sans rien changer. */
  onAnnuler?: () => void;
}) {
  const { reglages } = props;
  const regler = (r: Partial<ReglagesMenus>) => props.onRegler({ reglages: { ...reglages, ...r } });
  if (props.attente) {
    return (
      <Carte>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <ActivityIndicator color={C.accent} />
          <Texte type="gras">Le coach prépare ta semaine…</Texte>
        </View>
        <Texte type="petit">{resumeReglages(reglages, props.moments)}</Texte>
        <Texte type="petit">Ça prend environ 30 secondes à 1 minute. Ne ferme pas l’appli.</Texte>
      </Carte>
    );
  }
  return (
    <>
      <Texte type="petit">
        {props.onAnnuler
          ? 'Tes réglages sont gardés. Tes menus actuels ne changent que si tu en prépares de nouveaux.'
          : 'Règle ta semaine : le coach prépare 7 jours de repas, les recettes et la liste de courses.'}
      </Texte>
      <ChoixRepas moments={props.moments} onChange={props.onMoments} />
      <Champ libelle="Déjà dans ton frigo (facultatif)" value={props.frigo} onChangeText={(frigo) => props.onRegler({ frigo })} placeholder="Ex. 4 œufs, une courgette, du riz" />
      <Champ libelle="Tes envies (facultatif)" value={props.envies} onChangeText={(envies) => props.onRegler({ envies })} placeholder="Ex. j’adore le poulet" />
      <Choix
        libelle="Pour combien de personnes ?"
        options={['1', '2', '3', '4', '5', '6'].map((n) => ({ valeur: n, texte: n }))}
        valeur={String(reglages.personnes)}
        onChange={(n) => regler({ personnes: Number(n) })}
      />
      <View style={{ gap: 6 }}>
        <Choix libelle="Ta façon de cuisiner" options={CUISINES} valeur={reglages.cuisine} onChange={(cuisine) => regler({ cuisine })} />
        <Texte type="petit">{CUISINES.find((c) => c.valeur === reglages.cuisine)?.detail}</Texte>
      </View>
      <Choix
        libelle="Budget"
        options={[
          { valeur: 'normal', texte: 'Normal' },
          { valeur: 'petit', texte: 'Petit budget' },
        ]}
        valeur={reglages.petitBudget ? 'petit' : 'normal'}
        onChange={(b) => regler({ petitBudget: b === 'petit' })}
      />
      <Texte type="petit" couleur={props.obj ? undefined : C.orange}>
        {props.obj ? `🎯 ${fmt(props.obj.kcal)} kcal par personne et par jour, dont ${props.obj.proteinesG} g de protéines` : 'Remplis ton profil pour avoir un objectif kcal sur mesure (sinon : 2 000 kcal).'}
        {props.grosRepas ? `\n🎉 ${props.grosRepas}` : ''}
        {`\n🚫 ${props.regime ?? 'Aucun régime ni allergie indiqué (à remplir dans le Profil si besoin)'}`}
      </Texte>
      <Bouton titre={props.onAnnuler ? 'Remplacer mes menus' : 'Préparer ma semaine'} onPress={props.onPreparer} />
      {props.onAnnuler && <Bouton titre="Garder mes menus actuels" secondaire onPress={props.onAnnuler} />}
    </>
  );
}

function ResumeJour(props: { jour: JourPlanifie; cible: CibleJour; habituel: number; ajustable: boolean; onAjuster: () => void }) {
  const { jour, cible, onAjuster } = props;
  const t = totalJour(jour);
  const { menus } = cible;
  const ecart = ecartJour(jour, menus);
  // Un jour allégé : les portions préparées avant sont trop grandes, même si l'écart reste petit.
  const decale = !cible.gros && cible.objectif !== props.habituel && Math.abs(t.kcal - menus) > menus * TOLERANCE;
  const couleur = ecart === 'ok' ? C.accent : C.orange;
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Texte type="label">{nomJour(jour.date).toUpperCase()}</Texte>
          <Texte type="chiffre">
            {fmt(t.kcal + (cible.gros?.kcal ?? 0))}
            <Texte type="petit">{` / ${fmt(cible.objectif)} kcal`}</Texte>
          </Texte>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Texte type="petit" couleur={couleur}>
            {ecart === 'ok' ? '✓ dans ton objectif' : ecart === 'trop' ? 'un peu au-dessus' : 'un peu en dessous'}
          </Texte>
          <Texte type="petit">{fmt(t.proteinesG)} g de protéines</Texte>
        </View>
      </View>
      {cible.objectif < props.habituel && <Texte type="petit">Jour un peu allégé autour de ton gros repas.</Texte>}
      {(ecart !== 'ok' || decale) && props.ajustable && <Bouton titre={cible.gros ? 'Ajuster les autres portions' : `Ajuster les portions à ${fmt(menus)} kcal`} secondaire onPress={onAjuster} />}
    </>
  );
}

/** Ingrédients, préparation et bouton du mode cuisine. */
function Recette({ recette: r, onCuisiner }: { recette: RepasPlanifie; onCuisiner: () => void }) {
  return (
    <View style={{ gap: 6, marginTop: 4 }}>
      <Texte type="label">INGRÉDIENTS ({(r.personnes ?? 1) > 1 ? `${r.personnes} PERSONNES` : '1 PERSONNE'})</Texte>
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
      {r.etapes.length > 0 && <Bouton titre="🍳 Cuisiner pas à pas" secondaire onPress={onCuisiner} />}
    </View>
  );
}

function Coeur({ nom, actif, onPress }: { nom: string; actif: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={actif ? `Retirer ${nom} des préférées` : `Mettre ${nom} dans les préférées`} onPress={onPress} hitSlop={10}>
      <Texte style={{ fontSize: 20 }} couleur={actif ? C.danger : C.textSecondary}>
        {actif ? '♥' : '♡'}
      </Texte>
    </Pressable>
  );
}

function Puce({ texte, onPress }: { texte: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: C.backgroundSelected, opacity: pressed ? 0.6 : 1 })}>
      <Texte type="petit" couleur={C.text}>
        {texte}
      </Texte>
    </Pressable>
  );
}

const puces = { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8 };

function CarteRepas(props: {
  repas: RepasPlanifie;
  ouvert: boolean;
  mange: boolean;
  enChangement: boolean;
  occupe: boolean;
  preferee: boolean;
  /** Recettes préférées qui peuvent prendre la place de ce repas. */
  recettes: RepasPlanifie[];
  /** Jours avec qui on peut échanger ce repas. */
  jours: string[];
  onOuvrir: () => void;
  onManger: () => void;
  onChanger: (demande?: string) => void;
  onMettre: (r: RepasPlanifie) => void;
  onEchanger: (date: string) => void;
  onPreferer: () => void;
  onCuisiner: () => void;
}) {
  const { jour: auj } = useStore();
  const [choix, setChoix] = useState(false);
  const r = props.repas;
  const alerte = !!r.alertes?.length;
  const choisir = (action: () => void) => () => {
    setChoix(false);
    action();
  };
  return (
    <Carte accent={alerte ? C.orange : props.mange ? C.accent : undefined}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Texte type="label" couleur={C.accent}>
          {LIBELLES_MOMENT[r.moment].toUpperCase()}
        </Texte>
        <Coeur nom={r.nom} actif={props.preferee} onPress={props.onPreferer} />
      </View>
      <Pressable accessibilityRole="button" onPress={props.onOuvrir} style={{ gap: 4 }}>
        <Texte type="gras">{r.nom}</Texte>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Texte type="petit" style={{ flexShrink: 1 }}>
            {fmt(r.kcal)} kcal · {r.proteinesG} g protéines{r.tempsMin ? ` · ⏱ ${r.tempsMin} min` : ''}
          </Texte>
          <Texte type="petit">{props.ouvert ? 'Fermer ▲' : 'Recette ▼'}</Texte>
        </View>
        {alerte && <Texte couleur={C.orange}>⚠️ Contient peut-être : {r.alertes!.join(', ')}. Touche « Changer ».</Texte>}
      </Pressable>

      {props.ouvert && <Recette recette={r} onCuisiner={props.onCuisiner} />}

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
        <Pressable
          accessibilityRole="button"
          onPress={props.onManger}
          style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: props.mange ? C.backgroundSelected : C.accent }}>
          <Texte type="gras" couleur={props.mange ? C.accent : C.accentText}>
            {props.mange ? '✓ Noté dans Repas' : 'Je mange ça'}
          </Texte>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={props.occupe}
          onPress={props.mange ? props.onManger : () => setChoix(!choix)}
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: C.backgroundSelected, opacity: props.occupe && !props.enChangement ? 0.5 : 1 }}>
          {props.enChangement ? <ActivityIndicator color={C.accent} /> : <Texte type="gras">{props.mange ? 'Annuler' : choix ? 'Garder ce plat' : '🔄 Changer'}</Texte>}
        </Pressable>
      </View>

      {choix && !props.mange && !props.occupe && (
        <View style={{ gap: 8, marginTop: 6 }}>
          <Texte type="label">DEMANDER AU COACH</Texte>
          <View style={puces}>
            {ENVIES_CHANGER.map((e) => (
              <Puce key={e.texte} texte={e.texte} onPress={choisir(() => props.onChanger(e.demande))} />
            ))}
          </View>
          {props.recettes.length > 0 && (
            <>
              <Texte type="label">UNE RECETTE PRÉFÉRÉE</Texte>
              <View style={puces}>
                {props.recettes.slice(0, 8).map((x) => (
                  <Puce key={x.nom} texte={`♥ ${x.nom} · ${fmt(x.kcal)} kcal`} onPress={choisir(() => props.onMettre(x))} />
                ))}
              </View>
            </>
          )}
          {props.jours.length > 0 && (
            <>
              <Texte type="label">ÉCHANGER AVEC UN AUTRE JOUR</Texte>
              <View style={puces}>
                {props.jours.map((d) => (
                  <Puce key={d} texte={`⇄ ${d === auj ? 'Aujourd’hui' : nomJour(d)}`} onPress={choisir(() => props.onEchanger(d))} />
                ))}
              </View>
            </>
          )}
        </View>
      )}
    </Carte>
  );
}

function RecettesPreferees(props: {
  recettes: RepasPlanifie[];
  idsJournal: Set<string>;
  onManger: (r: RepasPlanifie) => string;
  onAnnuler: (id: string) => void;
  onRetirer: (r: RepasPlanifie) => void;
  onCuisiner: (r: RepasPlanifie) => void;
}) {
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [notees, setNotees] = useState<Record<string, string>>({});
  if (!props.recettes.length) return <Texte type="petit">Touche ♡ sur un repas de tes menus : la recette reste ici, même quand tu changes de semaine.</Texte>;
  return (
    <>
      <Texte type="petit">Le coach en remet dans tes prochaines semaines. Tu peux aussi en choisir une avec « 🔄 Changer » dans tes menus.</Texte>
      {props.recettes.map((r) => {
        const note = props.idsJournal.has(notees[r.nom]) ? notees[r.nom] : undefined;
        return (
          <Carte key={r.nom} accent={note ? C.accent : undefined}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable accessibilityRole="button" onPress={() => setOuverte(ouverte === r.nom ? null : r.nom)} style={{ flex: 1, gap: 4 }}>
                <Texte type="gras">{r.nom}</Texte>
                <Texte type="petit">
                  {fmt(r.kcal)} kcal · {r.proteinesG} g protéines · {ouverte === r.nom ? 'Fermer ▲' : 'Recette ▼'}
                </Texte>
                {r.alertes?.length ? <Texte couleur={C.orange}>⚠️ Contient peut-être : {r.alertes.join(', ')}.</Texte> : null}
              </Pressable>
              <Coeur nom={r.nom} actif onPress={() => props.onRetirer(r)} />
            </View>
            {ouverte === r.nom && <Recette recette={r} onCuisiner={() => props.onCuisiner(r)} />}
            <Bouton titre={note ? '✓ Noté · Annuler' : 'Je mange ça'} secondaire={!!note} onPress={() => (note ? props.onAnnuler(note) : setNotees({ ...notees, [r.nom]: props.onManger(r) }))} />
          </Carte>
        );
      })}
    </>
  );
}

const rond = { width: 42, height: 42, borderRadius: 21, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: C.backgroundSelected };
