// « À valider » : dans l'appli d'essai seulement, un avis 👍 / 👎 par modification.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';

import { PremierLancement } from '@/components/premier-lancement';
import { Bouton, C, Carte, Choix, Repli, Texte } from '@/components/ui';
import { ESSAI } from '@/lib/essai';
import { nbValides, texteAvis, THEMES, VALIDATIONS_MINIMUM, type Avis } from '@/lib/essais';
import { VERSION } from '@/lib/versions';

const CLE = 'appli-minceur/avis-essai';

export function CarteAValider() {
  const [avis, setAvis] = useState<Avis>({});
  const [copie, setCopie] = useState(false);
  const [essayer, setEssayer] = useState(false);
  const [theme, setTheme] = useState(THEMES[0].cle);

  useEffect(() => {
    if (!ESSAI) return;
    AsyncStorage.getItem(CLE)
      .then((b) => b && setAvis(JSON.parse(b)))
      .catch(() => {});
  }, []);

  if (!ESSAI) return null;
  const donner = (id: string, v: 'oui' | 'non') => {
    const suite = { ...avis };
    if (suite[id] === v) delete suite[id];
    else suite[id] = v;
    setAvis(suite);
    setCopie(false);
    AsyncStorage.setItem(CLE, JSON.stringify(suite)).catch(() => {});
  };
  const valides = nbValides(avis);

  return (
    <Repli cle="a-valider" icone="🧪" titre="À valider" resume={`${valides} validée${valides > 1 ? 's' : ''}, il en faut ${VALIDATIONS_MINIMUM}`} couleurResume={valides >= VALIDATIONS_MINIMUM ? C.accent : C.orange}>
      {essayer && (
        <Modal visible animationType="slide" onRequestClose={() => setEssayer(false)}>
          <PremierLancement onFermer={() => setEssayer(false)} />
        </Modal>
      )}
      <Carte>
        <Texte type="petit">Essaie chaque modification, puis donne ton avis. Rien ne part chez tes amis avant {VALIDATIONS_MINIMUM} 👍.</Texte>
        <Choix
          options={THEMES.map((t) => ({ valeur: t.cle, texte: `${t.nom} ${t.essais.filter((e) => avis[e.id]).length}/${t.essais.length}` }))}
          valeur={theme}
          onChange={setTheme}
        />
        {THEMES.find((t) => t.cle === theme)!.sorti && <Texte type="petit">Déjà chez tes amis avec la v1.1, comme demandé. Dis-moi si tout marche sur ton téléphone.</Texte>}
        {THEMES.find((t) => t.cle === theme)!.essais.map((e) => (
          <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: C.bordure, paddingTop: 10 }}>
            <View style={{ flex: 1 }}>
              <Texte type="gras">{e.titre}</Texte>
              <Texte type="petit">{e.comment}</Texte>
              {e.id === 'demarrage-2' && (
                <Pressable accessibilityRole="button" accessibilityLabel="Essayer le premier lancement" onPress={() => setEssayer(true)} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <Texte type="gras" couleur={C.accent}>
                    ▶ Essayer
                  </Texte>
                </Pressable>
              )}
            </View>
            {(['oui', 'non'] as const).map((v) => {
              const choisi = avis[e.id] === v;
              return (
                <Pressable
                  key={v}
                  accessibilityRole="button"
                  accessibilityState={{ selected: choisi }}
                  accessibilityLabel={`${v === 'oui' ? 'Valider' : 'À revoir'} : ${e.titre}`}
                  onPress={() => donner(e.id, v)}
                  style={{ width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: choisi ? (v === 'oui' ? C.accent : C.orange) : 'transparent', backgroundColor: C.backgroundSelected }}>
                  <Texte style={{ fontSize: 20 }}>{v === 'oui' ? '👍' : '👎'}</Texte>
                </Pressable>
              );
            })}
          </View>
        ))}
        <Bouton
          titre={copie ? 'Copié ✓' : 'Copier mon avis'}
          desactive={Object.keys(avis).length === 0}
          onPress={() => {
            Clipboard.setStringAsync(texteAvis(avis, VERSION)).then(() => setCopie(true), () => {});
          }}
        />
        <Texte type="petit">{copie ? 'Colle-le maintenant dans ton projet Claude, et ajoute ce qui ne va pas.' : 'Tu le colles ensuite dans ton projet Claude.'}</Texte>
      </Carte>
    </Repli>
  );
}
