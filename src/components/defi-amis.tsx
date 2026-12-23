// Carte « Défi entre amis » (écran Aujourd'hui) : mon score d'hier, mes médailles, envoyer mon code,
// coller celui d'un ami et voir qui a été le plus proche de son objectif.
// Rien ne passe par Internet : le code voyage dans un message WhatsApp/SMS normal.
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Alert, Pressable, Share, View } from 'react-native';

import { Bouton, C, Carte, Champ, Texte } from '@/components/ui';
import {
  codeAmi,
  comparer,
  compterMedailles,
  compteurVictoires,
  jourCourt,
  lireCode,
  medaille,
  messagePartage,
  moyenneSemaine,
  scoreJour,
  scoresJours,
  type AmiDefi,
} from '@/lib/defi';
import { objectifKcal } from '@/lib/nutrition';
import { useStore } from '@/lib/store';
import { decalerJour } from '@/lib/suivi';

const pct = (s: number | null) => (s === null ? '—' : `${s} %`);

export function CarteDefiAmis({ jour }: { jour: string }) {
  const { profil, repas, amisDefi, ajouterCodeAmi, retirerAmi } = useStore();
  const [texte, setTexte] = useState('');
  if (!profil) return null;

  const objectif = objectifKcal(profil);
  const hier = decalerJour(jour, -1);
  const semaine = scoresJours(repas, objectif, hier);
  const monHier = semaine[semaine.length - 1];
  const m = medaille(monHier);
  const kcalAujourdhui = repas.filter((r) => r.date === jour).reduce((s, r) => s + r.kcal, 0);
  const enCours = repas.some((r) => r.date === jour && r.moment !== 'boisson') ? scoreJour(kcalAujourdhui, objectif) : null;
  const medailles30 = compterMedailles(scoresJours(repas, objectif, hier, 30));
  const monScore = (date: string) => scoresJours(repas, objectif, date, 1)[0];
  const amis = Object.entries(amisDefi ?? {}).sort((a, b) => b[1].dernierJour.localeCompare(a[1].dernierJour));

  const envoyer = async () => {
    const message = messagePartage({ prenom: profil.prenom || 'Moi', date: hier, scores: semaine });
    try {
      await Share.share({ message, title: 'Mon score du défi' });
    } catch {
      Alert.alert('Partage impossible', "Le menu de partage n'a pas pu s'ouvrir.");
    }
  };

  const ajouter = (brut: string) => {
    const code = lireCode(brut);
    if (!code) {
      Alert.alert('Code introuvable', 'Copie tout le message de ton ami (il contient une ligne qui commence par DEFI1), puis réessaie.');
      return false;
    }
    if (profil.prenom && code.prenom === profil.prenom && code.scores.join() === semaine.join()) {
      Alert.alert('C’est ton propre code', 'Colle le message reçu de ton ami, pas celui que tu as envoyé.');
      return false;
    }
    ajouterCodeAmi(code);
    setTexte('');
    return true;
  };

  const coller = async () => {
    const t = await Clipboard.getStringAsync().catch(() => '');
    if (lireCode(t)) ajouter(t);
    else Alert.alert('Rien à coller', 'Dans WhatsApp, appuie longtemps sur le message de ton ami → Copier. Reviens ici et appuie sur « Coller ».');
  };

  return (
    <Carte accent={C.jaune}>
      <Texte type="label" couleur={C.jaune}>
        DÉFI ENTRE AMIS
      </Texte>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Texte style={{ fontSize: 44, lineHeight: 54 }}>{monHier === null ? '📝' : m.emoji}</Texte>
        <View style={{ flex: 1 }}>
          <Texte type="petit">Hier ({jourCourt(hier)})</Texte>
          <Texte type="chiffre">
            {monHier === null ? 'Pas noté' : `${monHier} %`}
            {monHier !== null && <Texte type="petit">{`  ${m.nom}`}</Texte>}
          </Texte>
          <Texte type="petit">
            {semaine.every((s) => s === null)
              ? 'Note tes repas toute la journée : demain, tu auras ton premier score.'
              : `Sur 7 jours : ${moyenneSemaine(semaine)} %`}
            {enCours !== null ? ` · aujourd’hui pour l’instant : ${enCours} %` : ''}
          </Texte>
        </View>
      </View>

      <Texte type="petit">
        Ton score dit à quel point tu as collé à ton objectif de {objectif} kcal : 100 % = pile dessus. Manger trop peu fait perdre des points, comme
        manger trop. Paliers : 💎 97 % · 🥇 90 % · 🥈 75 % · 🥉 60 %.
      </Texte>

      <View style={{ flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 4 }}>
        {(
          [
            ['💎', medailles30.diamant],
            ['🥇', medailles30.or],
            ['🥈', medailles30.argent],
            ['🥉', medailles30.bronze],
          ] as const
        ).map(([e, n]) => (
          <View key={e} style={{ alignItems: 'center' }}>
            <Texte style={{ fontSize: 22, lineHeight: 30 }}>{e}</Texte>
            <Texte type="gras">{n}</Texte>
          </View>
        ))}
      </View>
      <Texte type="petit" style={{ textAlign: 'center', marginTop: -6 }}>
        Tes médailles des 30 derniers jours
      </Texte>

      <Bouton titre="Envoyer mon score" couleur={C.jaune} onPress={envoyer} />

      {amis.map(([prenom, ami]) => (
        <DuelAmi key={prenom} prenom={prenom} ami={ami} mesScores={(fin) => scoresJours(repas, objectif, fin)} monScore={monScore} hier={hier} jour={jour} retirer={() => retirerAmi(prenom)} />
      ))}

      <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: C.bordure, paddingTop: 10 }}>
        <Texte type="gras">{amis.length ? 'Nouveau code reçu ?' : 'Défie un ami'}</Texte>
        <Texte type="petit">
          Envoyez-vous vos scores par WhatsApp ou SMS. Copie le message reçu, puis appuie sur « Coller ». Seuls des pourcentages sont partagés : ni tes kcal, ni ton poids.
        </Texte>
        <Bouton titre="Coller le score d'un ami" secondaire onPress={coller} />
        <Champ value={texte} onChangeText={setTexte} placeholder="…ou colle le message ici" multiline style={{ minHeight: 44 }} />
        {texte.trim().length > 0 && <Bouton titre="Comparer" onPress={() => ajouter(texte)} />}
      </View>
    </Carte>
  );
}

