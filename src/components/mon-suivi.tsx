// Écran « Mon suivi » (ouvert depuis la carte Poids) : poids, semaines, corps, trophées.
import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TraceCourbe } from '@/components/trace-courbe';
import { CourbeMesures } from '@/components/courbe-mesures';
import { BarreChemin } from '@/components/profil-resume';
import { CarteTourTaille } from '@/components/tour-taille';
import { Bouton, C, Carte, Champ, Choix, Segments, Texte } from '@/components/ui';
import { bilanHtml } from '@/lib/bilan-html';
import { partagerPdf, PDF_POSSIBLE } from '@/lib/bilan-pdf';
import { datesSeances, lundiDe } from '@/lib/journal-sport';
import { objectifMacros, sansGrosRepas } from '@/lib/nutrition';
import { dateCourte, lireDate } from '@/lib/photos-progression';
import {
  ZONES,
  cheminParcouru,
  etatJour,
  jourDifficile,
  joursNotes,
  mensurationValide,
  objectifDuJour,
  signe,
  statsSemaine,
  textePartage,
  tropheesSuivi,
  virgule,
  type EtatJour,
  type Zone,
} from '@/lib/progres';
import { bilanTourTaille } from '@/lib/seance-guidee';
import { useStore, type ProfilComplet } from '@/lib/store';
import { decalerJour } from '@/lib/suivi';

type Onglet = 'poids' | 'semaines' | 'corps' | 'trophees';
const jourMois = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const jourLong = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const COULEURS: Record<EtatJour, string> = { bien: C.accent, dessus: C.orange, peu: C.cyan, vide: C.bordure };

export function MonSuivi({ visible, onFermer }: { visible: boolean; onFermer: () => void }) {
  const { jour, profil } = useStore();
  const [onglet, setOnglet] = useState<Onglet>('poids');
  const insets = useSafeAreaInsets();
  if (!visible || !profil) return null;
  return (
    <Modal visible animationType="slide" onRequestClose={onFermer}>
      <View style={{ flex: 1, backgroundColor: C.background, paddingTop: insets.top }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}>
          <Pressable onPress={onFermer} hitSlop={12} accessibilityRole="button" accessibilityLabel="Fermer mon suivi">
            <Texte type="chiffre">‹</Texte>
          </Pressable>
          <Texte type="chiffre">Mon suivi</Texte>
        </View>
        <View style={{ paddingHorizontal: 16 }}>
          <Segments
            valeur={onglet}
            onChange={setOnglet}
            options={[
              { valeur: 'poids', texte: 'Poids' },
              { valeur: 'semaines', texte: 'Semaines' },
              { valeur: 'corps', texte: 'Corps' },
              { valeur: 'trophees', texte: 'Trophées' },
            ]}
          />
        </View>
        <ScrollView key={onglet} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 32 }}>
          {onglet === 'poids' && <Poids profil={profil} jour={jour} />}
          {onglet === 'semaines' && <Semaines profil={profil} jour={jour} />}
          {onglet === 'corps' && <Corps jour={jour} />}
          {onglet === 'trophees' && <Trophees profil={profil} jour={jour} />}
        </ScrollView>
      </View>
    </Modal>
  );
}

function Poids({ profil, jour }: { profil: ProfilComplet; jour: string }) {
  const { pesees } = useStore();
  const chemin = cheminParcouru(pesees, profil.poidsCibleKg, jour);
  return (
    <>
      {chemin && (
        <Carte>
          <Texte type="label">CHEMIN PARCOURU</Texte>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Chiffre valeur={virgule(chemin.departKg)} libelle="départ" />
            <Chiffre valeur={virgule(chemin.actuelKg)} libelle="moyenne 7 j" />
            <Chiffre valeur={virgule(chemin.cibleKg)} libelle="objectif" />
          </View>
          <BarreChemin pct={chemin.pct} />
          <Texte type="petit">
            {chemin.pct >= 100
              ? 'Objectif atteint. Bravo, le plus dur est fait ! 🏁'
              : chemin.palier
                ? `${chemin.pct} % du chemin. Prochaine étape : ${virgule(chemin.palier.kg)} kg, encore ${virgule(chemin.palier.resteKg)} kg.`
                : `${chemin.pct} % du chemin.`}
          </Texte>
        </Carte>
      )}
      <Carte>
        <Texte type="label">COURBE</Texte>
        <TraceCourbe pesees={pesees} cible={profil.poidsCibleKg} aujourdhui={jour} />
      </Carte>
      <HistoriquePesees jour={jour} />
    </>
  );
}

