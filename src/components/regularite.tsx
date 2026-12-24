// « Ma régularité » : série de jours et jokers, calendrier du mois, trophées. S'ouvre depuis la flamme de l'accueil.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bouton, C, Carte, Texte } from '@/components/ui';
import type { Regularite } from '@/hooks/use-regularite';
import { jourCourt, medaille } from '@/lib/defi';
import { nbFaits, POUR_REUSSIR } from '@/lib/objectifs-jour';
import { decalerMois, grilleMois, prochainPalier, type Trophee } from '@/lib/regularite';

const CLE_TROPHEES = 'appli-minceur/trophees-vus';
const s = (n: number) => (n > 1 ? 's' : '');

/** Flamme en haut de l'accueil : la série, et la porte d'entrée vers « Ma régularité ». */
export function BoutonSerie({ jours, onPress }: { jours: number; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ma régularité : ${jours} jour${s(jours)} de suite`}
      onPress={onPress}
      hitSlop={10}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.backgroundElement, borderColor: jours ? C.orange : C.bordure, borderWidth: 1, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, marginBottom: 6, opacity: pressed ? 0.7 : 1 })}>
      <Texte type="gras" couleur={jours ? C.orange : C.textSecondary}>
        🔥 {jours} j ›
      </Texte>
    </Pressable>
  );
}

/** Annonce un trophée gagné depuis la dernière visite. */
export function BandeauTrophee({ trophees, onVoir }: { trophees: Trophee[]; onVoir: () => void }) {
  const [vus, setVus] = useState<string[] | null>(null);
  const gagnes = trophees.filter((t) => t.fait >= t.but);
  const cles = gagnes.map((t) => t.cle).join(',');
  const retenir = (liste: string[]) => {
    setVus(liste);
    AsyncStorage.setItem(CLE_TROPHEES, JSON.stringify(liste)).catch(() => {});
  };

  useEffect(() => {
    AsyncStorage.getItem(CLE_TROPHEES)
      .then((brut) => {
        // Première fois : les trophées déjà mérités ne sont pas annoncés un par un.
        if (brut === null) retenir(cles ? cles.split(',') : []);
        else setVus(JSON.parse(brut));
      })
      .catch(() => {});
    // Lecture au démarrage seulement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nouveaux = vus ? gagnes.filter((t) => !vus.includes(t.cle)) : [];
  if (!vus || !nouveaux.length) return null;
  const fermer = () => retenir([...vus, ...nouveaux.map((t) => t.cle)]);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.backgroundElement, borderColor: C.jaune, borderWidth: 1, borderRadius: 16, paddingLeft: 14, paddingRight: 6, paddingVertical: 6 }}>
      <Texte style={{ fontSize: 22, lineHeight: 28 }}>{nouveaux[0].icone}</Texte>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          fermer();
          onVoir();
        }}
        style={{ flex: 1, paddingVertical: 4 }}>
        <Texte type="petit" couleur={C.jaune}>
          {nouveaux.length > 1 ? `${nouveaux.length} nouveaux trophées` : 'Nouveau trophée'}
        </Texte>
        <Texte type="gras">{nouveaux.map((t) => t.titre).join(' · ')}</Texte>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Fermer l’annonce du trophée" onPress={fermer} hitSlop={6} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
        <Texte type="gras" couleur={C.textSecondary}>
          ✕
        </Texte>
      </Pressable>
    </View>
  );
}

export function EcranRegularite({ r, onFermer }: { r: Regularite; onFermer: () => void }) {
  const insets = useSafeAreaInsets();
  const { serie } = r;
  const palier = prochainPalier(serie.jours);

  const partager = async () => {
    const message = `🔥 ${serie.jours} jour${s(serie.jours)} de suite à noter mes repas dans Appli Minceur (record : ${serie.record}). Et toi, tu en es où ?`;
    try {
      await Share.share({ message, title: 'Ma série' });
    } catch {
      Alert.alert('Partage impossible', 'Le menu de partage n’a pas pu s’ouvrir.');
    }
  };

  const gagnes = r.trophees.filter((t) => t.fait >= t.but);
  const enCours = r.trophees.filter((t) => t.fait < t.but).sort((a, b) => b.fait / b.but - a.fait / a.but);

  return (
    <Modal visible animationType="slide" onRequestClose={onFermer}>
      <View style={{ flex: 1, backgroundColor: C.background, paddingTop: insets.top }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}>
          <Pressable accessibilityRole="button" onPress={onFermer} hitSlop={12} accessibilityLabel="Retour">
            <Texte type="chiffre">‹</Texte>
          </Pressable>
          <Texte type="chiffre">Ma régularité</Texte>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 14, paddingBottom: insets.bottom + 32 }}>
          <Carte accent={serie.jours ? C.orange : undefined}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Texte style={{ fontSize: 44, lineHeight: 54 }}>🔥</Texte>
              <View style={{ flex: 1 }}>
                <Texte type="chiffre">
                  {serie.jours} jour{s(serie.jours)} de suite
                </Texte>
                <Texte type="petit">
                  {serie.jours && serie.jours === serie.record ? 'C’est ton record !' : `Record : ${serie.record} jour${s(serie.record)}`} · prochain palier : {palier}
                </Texte>
              </View>
            </View>
            <View style={{ height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: C.backgroundSelected }}>
              <View style={{ height: '100%', borderRadius: 4, width: `${(serie.jours / palier) * 100}%`, backgroundColor: C.orange }} />
            </View>
            <Texte type="petit">
              {serie.prochainJoker
                ? `🧊 Joker utilisé. Le prochain sera prêt ${jourCourt(serie.prochainJoker)}.`
                : '🧊 Joker prêt : si tu oublies un jour, ta série continue. Un joker tous les 7 jours.'}
            </Texte>
            {serie.jours >= 2 && <Bouton titre="Partager ma série" secondaire onPress={partager} />}
          </Carte>

          <Calendrier r={r} />

          <Carte>
            <Texte type="label">
              TROPHÉES · {gagnes.length}/{r.trophees.length}
            </Texte>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[...gagnes, ...enCours].map((t) => (
                <CaseTrophee key={t.cle} t={t} />
              ))}
            </View>
          </Carte>
        </ScrollView>
      </View>
    </Modal>
  );
}

function CaseTrophee({ t }: { t: Trophee }) {
  const gagne = t.fait >= t.but;
  return (
    <View style={{ flexGrow: 1, flexBasis: '46%', gap: 4, borderRadius: 14, padding: 10, backgroundColor: C.background, borderWidth: 1, borderColor: gagne ? C.jaune : C.bordure }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Texte style={{ fontSize: 22, lineHeight: 28, opacity: gagne ? 1 : 0.4 }}>{t.icone}</Texte>
        <Texte type="petit" couleur={gagne ? C.jaune : undefined}>
          {gagne ? 'Gagné' : `${t.fait}/${t.but}`}
        </Texte>
      </View>
      <Texte type="petit" couleur={gagne ? C.text : undefined} style={{ fontWeight: '700' }}>
        {t.titre}
      </Texte>
      {!gagne && (
        <View style={{ height: 4, borderRadius: 2, backgroundColor: C.backgroundSelected }}>
          <View style={{ height: 4, borderRadius: 2, width: `${(t.fait / t.but) * 100}%`, backgroundColor: C.jaune }} />
        </View>
      )}
    </View>
  );
}

function Calendrier({ r }: { r: Regularite }) {
  const moisActuel = r.jour.slice(0, 7);
  const [mois, setMois] = useState(moisActuel);
  const [choisi, setChoisi] = useState(r.jour);
  const premierMois = r.premierJour?.slice(0, 7) ?? moisActuel;
  const nom = new Date(`${mois}-15T12:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const semaines = grilleMois(mois);
  const fleche = (n: number, actif: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={n < 0 ? 'Mois précédent' : 'Mois suivant'}
      disabled={!actif}
      hitSlop={8}
      onPress={() => {
        const cible = decalerMois(mois, n);
        setMois(cible);
        setChoisi(cible === moisActuel ? r.jour : `${cible}-01`);
      }}
      style={{ width: 40, height: 36, alignItems: 'center', justifyContent: 'center', opacity: actif ? 1 : 0.25 }}>
      <Texte type="chiffre">{n < 0 ? '‹' : '›'}</Texte>
    </Pressable>
  );

  const objectifs = r.objectifs(choisi);
  const score = r.score(choisi);
  const enCours = choisi === r.jour;

  return (
    <Carte>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {fleche(-1, mois > premierMois)}
        <Texte type="gras">{nom.charAt(0).toUpperCase() + nom.slice(1)}</Texte>
        {fleche(1, mois < moisActuel)}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((j, i) => (
          <Texte key={i} type="label" style={{ flex: 1, textAlign: 'center' }}>
            {j}
          </Texte>
        ))}
      </View>
      {semaines.map((semaine, i) => (
        <View key={i} style={{ flexDirection: 'row' }}>
          {semaine.map((d, k) => (d ? <CaseJour key={d} d={d} r={r} choisi={d === choisi} onPress={() => setChoisi(d)} /> : <View key={k} style={{ flex: 1 }} />))}
        </View>
      ))}
      <Texte type="petit" style={{ textAlign: 'center' }}>
        💎🥇🥈🥉 proche de ton objectif kcal · ⭐ journée réussie · 🧊 joker
      </Texte>
      {choisi <= r.jour && (
        <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: C.bordure, paddingTop: 10 }}>
          <Texte type="gras">
            {enCours ? 'Aujourd’hui' : jourCourt(choisi)}
            {score === null ? ' : pas noté' : ` : ${r.kcal(choisi)} kcal${enCours ? ' pour l’instant' : ` · ${medaille(score).emoji} ${score} %`}`}
          </Texte>
          <Texte type="petit">{objectifs.map((o) => `${o.fait ? '✓' : '○'} ${o.titre}`).join('   ')}</Texte>
        </View>
      )}
    </Carte>
  );
}

