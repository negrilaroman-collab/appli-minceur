// « Gros repas prévu ? » : annoncer une soirée ou un restaurant, et voir comment la semaine s'adapte.
import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, View } from 'react-native';

import { Bouton, C, Choix, Segments, Texte } from '@/components/ui';
import {
  ajouterGrosRepas,
  annulerGrosRepas,
  grosRepasEnCours,
  JOURS_MAX,
  kcalCompensees,
  phraseGrosRepas,
  preparerGrosRepas,
  quandGrosRepas,
  TAILLES,
} from '@/lib/gros-repas';
import { enPause, objectifKcal, type GrosRepas } from '@/lib/nutrition';
import { useStore, type ProfilComplet } from '@/lib/store';
import { decalerJour } from '@/lib/suivi';
import { toucher } from '@/lib/toucher';

const jourCourt = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' }).replace('.', '');
const majuscule = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

/** Ligne à toucher. `rappel` (accueil) : seulement quand un gros repas est en cours. */
export function LigneGrosRepas({ rappel }: { rappel?: boolean }) {
  const { jour, profil } = useStore();
  const [ouvert, setOuvert] = useState(false);
  if (!profil) return null;
  const phrase = phraseGrosRepas(profil, jour);
  if (rappel && !phrase && !ouvert) return null;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOuvert(true)}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.backgroundElement, borderColor: phrase ? C.jaune : C.bordure, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, opacity: pressed ? 0.75 : 1 })}>
        <Texte>🎉</Texte>
        <Texte type={phrase ? 'petit' : 'gras'} couleur={C.text} style={{ flex: 1 }}>
          {phrase ?? 'Gros repas prévu ? Prépare ta semaine'}
        </Texte>
        <Texte type="gras" couleur={C.jaune}>
          ›
        </Texte>
      </Pressable>
      {ouvert && <Fenetre profil={profil} jour={jour} onFermer={() => setOuvert(false)} />}
    </>
  );
}