function HistoriquePesees({ jour }: { jour: string }) {
  const { pesees, ajouterPesee, supprimerPesee, santeConnectee } = useStore();
  const [dateTexte, setDateTexte] = useState(dateCourte(jour));
  const [kg, setKg] = useState('');
  const [modifiee, setModifiee] = useState<string | null>(null); // date de la pesée ouverte
  const [tout, setTout] = useState(false);
  const liste = [...pesees].reverse();

  const vider = () => {
    setModifiee(null);
    setKg('');
    setDateTexte(dateCourte(jour));
  };
  const enregistrer = () => {
    const date = lireDate(dateTexte);
    const v = Number(kg.replace(',', '.'));
    if (!date || date > jour) return Alert.alert('Date', `Indique une date passée, par exemple ${dateCourte(decalerJour(jour, -7))}.`);
    if (!(v >= 35 && v <= 300)) return Alert.alert('Pesée', 'Entre ton poids en kg, par exemple 88,5.');
    const poser = () => {
      if (modifiee && modifiee !== date) supprimerPesee(modifiee);
      ajouterPesee({ date, poidsKg: v });
      vider();
    };
    const deja = pesees.find((p) => p.date === date);
    if (deja && modifiee !== date) {
      return Alert.alert('Remplacer la pesée ?', `Tu as déjà noté ${virgule(deja.poidsKg)} kg le ${dateCourte(date)}.`, [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Remplacer', onPress: poser },
      ]);
    }
    poser();
  };
  const effacer = (date: string) =>
    Alert.alert('Effacer cette pesée ?', `Pesée du ${dateCourte(date)}.${santeConnectee ? ' Si elle vient de Health Connect, elle reviendra : corrige-la plutôt.' : ''}`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Effacer',
        style: 'destructive',
        onPress: () => {
          supprimerPesee(date);
          vider();
        },
      },
    ]);

  return (
    <Carte>
      <Texte type="label">{modifiee ? 'CORRIGER LA PESÉE' : 'TOUTES MES PESÉES'}</Texte>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Champ libelle="Date" value={dateTexte} onChangeText={setDateTexte} placeholder="21/12/2026" keyboardType="numbers-and-punctuation" />
        </View>
        <View style={{ flex: 1 }}>
          <Champ libelle="Poids (kg)" value={kg} onChangeText={setKg} placeholder="Ex. 88,5" keyboardType="decimal-pad" onSubmitEditing={enregistrer} />
        </View>
      </View>
      <Bouton titre={modifiee ? 'Enregistrer la correction' : 'Ajouter la pesée'} secondaire={!kg} onPress={enregistrer} />
      {modifiee && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Bouton titre="Annuler" secondaire onPress={vider} />
          </View>
          <View style={{ flex: 1 }}>
            <Bouton titre="Effacer" couleur={C.orange} onPress={() => effacer(modifiee)} />
          </View>
        </View>
      )}
      {liste.length > 0 && <Texte type="petit">Touche une pesée pour la corriger ou l’effacer.</Texte>}
      {liste.slice(0, tout ? undefined : 10).map((p, i) => {
        const ecart = liste[i + 1] ? p.poidsKg - liste[i + 1].poidsKg : null;
        return (
          <Pressable
            key={p.date}
            accessibilityRole="button"
            accessibilityLabel={`Corriger la pesée du ${dateCourte(p.date)}`}
            onPress={() => {
              setModifiee(p.date);
              setDateTexte(dateCourte(p.date));
              setKg(String(p.poidsKg).replace('.', ','));
            }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.bordure }}>
            <View style={{ flex: 1 }}>
              <Texte couleur={modifiee === p.date ? C.accent : undefined}>{dateCourte(p.date)}</Texte>
            </View>
            <Texte type="petit" couleur={ecart !== null && ecart < -0.05 ? C.accent : undefined}>
              {ecart === null ? 'départ' : signe(ecart)}
            </Texte>
            <Texte type="gras">{virgule(p.poidsKg)} kg</Texte>
          </Pressable>
        );
      })}
      {liste.length > 10 && !tout && <Bouton titre={`Tout voir (${liste.length})`} secondaire onPress={() => setTout(true)} />}
    </Carte>
  );
}

