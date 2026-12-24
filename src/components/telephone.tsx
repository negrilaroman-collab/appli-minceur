// Carte « Sur ton téléphone » (Profil, Android) : widgets, verrou, envoi vers Health Connect.
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Switch, View } from 'react-native';

import { activerEnvoi, arreterEnvoi, envoiActif } from '@/components/synchro-sante';
import { Bouton, C, Carte, Texte } from '@/components/ui';
import { useStore } from '@/lib/store';
import { definirVerrou, verifierIdentite, verrouActif } from '@/lib/verrou';
import { ajouterWidget, WIDGET_POSSIBLE } from '@/widget/synchro';

export function CarteTelephone() {
  if (Platform.OS !== 'android') return null;
  return (
    <Carte>
      <Texte type="label">SUR TON TÉLÉPHONE</Texte>
      {WIDGET_POSSIBLE && <Widgets />}
      <Verrouillage />
      <Envoi />
    </Carte>
  );
}

function Bloc({ children }: { children: ReactNode }) {
  return <View style={{ borderTopWidth: 1, borderTopColor: C.bordure, paddingTop: 10, gap: 8 }}>{children}</View>;
}

function Interrupteur({ icone, titre, actif, onChange }: { icone: string; titre: string; actif: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Texte>{icone}</Texte>
      <View style={{ flex: 1 }}>
        <Texte type="gras">{titre}</Texte>
      </View>
      <Switch accessibilityLabel={titre} value={actif} onValueChange={onChange} trackColor={{ true: C.accent, false: C.backgroundSelected }} thumbColor={C.text} />
    </View>
  );
}

function Widgets() {
  const [impossible, setImpossible] = useState(false);
  const ajouter = async (nom: 'Kcal' | 'Journee') => setImpossible(!(await ajouterWidget(nom)));
  return (
    <Bloc>
      <Texte type="gras">🧩 Widget sur l’écran d’accueil</Texte>
      <Texte type="petit">Tes kcal restantes sans ouvrir l’appli.</Texte>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Bouton titre="Petit" secondaire onPress={() => ajouter('Kcal')} />
        </View>
        <View style={{ flex: 1 }}>
          <Bouton titre="Ma journée" secondaire onPress={() => ajouter('Journee')} />
        </View>
      </View>
      {impossible && (
        <Texte type="petit" couleur={C.orange}>
          Ton téléphone ne sait pas l’ajouter d’ici. Appuie longtemps sur l’écran d’accueil, puis Widgets › Appli Minceur.
        </Texte>
      )}
    </Bloc>
  );
}

function Verrouillage() {
  const [actif, setActif] = useState(verrouActif);
  const [message, setMessage] = useState('');
  const changer = async (v: boolean) => {
    const r = await verifierIdentite(v ? 'Activer le verrou' : 'Enlever le verrou');
    if (r === 'refuse') return;
    if (v && r === 'sans-protection') return setMessage('Ajoute d’abord une empreinte ou un code dans les réglages du téléphone.');
    definirVerrou(v);
    setActif(v);
    setMessage('');
  };
  return (
    <Bloc>
      <Interrupteur icone="🔒" titre="Verrouiller l’appli" actif={actif} onChange={changer} />
      <Texte type="petit">Empreinte, visage ou code du téléphone pour ouvrir l’appli. Le widget et les rappels restent visibles.</Texte>
      {message !== '' && (
        <Texte type="petit" couleur={C.orange}>
          {message}
        </Texte>
      )}
    </Bloc>
  );
}

const MESSAGES = {
  refuse: 'Accès refusé. Autorise « Poids » et « Exercice » pour l’appli dans Health Connect.',
  indisponible: 'Health Connect n’est pas installé ou pas à jour sur ce téléphone.',
};

function Envoi() {
  const { pesees, journalSport } = useStore();
  const [actif, setActif] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    envoiActif().then(setActif, () => {});
  }, []);
  const changer = async (v: boolean) => {
    setMessage('');
    try {
      if (!v) {
        await arreterEnvoi();
        return setActif(false);
      }
      const r = await activerEnvoi({ pesees, journalSport });
      setActif(r === 'ok');
      if (r !== 'ok') setMessage(MESSAGES[r]);
    } catch {
      setActif(await envoiActif().catch(() => false));
      setMessage('Health Connect n’a pas répondu. Réessaie plus tard.');
    }
  };
  return (
    <Bloc>
      <Interrupteur icone="❤️" titre="Envoyer vers Health Connect" actif={actif} onChange={changer} />
      <Texte type="petit">Ton poids et tes séances des 30 derniers jours, puis les nouveaux. Samsung Health, Google Fit et les autres peuvent alors les lire.</Texte>
      {message !== '' && (
        <Texte type="petit" couleur={C.orange}>
          {message}
        </Texte>
      )}
    </Bloc>
  );
}
