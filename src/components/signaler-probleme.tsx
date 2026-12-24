import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Alert, Share } from 'react-native';

import { Bouton, Carte, Texte } from '@/components/ui';
import { ESSAI } from '@/lib/essai';
import { messageSignalement } from '@/lib/signalement';
import { VERSION } from '@/lib/versions';

/**
 * « Signaler un problème » : ouvre le menu de partage du téléphone avec un message pré-rempli
 * (WhatsApp, SMS, Messenger, mail…). L'ami l'envoie à Roman comme un message normal :
 * pas besoin de compte GitHub, et aucun numéro ni e-mail n'est écrit dans le code (repo public).
 */
export function CarteSignalerProbleme() {
  const signaler = async () => {
    const message = messageSignalement(
      {
        version: `${VERSION}${ESSAI ? ' essai' : ''}`,
        versionCode: Constants.expoConfig?.android?.versionCode,
        marque: Device.brand,
        modele: Device.modelName,
        systeme: Device.osName,
        versionSysteme: Device.osVersion,
      },
      new Date(),
    );
    try {
      await Share.share({ message, title: 'Signaler un problème' });
    } catch {
      Alert.alert('Partage impossible', "Le menu de partage n'a pas pu s'ouvrir. Envoie une capture d'écran à Roman.");
    }
  };

  return (
    <Carte>
      <Texte type="gras">Un bug ? Une idée ?</Texte>
      <Texte type="petit">
        Prépare un message avec les infos de ton téléphone. Choisis WhatsApp (ou SMS), complète en deux lignes et envoie-le à Roman.
      </Texte>
      <Bouton titre="Signaler un problème" secondaire onPress={signaler} />
    </Carte>
  );
}