function Semaines({ profil, jour }: { profil: ProfilComplet; jour: string }) {
  const { repas, pesees, pas, eauMl, bilans, journalSport, seancesFaites } = useStore();
  const jours = joursNotes(repas);
  const seances = datesSeances(journalSport ?? [], seancesFaites, jour);
  const objectif = (date: string) => objectifDuJour(profil, bilans, date);
  const stats = (lundi: string) => statsSemaine({ jours, pesees, pas, datesSeances: seances }, lundi, jour, objectif);
  const lundi = lundiDe(jour);
  // Le lundi, la semaine en cours est encore vide : on montre d'abord la précédente.
  const [recul, setRecul] = useState(jour === lundi ? 1 : 0);
  const [choisi, setChoisi] = useState<string | null>(null);

  const s = stats(decalerJour(lundi, -7 * recul));
  const avant = stats(decalerJour(s.lundi, -7));
  const premier = [...jours.keys(), ...pesees.map((p) => p.date), ...seances].sort()[0] ?? jour;
  const plusAncienne = s.lundi <= lundiDe(premier);
  const cible = objectifDuJour(sansGrosRepas(profil), bilans, s.lundi);
  const max = Math.max(cible * 1.2, ...s.parJour.map((k) => k ?? 0));
  const difficile = jourDifficile(jours, jour);
  const macros = objectifMacros(profil);
  const changer = (n: number) => {
    setRecul(recul + n);
    setChoisi(null);
  };
  const ecart = (a: number | null, b: number | null, d = 0) => (a === null || b === null ? '' : signe(a - b, d));

  const ligne = (libelle: string, valeur: string, comparaison: string) => (
    <View key={libelle} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: C.bordure }}>
      <View style={{ flex: 1 }}>
        <Texte type="petit">{libelle}</Texte>
      </View>
      <Texte type="gras">{valeur}</Texte>
      <Texte type="petit" style={{ width: 52, textAlign: 'right' }}>
        {comparaison}
      </Texte>
    </View>
  );

  return (
    <>
      <Carte>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Fleche texte="‹" libelle="Semaine d’avant" desactive={plusAncienne} onPress={() => changer(1)} />
          <Texte type="gras">
            {recul === 0 ? 'Cette semaine' : recul === 1 ? 'Semaine dernière' : `${jourMois(s.lundi)} au ${jourMois(decalerJour(s.lundi, 6))}`}
          </Texte>
          <Fleche texte="›" libelle="Semaine d’après" desactive={recul === 0} onPress={() => changer(-1)} />
        </View>
        <View style={{ height: 116 }}>
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 20 + (cible / max) * 90, borderTopWidth: 1, borderStyle: 'dashed', borderColor: C.textSecondary }} />
          <View style={{ flexDirection: 'row', gap: 6, flex: 1 }}>
            {s.parJour.map((k, i) => {
              const date = decalerJour(s.lundi, i);
              return (
                <Pressable
                  key={date}
                  disabled={date > jour}
                  accessibilityRole="button"
                  accessibilityLabel={`${jourLong(date)} : ${k === null ? 'pas noté' : `${k} kcal`}`}
                  onPress={() => setChoisi(choisi === date ? null : date)}
                  style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', opacity: choisi && choisi !== date ? 0.5 : 1 }}>
                  <View style={{ width: '70%', height: k ? Math.max(4, (k / max) * 90) : 2, borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: COULEURS[etatJour(k ?? undefined, objectif(date))] }} />
                  <Texte type="petit" style={{ height: 20 }} couleur={date === jour ? C.accent : undefined}>
                    {'LMMJVSD'[i]}
                  </Texte>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {([['bien', 'dans l’objectif'], ['dessus', 'au-dessus'], ['peu', 'très bas']] as const).map(([e, texte]) => (
            <View key={e} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: COULEURS[e] }} />
              <Texte type="petit">{texte}</Texte>
            </View>
          ))}
        </View>
        <Texte type="petit">Pointillés : ton objectif ({cible} kcal). Touche un jour pour le détail.</Texte>
      </Carte>

      {choisi && (
        <DetailJour
          date={choisi}
          objectif={objectif(choisi)}
          repas={repas.filter((r) => r.date === choisi)}
          poids={pesees.find((p) => p.date === choisi)?.poidsKg}
          eau={eauMl[choisi]}
          pas={pas[choisi]}
          seances={seances.filter((d) => d === choisi).length}
        />
      )}

      <Carte>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Texte type="label">LA SEMAINE EN CHIFFRES</Texte>
          <Texte type="label">ÉCART</Texte>
        </View>
        {ligne('Poids moyen', s.poidsMoyen === null ? '—' : `${virgule(s.poidsMoyen)} kg`, ecart(s.poidsMoyen, avant.poidsMoyen, 1))}
        {ligne('kcal par jour', s.moyenneKcal === null ? '—' : String(s.moyenneKcal), ecart(s.moyenneKcal, avant.moyenneKcal))}
        {ligne(`Protéines par jour (vise ${macros.proteinesG} g)`, s.moyenneProteines === null ? '—' : `${s.moyenneProteines} g`, ecart(s.moyenneProteines, avant.moyenneProteines))}
        {ligne('Jours dans l’objectif', s.joursNotes ? `${s.joursBien} sur ${s.joursNotes}` : '—', '')}
        {ligne('Séances de sport', String(s.seances), ecart(s.seances, avant.seances))}
        {(s.pasMoyens !== null || avant.pasMoyens !== null) && ligne('Pas par jour', s.pasMoyens === null ? '—' : String(s.pasMoyens), ecart(s.pasMoyens, avant.pasMoyens))}
        <Texte type="petit">
          Écart avec la semaine d’avant.{recul === 0 ? ' Les moyennes s’arrêtent à hier : la journée n’est pas finie.' : ''}
        </Texte>
      </Carte>

      <Carte>
        <Texte type="label">TON JOUR LE PLUS DUR</Texte>
        {difficile ? (
          <Texte>
            Le <Texte type="gras">{difficile.nom}</Texte>, tu manges environ {difficile.ecartKcal} kcal de plus que les autres jours. Prévois ce repas à l’avance, ou mange un peu plus léger la veille.
          </Texte>
        ) : (
          <Texte type="petit">Aucun jour ne sort du lot pour l’instant. Il faut au moins 2 semaines de repas notés pour le voir.</Texte>
        )}
      </Carte>
    </>
  );
}

