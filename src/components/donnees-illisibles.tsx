// Écran affiché si les données du téléphone n'ont pas pu être lues : l'appli s'arrête là plutôt que de les écraser.
import { useEffect } from 'react';
import { Alert } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';

import { Bouton, C, Carte, Ecran, Texte } from '@/components/ui';

export function DonneesIllisibles({ abime, onReessayer, onRepartir }: { abime: boolean; onReessayer: () => void; onRepartir: () => void }) {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  const repartir = () =>
    Alert.alert('Repartir de zéro ?', 'L’appli s’ouvrira vide. Tu pourras restaurer ta dernière sauvegarde depuis le Profil. Le fichier abîmé reste gardé dans le téléphone.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Repartir de zéro', style: 'destructive', onPress: onRepartir },
    ]);

  return (
    <Ecran titre="Tes données ne s’ouvrent pas">
      <Carte accent={C.orange}>
        <Texte>
          {abime
            ? 'Le fichier de l’appli est abîmé. Rien n’a été effacé : une copie a été mise de côté.'
            : 'Le téléphone n’arrive pas à lire tes repas et tes pesées pour le moment. Rien n’a été effacé.'}
        </Texte>
        <Texte type="petit">
          {abime ? 'Si tu as une sauvegarde, repars de zéro puis restaure-la dans le Profil.' : 'Ferme et rouvre l’appli, vérifie qu’il reste de la place sur le téléphone, puis réessaie. Ne désinstalle pas l’appli : ça effacerait tout.'}
        </Texte>
        <Bouton titre="Réessayer" onPress={onReessayer} />
        {abime && <Bouton titre="Repartir de zéro" secondaire onPress={repartir} />}
      </Carte>
    </Ecran>
  );
}
