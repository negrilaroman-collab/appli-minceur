// Carte « Défi entre amis » (écran Aujourd'hui) : mon score d'hier, mes médailles, envoyer mon code,
// coller celui d'un ami et voir qui a été le plus proche de son objectif.
// Rien ne passe par Internet : le code voyage dans un message WhatsApp/SMS normal.
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Share, View } from 'react-native';

import { Bouton, C, Carte, Champ, Texte } from '@/components/ui';
import {
  codeAmi,
  comparer,
  compterMedailles,
  compteurVictoires,
  jourCourt,
  medaille,
  messagePartage,
  moyenneSemaine,
  scoreJour,
  NB_JOURS,
  type AmiDefi,
} from '@/lib/defi';
import { classement, codesUtiles, defiSemaine, lireCodes, messageGroupe, phraseDefi, place, type Classe } from '@/lib/defi-groupe';
import { objectifKcal } from '@/lib/nutrition';
import type { Regularite } from '@/hooks/use-regularite';
import { useStore } from '@/lib/store';
import { decalerJour } from '@/lib/suivi';

const pct = (s: number | null) => (s === null ? '—' : `${s} %`);

export function CarteDefiAmis({ regularite }: { regularite: Regularite }) {
  const { profil, repas, amisDefi, ajouterCodeAmi, retirerAmi } = useStore();
  const [texte, setTexte] = useState('');
  const [aide, setAide] = useState(false);
  // Amis dont le score vient d'être ajouté : le classement est plus haut, on confirme sous la zone de texte.
  const [recus, setRecus] = useState<string[]>([]);
  // Duel ouvert sous le classement. `undefined` = pas encore choisi : avec un seul ami, on montre le sien.
  const [ouvert, setOuvert] = useState<string | null | undefined>(undefined);
  if (!profil) return null;

  const { jour, score: monScore } = regularite;
  const objectif = objectifKcal(profil);
  const hier = decalerJour(jour, -1);
  const mesScores = (fin: string, nb = NB_JOURS) => Array.from({ length: nb }, (_, i) => monScore(decalerJour(fin, i - nb + 1)));
  const semaine = mesScores(hier);
  const monHier = semaine[semaine.length - 1];
  const m = medaille(monHier);
  const kcalAujourdhui = repas.filter((r) => r.date === jour).reduce((s, r) => s + r.kcal, 0);
  const enCours = monScore(jour) !== null ? scoreJour(kcalAujourdhui, objectif) : null;
  const medailles30 = compterMedailles(mesScores(hier, 30));
  const amis = amisDefi ?? {};
  const noms = Object.keys(amis);
  const lignes = classement(semaine, amis, hier);
  const maLigne = lignes.find((l) => l.moi);
  const nbClasses = lignes.filter((l) => l.rang !== null).length;
  const duelOuvert = ouvert === undefined ? (noms.length === 1 ? noms[0] : null) : ouvert;
  const defi = defiSemaine(jour, regularite.jourDefi);
  const defiPasse = defiSemaine(decalerJour(jour, -7), regularite.jourDefi, jour);
  const moi = { prenom: profil.prenom?.trim() || 'Moi', date: hier, scores: semaine };

  const partager = async (message: string, title: string) => {
    try {
      await Share.share({ message, title });
    } catch {
      Alert.alert('Partage impossible', "Le menu de partage n'a pas pu s'ouvrir.");
    }
  };
  // Sans prénom, l'ami recevrait le score de « Moi » (et deux « Moi » se mélangeraient).
  const envoyer = (message: string, title: string) => {
    if (profil.prenom?.trim()) return partager(message, title);
    Alert.alert('Ajoute ton prénom', 'Sans prénom, tes amis verront « Moi » dans le classement.', [
      { text: 'Envoyer quand même', onPress: () => partager(message, title) },
      { text: 'Aller au Profil', onPress: () => router.navigate('/profil') },
    ]);
  };

  const ajouter = (brut: string) => {
    const codes = lireCodes(brut);
    if (!codes.length) {
      Alert.alert('Code introuvable', 'Copie tout le message de ton ami (il contient une ligne qui commence par DEFI1), puis réessaie.');
      return;
    }
    // Un message de groupe contient aussi mon code : on le laisse de côté. Un code seul à mon prénom
    // peut venir d'un ami qui s'appelle comme moi, sauf si ce sont exactement mes scores.
    const utiles = codes.length > 1 ? codesUtiles(codes, profil.prenom ?? '', amis) : codes.filter((c) => !(c.prenom === profil.prenom?.trim() && c.scores.join() === semaine.join()));
    if (!utiles.length) {
      if (codes.length > 1) Alert.alert('Déjà à jour', 'Tu as déjà tous les scores de ce message.');
      else Alert.alert('C’est ton propre code', 'Colle le message reçu de ton ami, pas celui que tu as envoyé.');
      return;
    }
    utiles.forEach(ajouterCodeAmi);
    setTexte('');
    setRecus(utiles.map((c) => c.prenom));
    setOuvert(utiles.length === 1 ? utiles[0].prenom : null);
  };

  const coller = async () => {
    const t = await Clipboard.getStringAsync().catch(() => '');
    if (lireCodes(t).length) ajouter(t);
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

      <View style={{ gap: 6, backgroundColor: C.background, borderRadius: 14, padding: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Texte type="label">DÉFI DE LA SEMAINE</Texte>
          <Texte type="label" couleur={defi.reussi ? C.accent : undefined}>
            {defi.reussi ? 'RÉUSSI ✓' : defi.joursRestants > 1 ? `ENCORE ${defi.joursRestants} JOURS` : 'DERNIER JOUR'}
          </Texte>
        </View>
        <Texte type="gras">
          {defi.defi.icone} {defi.defi.titre}
        </Texte>
        <View accessibilityLabel={`${defi.fait} sur ${defi.defi.but}`} style={{ flexDirection: 'row', gap: 4 }}>
          {Array.from({ length: defi.defi.but }, (_, i) => (
            <View key={i} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: i < defi.fait ? C.accent : C.backgroundSelected }} />
          ))}
        </View>
        <Texte type="petit">
          {defi.fait}/{defi.defi.but} · le même pour tous tes amis
          {defiPasse.reussi ? ' · semaine dernière : réussi ✅' : ''}
        </Texte>
      </View>

      {noms.length > 0 && (
        <View style={{ gap: 6 }}>
          <Texte type="label">CLASSEMENT · 7 DERNIERS JOURS</Texte>
          {lignes.map((l) => (
            <View key={l.moi ? ' moi' : l.prenom} style={{ gap: 6 }}>
              <LigneClassement l={l} hier={hier} ouvert={!l.moi && duelOuvert === l.prenom} onPress={l.moi ? undefined : () => setOuvert(duelOuvert === l.prenom ? null : l.prenom)} />
              {!l.moi && duelOuvert === l.prenom && (
                <DuelAmi
                  prenom={l.prenom}
                  ami={amis[l.prenom]}
                  mesScores={mesScores}
                  monScore={monScore}
                  hier={hier}
                  jour={jour}
                  retirer={() => retirerAmi(l.prenom)}
                  relancer={() => partager(`Salut ${l.prenom} ! Il me manque ton score du défi depuis ${jourCourt(amis[l.prenom].dernierJour)}. Dans l’appli : Aujourd’hui → Défi entre amis → Envoyer mon score 🏆`, 'Relancer')}
                />
              )}
            </View>
          ))}
        </View>
      )}

      <Bouton titre="Envoyer mon score" couleur={C.jaune} onPress={() => envoyer(messagePartage(moi, phraseDefi(defi)), 'Mon score du défi')} />
      {noms.length > 1 && (
        <>
          <Bouton titre="Envoyer le classement" secondaire onPress={() => envoyer(messageGroupe(moi, amis, phraseDefi(defi)), 'Classement du défi')} />
          <Texte type="petit" style={{ textAlign: 'center' }}>
            Un seul message pour tous : celui qui le colle reçoit les scores de tout le groupe.
          </Texte>
        </>
      )}

      <Pressable accessibilityRole="button" accessibilityState={{ expanded: aide }} onPress={() => setAide(!aide)} hitSlop={8}>
        <Texte type="petit" couleur={C.jaune}>
          {aide ? 'Fermer ▴' : 'Mes médailles et les règles ▾'}
        </Texte>
      </Pressable>
      {aide && (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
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
          <Texte type="petit" style={{ textAlign: 'center' }}>
            Tes médailles des 30 derniers jours
          </Texte>
          <Texte type="petit">
            Ton score dit à quel point tu as collé à ton objectif de {objectif} kcal : 100 % = pile dessus. Manger trop peu fait perdre des points, comme
            manger trop. Paliers : 💎 97 % · 🥇 90 % · 🥈 75 % · 🥉 60 %. Un jour pas noté compte 0.
          </Texte>
        </>
      )}

      <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: C.bordure, paddingTop: 10 }}>
        <Texte type="gras">{noms.length ? 'Nouveau code reçu ?' : 'Défie un ami'}</Texte>
        <Texte type="petit">
          Envoyez-vous vos scores par WhatsApp ou SMS. Copie le message reçu, puis appuie sur « Coller ». Tes kcal et ton poids ne sont jamais envoyés : seulement ton score en % et ton avancée du défi.
        </Texte>
        <Bouton titre="Coller le score d'un ami" secondaire onPress={coller} />
        <Champ value={texte} onChangeText={setTexte} placeholder="…ou colle le message ici" multiline style={{ minHeight: 44 }} />
        {texte.trim().length > 0 && <Bouton titre="Comparer" onPress={() => ajouter(texte)} />}
        {recus.length > 0 && texte.trim().length === 0 && (
          <Texte type="gras" couleur={C.accent}>
            ✓ Score reçu : {recus.join(', ')}.{maLigne?.rang && nbClasses > 1 ? ` Tu es ${place(maLigne.rang)} sur ${nbClasses}, le classement est juste au-dessus.` : ''}
          </Texte>
        )}
      </View>
    </Carte>
  );
}