const MOMENTS = { 'petit-dej': 'Petit-déj', dejeuner: 'Déjeuner', diner: 'Dîner', collation: 'Collation', boisson: 'Boisson' };

function DetailJour({ date, objectif, repas, poids, eau, pas, seances }: { date: string; objectif: number; repas: ReturnType<typeof useStore>['repas']; poids?: number; eau?: number; pas?: number; seances: number }) {
  const total = Math.round(repas.reduce((s, r) => s + r.kcal, 0));
  const infos = [
    poids !== undefined && `⚖️ ${virgule(poids)} kg`,
    !!eau && `💧 ${virgule(eau / 1000)} L`,
    !!pas && `👟 ${pas} pas`,
    seances > 0 && `💪 ${seances} séance${seances > 1 ? 's' : ''}`,
  ].filter(Boolean);
  return (
    <Carte>
      <Texte type="label">{jourLong(date).toUpperCase()}</Texte>
      <Texte type="gras">{repas.length ? `${total} kcal sur ${objectif}` : 'Aucun repas noté'}</Texte>
      {infos.length > 0 && <Texte type="petit">{infos.join('  ·  ')}</Texte>}
      {repas.map((r) => (
        <View key={r.id} style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Texte>{r.nom}</Texte>
            <Texte type="petit">{MOMENTS[r.moment] ?? ''}</Texte>
          </View>
          <Texte type="petit">{Math.round(r.kcal)} kcal</Texte>
        </View>
      ))}
    </Carte>
  );
}

function Corps({ jour }: { jour: string }) {
  const { mensurations, ajouterMensuration, supprimerMensuration } = useStore();
  const [zone, setZone] = useState<Zone>('hanches');
  const [cm, setCm] = useState('');
  const infos = ZONES.find((z) => z.valeur === zone)!;
  const liste = mensurations?.[zone] ?? [];
  const bilan = bilanTourTaille(liste);
  const noter = () => {
    const v = Number(cm.replace(',', '.'));
    if (!mensurationValide(zone, v)) return Alert.alert(infos.texte, `Entre une mesure en cm, entre ${infos.min} et ${infos.max}.`);
    ajouterMensuration(zone, { date: jour, cm: Math.round(v * 10) / 10 });
    setCm('');
  };
  return (
    <>
      <CarteTourTaille jour={jour} />
      <Carte>
        <Texte type="label">AUTRES MENSURATIONS</Texte>
        <Choix
          options={ZONES.map((z) => ({ valeur: z.valeur, texte: z.texte }))}
          valeur={zone}
          onChange={(z) => {
            setZone(z);
            setCm('');
          }}
        />
        {bilan && (
          <Texte type="chiffre">
            {virgule(bilan.dernier.cm)} cm{' '}
            {liste.length > 1 && (
              <Texte type="petit">
                {signe(bilan.ecartCm)} cm depuis le {dateCourte(bilan.depuis)}
              </Texte>
            )}
          </Texte>
        )}
        <CourbeMesures liste={liste} />
        <Texte type="petit">{infos.aide} Une fois par mois suffit.</Texte>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Champ keyboardType="decimal-pad" value={cm} onChangeText={setCm} onSubmitEditing={noter} placeholder={`${infos.texte} (cm)`} />
          </View>
          <Bouton titre="Noter" onPress={noter} />
        </View>
        {bilan && (
          <Pressable onPress={() => supprimerMensuration(zone, bilan.dernier.date)} hitSlop={8} accessibilityRole="button">
            <Texte type="petit">Effacer la mesure du {dateCourte(bilan.dernier.date)}</Texte>
          </Pressable>
        )}
      </Carte>
    </>
  );
}