function DuelAmi({
  prenom,
  ami,
  mesScores,
  monScore,
  hier,
  jour,
  retirer,
}: {
  prenom: string;
  ami: AmiDefi;
  mesScores: (fin: string) => (number | null)[];
  monScore: (date: string) => number | null;
  hier: string;
  jour: string;
  retirer: () => void;
}) {
  const code = codeAmi(prenom, ami);
  const duel = comparer(mesScores(code.date), code);
  const compteur = compteurVictoires(ami, monScore, jour);
  const couleur = duel.duoDeChoc ? C.jaune : duel.issueJour === 'moi' ? C.accent : duel.issueJour === 'ami' ? C.orange : C.cyan;
  const ancien = code.date < hier;

  const confirmerRetrait = () =>
    Alert.alert(`Retirer ${prenom} ?`, 'Ses scores seront effacés de ton téléphone.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Retirer', style: 'destructive', onPress: retirer },
    ]);

  return (
    <View style={{ gap: 6, borderTopWidth: 1, borderTopColor: C.bordure, paddingTop: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Texte type="label">TOI CONTRE {prenom.toUpperCase()} · {jourCourt(code.date).toUpperCase()}</Texte>
        <Pressable onPress={confirmerRetrait} hitSlop={10}>
          <Texte type="petit">Retirer</Texte>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[
          ['Toi', duel.monScore, duel.issueJour === 'moi'],
          [prenom, duel.sonScore, duel.issueJour === 'ami'],
        ].map(([nom, s, gagnant]) => (
          <View
            key={String(nom)}
            style={{ flex: 1, alignItems: 'center', backgroundColor: C.background, borderRadius: 14, paddingVertical: 8, borderWidth: 1, borderColor: gagnant || duel.duoDeChoc ? couleur : C.bordure }}>
            <Texte type="petit" style={{ fontWeight: '700' }}>
              {String(nom)}
            </Texte>
            <Texte type="chiffre">
              {s === null ? '—' : `${medaille(s as number).emoji} ${s} %`}
            </Texte>
          </View>
        ))}
      </View>
      <Texte type="gras" couleur={couleur}>
        {duel.titre}
      </Texte>
      <Texte type="petit">{duel.message}</Texte>
      <Texte type="petit">
        Sur 7 jours : toi {pct(duel.maMoyenne)}, {prenom} {pct(duel.saMoyenne)}
        {duel.issueSemaine === 'egalite' ? ' (égalité)' : duel.issueSemaine === 'moi' ? ' → avantage toi' : ` → avantage ${prenom}`}.
      </Texte>
      <Texte type="petit" couleur={C.text}>
        🏁 Compteur : toi {compteur.moi} · {prenom} {compteur.ami} · égalités {compteur.egalites}
        {compteur.duosDeChoc ? ` · 🏅 duos de choc ${compteur.duosDeChoc}` : ''}
      </Texte>
      {ancien && <Texte type="petit">Ce code date du {jourCourt(code.date)} : demande à {prenom} de t’envoyer son score à jour.</Texte>}
    </View>
  );
}
