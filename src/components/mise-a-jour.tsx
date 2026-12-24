import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';

import { Bouton, C, Carte, Texte } from '@/components/ui';
import { ESSAI } from '@/lib/essai';
import { LIEN_APK, LIEN_APK_ESSAI, majDisponible, versionPubliee } from '@/lib/mise-a-jour';

const versionInstallee = Constants.expoConfig?.android?.versionCode;

/** Bandeau « Nouvelle version disponible » (Android uniquement). */
export function BandeauMiseAJour() {
  const [dispo, setDispo] = useState(false);
  const [cache, setCache] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const verifier = () => versionPubliee(fetch, ESSAI).then((v) => setDispo(majDisponible(versionInstallee, v, Updates.runtimeVersion)));
    verifier();
    const abo = AppState.addEventListener('change', (etat) => etat === 'active' && verifier());
    return () => abo.remove();
  }, []);

  if (!dispo || cache) return null;
  return (
    <Carte accent={C.accent}>
      <Texte type="gras">Nouvelle version disponible 🎉</Texte>
      <Texte type="petit">
        Appuie sur « Mettre à jour » : le fichier se télécharge, ouvre-le puis appuie sur « Mettre à jour » ou « Installer ». Tes données sont gardées.
      </Texte>
      <Bouton titre="Mettre à jour" onPress={() => Linking.openURL(ESSAI ? LIEN_APK_ESSAI : LIEN_APK)} />
      <Bouton titre="Plus tard" secondaire onPress={() => setCache(true)} />
    </Carte>
  );
}

/**
 * Bandeau « Nouveautés prêtes » : mises à jour à distance (EAS Update), sans réinstaller l'APK.
 * Au lancement, l'appli télécharge les nouveautés en arrière-plan ; on revérifie aussi quand
 * elle revient au premier plan (sur Android elle reste souvent ouverte des jours).
 */
export function BandeauNouveautes() {
  const { isUpdatePending } = Updates.useUpdates();
  const [cache, setCache] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'android' || !Updates.isEnabled || __DEV__) return;
    let enCours = false;
    const verifier = async () => {
      if (enCours) return;
      enCours = true;
      try {
        const res = await Updates.checkForUpdateAsync();
        if (res.isAvailable) await Updates.fetchUpdateAsync();
      } catch {
        // Pas de réseau : on réessaiera au prochain retour dans l'appli.
      } finally {
        enCours = false;
      }
    };
    const abo = AppState.addEventListener('change', (etat) => etat === 'active' && verifier());
    return () => abo.remove();
  }, []);

  if (!isUpdatePending || cache) return null;
  return (
    <Carte accent={C.accent}>
      <Texte type="gras">Nouveautés prêtes ✨</Texte>
      <Texte type="petit">
        L’appli vient de recevoir des améliorations. Appuie sur « Appliquer » : elle redémarre en 2 secondes. Tes données sont gardées.
      </Texte>
      <Bouton titre="Appliquer" onPress={() => Updates.reloadAsync().catch(() => setCache(true))} />
      <Bouton titre="Plus tard" secondaire onPress={() => setCache(true)} />
    </Carte>
  );
}