function Trophees({ profil, jour }: { profil: ProfilComplet; jour: string }) {
  const { pesees, repas, tourTaille, journalSport, seancesFaites } = useStore();
  const [avecPoids, setAvecPoids] = useState<'non' | 'oui'>('non');
  const chemin = cheminParcouru(pesees, profil.poidsCibleKg, jour);
  const cmPerdus = -(bilanTourTaille(tourTaille ?? [])?.ecartCm ?? 0);
  const liste = tropheesSuivi(chemin, pesees.length, cmPerdus);
  const texte = textePartage(
    { chemin, depuis: pesees[0]?.date ?? null, jour, cmPerdus, joursNotes: joursNotes(repas).size, seances: datesSeances(journalSport ?? [], seancesFaites, jour).length },
    avecPoids === 'oui',
  );
  return (
    <>
      <Carte>
        <Texte type="label">
          TROPHÉES {liste.filter((t) => t.gagne).length}/{liste.length}
        </Texte>
        {liste.map((t) => (
          <View key={t.titre} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 }}>
            <Texte style={{ fontSize: 20, opacity: t.gagne ? 1 : 0.35 }}>{t.icone}</Texte>
            <View style={{ flex: 1 }}>
              <Texte type={t.gagne ? 'gras' : 'normal'} couleur={t.gagne ? C.text : C.textSecondary}>
                {t.titre}
              </Texte>
            </View>
            <Texte type="petit" couleur={t.gagne ? C.accent : undefined}>
              {t.gagne ? 'gagné ✓' : t.avancement}
            </Texte>
          </View>
        ))}
      </Carte>
      <Carte>
        <Texte type="label">PARTAGER MES PROGRÈS</Texte>
        {texte ? (
          <>
            <Choix
              valeur={avecPoids}
              onChange={setAvecPoids}
              options={[
                { valeur: 'non', texte: 'Sans mon poids' },
                { valeur: 'oui', texte: 'Avec mon poids' },
              ]}
            />
            <View style={{ backgroundColor: C.background, borderRadius: 14, padding: 12 }}>
              <Texte type="petit" couleur={C.text}>
                {texte}
              </Texte>
            </View>
            <Bouton titre="Partager" onPress={() => Share.share({ message: texte }).catch(() => {})} />
          </>
        ) : (
          <Texte type="petit">Note quelques repas ou pesées : tu pourras envoyer tes progrès à tes amis.</Texte>
        )}
      </Carte>
      {PDF_POSSIBLE && <BilanPdf jour={jour} />}
    </>
  );
}

function Fleche({ texte, libelle, desactive, onPress }: { texte: string; libelle: string; desactive: boolean; onPress: () => void }) {
  return (
    <Pressable disabled={desactive} onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={libelle} style={{ paddingHorizontal: 14, opacity: desactive ? 0.25 : 1 }}>
      <Texte type="chiffre">{texte}</Texte>
    </Pressable>
  );
}

function Chiffre({ valeur, libelle }: { valeur: string; libelle: string }) {
  return (
    <View>
      <Texte type="chiffre">{valeur}</Texte>
      <Texte type="petit">{libelle}</Texte>
    </View>
  );
}

function BilanPdf({ jour }: { jour: string }) {
  const store = useStore();
  const [etat, setEtat] = useState<'pret' | 'encours' | 'erreur'>('pret');
  const creer = async () => {
    const html = bilanHtml(store, jour);
    if (!html) return;
    setEtat('encours');
    try {
      await partagerPdf(html, `bilan-minceur-${jour}.pdf`);
      setEtat('pret');
    } catch {
      setEtat('erreur');
    }
  };
  return (
    <Carte>
      <Texte type="label">BILAN EN PDF</Texte>
      <Texte type="petit">Tes 30 derniers jours sur une page : poids, repas, sport et mensurations. Pour ton médecin, ton coach, ou pour toi. Ton poids y est écrit.</Texte>
      <Bouton titre={etat === 'encours' ? 'Un instant…' : '📄 Créer mon bilan'} secondaire desactive={etat === 'encours'} onPress={creer} />
      {etat === 'erreur' && <Texte couleur={C.danger}>Impossible de créer le PDF. Réessaie.</Texte>}
    </Carte>
  );
}