function LigneClassement({ l, hier, ouvert, onPress }: { l: Classe; hier: string; ouvert: boolean; onPress?: () => void }) {
  const enRetard = l.dernierJour !== null && l.dernierJour < hier;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={onPress ? { expanded: ouvert } : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: C.background, borderWidth: 1, borderColor: l.moi ? C.accent : C.bordure, opacity: pressed ? 0.75 : 1 })}>
      <Texte type="gras" couleur={l.rang === 1 ? C.jaune : C.textSecondary} style={{ width: 34 }}>
        {l.rang === null ? '…' : place(l.rang)}
      </Texte>
      <View style={{ flex: 1 }}>
        <Texte type="gras" couleur={l.moi ? C.accent : undefined}>
          {l.prenom}
        </Texte>
        {enRetard && (
          <Texte type="petit" style={{ fontSize: 11, lineHeight: 14 }}>
            score reçu jusqu’au {jourCourt(l.dernierJour!)}
          </Texte>
        )}
      </View>
      <Texte type="gras">{l.moyenne === null ? 'en attente' : `${medaille(l.moyenne).emoji} ${l.moyenne} %`}</Texte>
      {onPress && <Texte couleur={C.textSecondary}>{ouvert ? '▴' : '▾'}</Texte>}
    </Pressable>
  );
}

