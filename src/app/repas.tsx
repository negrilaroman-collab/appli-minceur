import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { EstimationRepas } from '@/components/estimation-repas';
import { ModeRestaurant } from '@/components/mode-restaurant';
import { ModifierRepas } from '@/components/modifier-repas';
import { ScannerProduit } from '@/components/scanner-produit';
import { Bouton, C, Carte, Champ, Choix, Ecran, Segments, Texte } from '@/components/ui';
import { objectifMacros } from '@/lib/nutrition';
import { aujourdhui, useStore, type Repas } from '@/lib/store';
import { decalerJour, kcalParJour } from '@/lib/suivi';

const MOMENTS: { valeur: Repas['moment']; texte: string }[] = [
  { valeur: 'petit-dej', texte: 'Petit-déj' },
  { valeur: 'dejeuner', texte: 'Déjeuner' },
  { valeur: 'diner', texte: 'Dîner' },
  { valeur: 'collation', texte: 'Collation' },
  { valeur: 'boisson', texte: 'Boisson' },
];

function momentParDefaut(): Repas['moment'] {
  const h = new Date().getHours();
  if (h < 11) return 'petit-dej';
  if (h < 15) return 'dejeuner';
  if (h < 18) return 'collation';
  return 'diner';
}

type Mode = 'photo' | 'scan' | 'texte' | 'manuel';
const n = (s: string) => Math.max(0, Number(s.replace(',', '.')) || 0);