function Fenetre({ profil, jour, onFermer }: { profil: ProfilComplet; jour: string; onFermer: () => void }) {
  const { enregistrerProfil } = useStore();
  const [date, setDate] = useState(jour);
  const [moment, setMoment] = useState<GrosRepas['moment']>('diner');
  const [taille, setTaille] = useState<(typeof TAILLES)[number]['valeur']>('600');

  const liste = profil.grosRepas ?? [];
  const enCours = grosRepasEnCours(profil, jour);
  // Fenêtre restée ouverte après minuit : le jour choisi ne peut pas être passé.
  const dateVoulue = date < jour ? jour : date;
  const pause = enPause(profil, dateVoulue);
  const choix = preparerGrosRepas(profil, { date: dateVoulue, moment, extraKcal: Number(taille) }, jour);
  const apres = { ...profil, grosRepas: ajouterGrosRepas(liste, choix, jour) };
  const remplace = enCours.some((g) => g.date === dateVoulue);

  const enregistrer = () => {
    toucher('reussi');
    enregistrerProfil(apres);
    onFermer();
  };
  const annuler = (g: GrosRepas) =>
    Alert.alert(
      g.date < jour ? 'Arrêter d’alléger tes journées ?' : `Annuler le gros repas de ${quandGrosRepas(g, jour)} ?`,
      'Ton objectif habituel revient dès aujourd’hui.',
      [
        { text: 'Non', style: 'cancel' },
        { text: g.date < jour ? 'Arrêter' : 'Oui, annuler', onPress: () => enregistrerProfil({ ...profil, grosRepas: annulerGrosRepas(liste, g.date, jour) }) },
      ],
    );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onFermer}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <Pressable style={{ flex: 1, minHeight: 50 }} onPress={onFermer} accessibilityLabel="Fermer" />
        <View style={{ flexShrink: 1, backgroundColor: C.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderColor: C.bordure, borderWidth: 1 }}>
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 34, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Texte type="gras" style={{ fontSize: 20 }}>
                🎉 Gros repas prévu
              </Texte>
              <Pressable accessibilityRole="button" accessibilityLabel="Fermer la fenêtre" hitSlop={12} onPress={onFermer}>
                <Texte type="gras" couleur={C.textSecondary}>
                  ✕
                </Texte>
              </Pressable>
            </View>
            {enCours.map((g) => (
              <View key={g.date} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.backgroundElement, borderColor: C.jaune, borderWidth: 1, borderRadius: 14, paddingLeft: 14 }}>
                <Texte type="petit" couleur={C.text} style={{ flex: 1, paddingVertical: 10 }}>
                  {majuscule(quandGrosRepas(g, jour))} : +{g.extraKcal} kcal
                </Texte>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${g.date < jour ? 'Arrêter' : 'Annuler'} : ${quandGrosRepas(g, jour)}`}
                  onPress={() => annuler(g)}
                  style={{ minHeight: 46, paddingHorizontal: 14, justifyContent: 'center' }}>
                  <Texte type="gras" couleur={C.accent}>
                    {g.date < jour ? 'Arrêter' : 'Annuler'}
                  </Texte>
                </Pressable>
              </View>
            ))}
            <Choix
              libelle="Quel jour ?"
              valeur={dateVoulue}
              onChange={setDate}
              options={Array.from({ length: JOURS_MAX + 1 }, (_, i) => {
                const d = decalerJour(jour, i);
                return { valeur: d, texte: i === 0 ? 'Aujourd’hui' : i === 1 ? 'Demain' : majuscule(jourCourt(d)) };
              })}
            />
            <Segments valeur={moment} onChange={setMoment} options={[{ valeur: 'dejeuner', texte: 'Déjeuner' }, { valeur: 'diner', texte: 'Dîner' }]} />
            <View style={{ gap: 6 }}>
              <Segments valeur={taille} onChange={setTaille} options={TAILLES.map((t) => ({ valeur: t.valeur, texte: t.texte }))} />
              <Texte type="petit">
                +{taille} kcal ({TAILLES.find((t) => t.valeur === taille)?.detail})
              </Texte>
            </View>
            {pause ? (
              <Texte type="petit">Tu es en pause ce jour-là : ton objectif est déjà plus haut, il n’y a rien à prévoir.</Texte>
            ) : (
              <Apercu apres={apres} choix={choix} jour={jour} />
            )}
            <Bouton titre={remplace ? 'Remplacer' : 'C’est prévu'} desactive={pause} onPress={enregistrer} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** Les 8 prochains jours avec leur objectif, et une phrase qui dit ce qui change. */
function Apercu({ apres, choix, jour }: { apres: ProfilComplet; choix: GrosRepas; jour: string }) {
  const jours = Array.from({ length: JOURS_MAX + 2 }, (_, i) => {
    const date = decalerJour(jour, i);
    return { date, kcal: objectifKcal(apres, date) };
  });
  const max = Math.max(...jours.map((j) => j.kcal));
  const reste = choix.extraKcal - kcalCompensees(choix);
  return (
    <View style={{ gap: 8 }}>
      <Texte type="label">TON OBJECTIF, JOUR PAR JOUR</Texte>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
        {jours.map((j) => (
          <View key={j.date} accessible accessibilityLabel={`${jourCourt(j.date)} : ${j.kcal} kcal`} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
            <Texte type="petit" style={{ fontSize: 11, lineHeight: 14 }} couleur={C.text}>
              {j.kcal}
            </Texte>
            <View style={{ width: '100%', height: (j.kcal / max) * 56, borderRadius: 5, backgroundColor: j.date === choix.date ? C.jaune : choix.joursLegers.includes(j.date) ? C.cyan : C.backgroundSelected }} />
            <Texte type="petit" style={{ fontSize: 11, lineHeight: 14 }}>
              {jourCourt(j.date).split(' ')[0]}
            </Texte>
          </View>
        ))}
      </View>
      <Texte type="petit">
        {choix.joursLegers.length
          ? `${choix.parJourKcal} kcal de moins pendant ${choix.joursLegers.length} jour${choix.joursLegers.length > 1 ? 's' : ''}, à partir ${choix.joursLegers[0] === decalerJour(jour, 1) ? 'de demain' : `du ${jourCourt(choix.joursLegers[0])}`}. `
          : ''}
        {reste > 0
          ? `${choix.joursLegers.length ? `Les ${reste} kcal qui restent ne sont pas rattrapées` : 'Tes autres jours ne sont pas allégés davantage'} : ce serait trop bas, et un repas ne change pas ton parcours.`
          : 'Ta moyenne ne bouge pas.'}{' '}
        Garde tes repas habituels, même le jour J.
      </Texte>
    </View>
  );
}