/** Les 7 jours côte à côte : ma barre et celle de l'ami. */
function BarresDuel({ mes, siens, fin, prenom }: { mes: (number | null)[]; siens: (number | null)[]; fin: string; prenom: string }) {
  const barre = (s: number | null, couleur: string) => <View style={{ flex: 1, height: `${Math.max(4, s ?? 0)}%`, borderRadius: 3, backgroundColor: s === null ? C.backgroundSelected : couleur }} />;
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', gap: 8, height: 56 }}>
        {mes.map((s, i) => (
          <View key={i} style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
            {barre(s, C.accent)}
            {barre(siens[i], C.cyan)}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {mes.map((_, i) => (
          <Texte key={i} type="petit" style={{ flex: 1, textAlign: 'center', fontSize: 11, lineHeight: 14 }}>
            {jourCourt(decalerJour(fin, i - mes.length + 1)).slice(0, 3)}
          </Texte>
        ))}
      </View>
      <Texte type="petit" style={{ textAlign: 'center' }}>
        <Texte type="petit" couleur={C.accent}>
          ■
        </Texte>{' '}
        toi{'   '}
        <Texte type="petit" couleur={C.cyan}>
          ■
        </Texte>{' '}
        {prenom}
      </Texte>
    </View>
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
  relancer,
}: {
  prenom: string;
  ami: AmiDefi;
  mesScores: (fin: string) => (number | null)[];
  monScore: (date: string) => number | null;
  hier: string;
  jour: string;
  retirer: () => void;
  relancer: () => void;
}) {
  const code = codeAmi(prenom, ami);
  const mes = mesScores(code.date);
  const duel = comparer(mes, code);
  const compteur = compteurVictoires(ami, monScore, jour);
  const couleur = duel.duoDeChoc ? C.jaune : duel.issueJour === 'moi' ? C.accent : duel.issueJour === 'ami' ? C.orange : C.cyan;
  const ancien = code.date < hier;

  const confirmerRetrait = () =>
    Alert.alert(`Retirer ${prenom} ?`, 'Ses scores seront effacés de ton téléphone.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Retirer', style: 'destructive', onPress: retirer },
    ]);

  return (
    <View style={{ gap: 6, paddingVertical: 6, paddingHorizontal: 4 }}>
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
      <BarresDuel mes={mes} siens={code.scores} fin={code.date} prenom={prenom} />
      <Texte type="petit">
        Sur 7 jours : toi {pct(duel.maMoyenne)}, {prenom} {pct(duel.saMoyenne)}
        {duel.issueSemaine === 'egalite' ? ' (égalité)' : duel.issueSemaine === 'moi' ? ' → avantage toi' : ` → avantage ${prenom}`}.
      </Texte>
      <Texte type="petit" couleur={C.text}>
        🏁 Compteur : toi {compteur.moi} · {prenom} {compteur.ami} · égalités {compteur.egalites}
        {compteur.duosDeChoc ? ` · 🏅 duos de choc ${compteur.duosDeChoc}` : ''}
      </Texte>
      {ancien && <Bouton titre={`Demander son score à ${prenom}`} secondaire onPress={relancer} />}
    </View>
  );
}