export default function RepasScreen() {
  const { profil, repas, ajouterRepas, supprimerRepas, modifierRepas } = useStore();
  const [enEdition, setEnEdition] = useState<Repas | null>(null);
  const [resto, setResto] = useState(false);
  const [moment, setMoment] = useState<Repas['moment']>(momentParDefaut());
  const [mode, setMode] = useState<Mode>('photo');
  const [nom, setNom] = useState('');
  const [kcal, setKcal] = useState('');
  const [p, setP] = useState('');
  const [l, setL] = useState('');
  const [g, setG] = useState('');

  const auj = aujourdhui();
  const [choisi, setChoisi] = useState<string | null>(null);
  // Raccourcis de l'accueil (« Repas », « Scanner ») : ouvrent directement le bon mode.
  const { mode: modeDemande, t } = useLocalSearchParams<{ mode?: Mode; t?: string }>();
  const [demandeVue, setDemandeVue] = useState<string | undefined>(undefined);
  if (t !== demandeVue) {
    setDemandeVue(t);
    if (modeDemande && ['photo', 'scan', 'texte', 'manuel'].includes(modeDemande)) {
      setMode(modeDemande);
      setChoisi(null);
    }
  }
  const jour = choisi ?? auj;
  const estAujourdhui = jour === auj;
  const objectifKcal = profil ? objectifMacros(profil).kcal : 2000;
  const semaine = kcalParJour(repas, auj, 7);
  const libelleJour = estAujourdhui
    ? "aujourd'hui"
    : jour === decalerJour(auj, -1)
      ? 'hier'
      : new Date(`${jour}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const duJour = repas.filter((r) => r.date === jour);
  const totalJour = duJour.reduce((s, r) => s + r.kcal, 0);

  // Derniers repas différents (par nom), du plus récent au plus ancien.
  const recents: Repas[] = [];
  for (const r of [...repas].reverse()) {
    if (recents.length >= 10) break;
    if (!recents.some((x) => x.nom.toLowerCase() === r.nom.toLowerCase())) recents.push(r);
  }
  const libelleMoment = moment === 'collation' ? 'en collation' : moment === 'boisson' ? 'en boisson' : `au ${MOMENTS.find((m) => m.valeur === moment)?.texte.toLowerCase()}`;
  const refaire = (r: Repas) =>
    Alert.alert('Refaire ce repas ?', `${r.nom} (${r.kcal} kcal) ${libelleMoment}, ${libelleJour}.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Ajouter',
        onPress: () => {
          const { id: _id, date: _d, moment: _m, ...reste } = r;
          ajouterRepas({ ...reste, date: jour, moment });
        },
      },
    ]);

  const ajouterManuel = () => {
    if (!nom.trim() || n(kcal) === 0) {
      Alert.alert('Repas incomplet', 'Indique au moins un nom et les kcal.');
      return;
    }
    ajouterRepas({ date: jour, moment, nom: nom.trim(), kcal: Math.round(n(kcal)), proteinesG: Math.round(n(p)), lipidesG: Math.round(n(l)), glucidesG: Math.round(n(g)) });
    setNom('');
    setKcal('');
    setP('');
    setL('');
    setG('');
  };

  return (
    <Ecran titre="Repas" sousTitre={`${Math.round(totalJour)} / ${objectifKcal} kcal ${libelleJour}`}>
      {/* Les 7 derniers jours, en petit : on touche un jour pour voir ou compléter ses repas. */}
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
          <Pressable accessibilityLabel="Jour précédent" hitSlop={10} onPress={() => setChoisi(decalerJour(jour, -1))} style={{ height: 30, justifyContent: 'center', marginBottom: 17 }}>
            <Texte type="gras" couleur={C.accent}>
              ‹
            </Texte>
          </Pressable>
          {semaine.map((d) => {
            const ratio = Math.min(d.kcal / (objectifKcal * 1.3), 1);
            const selection = d.date === jour;
            return (
              <Pressable
                key={d.date}
                accessibilityLabel={`Voir les repas du ${d.date}`}
                onPress={() => setChoisi(d.date === auj ? null : d.date)}
                style={{ flex: 1, alignItems: 'center', gap: 3 }}>
                <View style={{ width: '100%', height: 30, justifyContent: 'flex-end', backgroundColor: C.backgroundSelected, borderRadius: 5, overflow: 'hidden', borderWidth: selection ? 2 : 0, borderColor: C.text }}>
                  <View style={{ height: `${ratio * 100}%`, backgroundColor: d.kcal > objectifKcal ? C.danger : C.accent }} />
                </View>
                <Texte type="petit" style={{ fontSize: 11, lineHeight: 14 }} couleur={selection ? C.text : C.textSecondary}>
                  {new Date(`${d.date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}
                </Texte>
              </Pressable>
            );
          })}
        </View>
        {!estAujourdhui && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Texte type="petit" couleur={C.text} style={{ flex: 1 }}>
              Tu ajoutes un repas oublié ({libelleJour}).
            </Texte>
            <Pressable onPress={() => setChoisi(null)} hitSlop={8}>
              <Texte type="gras" couleur={C.accent}>
                Revenir à aujourd’hui
              </Texte>
            </Pressable>
          </View>
        )}
      </View>
      <Choix valeur={moment} onChange={setMoment} options={MOMENTS} />
      <Segments
        valeur={mode}
        onChange={setMode}
        options={[
          { valeur: 'photo', texte: 'Photo' },
          { valeur: 'scan', texte: 'Scanner' },
          { valeur: 'texte', texte: 'Décrire' },
          { valeur: 'manuel', texte: 'Manuel' },
        ]}
      />

      {recents.length > 0 && (
        <View style={{ gap: 6 }}>
          <Texte type="label">REFAIRE UN REPAS RÉCENT</Texte>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {recents.map((r) => (
              <Pressable
                key={r.id}
                onPress={() => refaire(r)}
                style={{ backgroundColor: C.backgroundElement, borderColor: C.bordure, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, maxWidth: 200 }}>
                <Texte type="gras" style={{ fontSize: 14 }} >
                  {r.nom.length > 28 ? `${r.nom.slice(0, 27)}…` : r.nom}
                </Texte>
                <Texte type="petit" couleur={C.accent}>
                  + {r.kcal} kcal
                </Texte>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}


      {mode === 'scan' ? (
        <ScannerProduit onValider={(r) => ajouterRepas({ date: jour, moment, ...r })} />
      ) : mode !== 'manuel' ? (
        <EstimationRepas key={mode} mode={mode} onValider={(r) => ajouterRepas({ date: jour, moment, ...r })} />
      ) : (
        <Carte>
          <Champ libelle="ALIMENT OU PLAT" value={nom} onChangeText={setNom} placeholder="Poulet riz brocolis" />
          <Champ libelle="KCAL" keyboardType="number-pad" value={kcal} onChangeText={setKcal} placeholder="550" />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Champ libelle="PROT. (G)" keyboardType="number-pad" value={p} onChangeText={setP} />
            </View>
            <View style={{ flex: 1 }}>
              <Champ libelle="GLUC. (G)" keyboardType="number-pad" value={g} onChangeText={setG} />
            </View>
            <View style={{ flex: 1 }}>
              <Champ libelle="LIP. (G)" keyboardType="number-pad" value={l} onChangeText={setL} />
            </View>
          </View>
          <Bouton titre="Ajouter" onPress={ajouterManuel} />
        </Carte>
      )}

      {estAujourdhui && (
        <Pressable
          onPress={() => setResto(true)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.backgroundElement, borderColor: C.orange, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 }}>
          <Texte>🍽️</Texte>
          <Texte type="gras" style={{ flex: 1 }}>
            Au restaurant ? Le coach t’aide à choisir
          </Texte>
          <Texte type="gras" couleur={C.orange}>›</Texte>
        </Pressable>
      )}
      <ModeRestaurant visible={resto} onFermer={() => setResto(false)} />

      {MOMENTS.map((m) => {
        const liste = duJour.filter((r) => r.moment === m.valeur);
        if (liste.length === 0) return null;
        return (
          <Carte key={m.valeur}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Texte type="label">{m.texte.toUpperCase()}</Texte>
              <Texte type="label" couleur={C.accent}>
                {liste.reduce((s, r) => s + r.kcal, 0)} KCAL
              </Texte>
            </View>
            {liste.map((r) => (
              <Pressable
                key={r.id}
                onPress={() => setEnEdition(r)}
                onLongPress={() =>
                  Alert.alert('Supprimer ?', r.nom, [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Supprimer', style: 'destructive', onPress: () => supprimerRepas(r.id) },
                  ])
                }>
                <Texte>{r.nom}</Texte>
                <Texte type="petit">
                  {r.kcal} kcal · P {r.proteinesG} g · G {r.glucidesG} g · L {r.lipidesG} g
                </Texte>
              </Pressable>
            ))}
          </Carte>
        );
      })}
      {duJour.length === 0 && !estAujourdhui && <Texte type="petit">Aucun repas noté ce jour-là.</Texte>}
      {duJour.length > 0 && <Texte type="petit">Touche un repas pour le corriger, appui long pour le supprimer.</Texte>}
      <ModifierRepas
        repas={enEdition}
        moments={MOMENTS}
        onFermer={() => setEnEdition(null)}
        onEnregistrer={(id, changements) => {
          modifierRepas(id, changements);
          setEnEdition(null);
        }}
        onSupprimer={(id) => {
          supprimerRepas(id);
          setEnEdition(null);
        }}
      />
    </Ecran>
  );
}
