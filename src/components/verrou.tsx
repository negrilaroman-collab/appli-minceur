// Écran de verrou : cache l'appli à l'ouverture et après 2 minutes en arrière-plan.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Modal, View } from 'react-native';

import { Bouton, C, Texte } from '@/components/ui';
import { verifierIdentite, verrouActif } from '@/lib/verrou';

// Assez long pour prendre une photo ou choisir un fichier sans devoir remettre son doigt.
const DELAI_MS = 2 * 60_000;

export function Verrou() {
  const [ferme, setFerme] = useState(verrouActif);
  const partiA = useRef<number | null>(null);
  const enCours = useRef(false);

  const ouvrir = useCallback(async () => {
    if (enCours.current) return;
    enCours.current = true;
    // Protection retirée du téléphone : sans cela, la personne ne pourrait plus jamais ouvrir l'appli.
    const r = await verifierIdentite('Ouvrir l’appli');
    enCours.current = false;
    if (r !== 'refuse') setFerme(false);
  }, []);

  useEffect(() => {
    const abo = AppState.addEventListener('change', (e) => {
      if (e === 'background') partiA.current = Date.now();
      if (e !== 'active' || partiA.current === null) return;
      if (!enCours.current && Date.now() - partiA.current > DELAI_MS && verrouActif()) setFerme(true);
      partiA.current = null;
    });
    return () => abo.remove();
  }, []);

  useEffect(() => {
    if (!ferme) return;
    const t = setTimeout(ouvrir, 400);
    return () => clearTimeout(t);
  }, [ferme, ouvrir]);

  // Une fenêtre (Modal) passe aussi devant celles déjà ouvertes, comme une séance de sport.
  return (
    <Modal visible={ferme} animationType="none" onRequestClose={() => {}}>
      <View style={{ flex: 1, backgroundColor: C.background, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 }}>
        <Texte type="grosChiffre">🔒</Texte>
        <Texte type="chiffre">Appli verrouillée</Texte>
        <View style={{ alignSelf: 'stretch' }}>
          <Bouton titre="Déverrouiller" onPress={ouvrir} />
        </View>
      </View>
    </Modal>
  );
}