function CaseJour({ d, r, choisi, onPress }: { d: string; r: Regularite; choisi: boolean; onPress: () => void }) {
  const futur = d > r.jour;
  const score = futur ? null : r.score(d);
  const joker = r.serie.jokers.includes(d);
  const reussi = !futur && nbFaits(r.objectifs(d)) >= POUR_REUSSIR;
  const signe = d === r.jour ? (score === null ? '·' : '✏️') : score !== null ? medaille(score).emoji : joker ? '🧊' : ' ';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${jourCourt(d)}${score === null ? '' : `, ${score} %`}`}
      disabled={futur}
      onPress={onPress}
      style={{ flex: 1, alignItems: 'center', paddingVertical: 3, borderRadius: 10, borderWidth: 1, borderColor: choisi ? C.accent : 'transparent', backgroundColor: score !== null || joker ? C.backgroundSelected : 'transparent', margin: 1, opacity: futur ? 0.3 : 1 }}>
      <Texte type="petit" couleur={d === r.jour ? C.accent : C.text} style={{ fontSize: 11, lineHeight: 14 }}>
        {Number(d.slice(8))}
        {reussi ? '⭐' : ''}
      </Texte>
      <Texte style={{ fontSize: 15, lineHeight: 20 }}>{signe}</Texte>
    </Pressable>
  );
}
