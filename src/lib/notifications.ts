// Notifications du téléphone (Android). Sur le web, voir notifications.web.ts.
import * as Notifications from 'expo-notifications';

import { INFOS_RAPPELS, type RappelPrevu } from './rappels';

export const RAPPELS_POSSIBLES = true;
const CANAL = 'rappels';
const ESSAI = 'essai';

// Appli ouverte : on affiche quand même le rappel, sans son.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function rappelsAutorises(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).granted;
}

/** Demande l'autorisation au téléphone. Sur Android 13+, il faut un canal avant de demander. */
export async function demanderAutorisation(): Promise<boolean> {
  await creerCanal();
  return (await Notifications.requestPermissionsAsync()).granted;
}

// eslint-disable-next-line import/namespace -- faux positif : l'énumération est bien exportée par le module
const creerCanal = () => Notifications.setNotificationChannelAsync(CANAL, { name: 'Rappels', importance: Notifications.AndroidImportance.HIGH });

// Une seule programmation à la fois : deux en même temps laisseraient des rappels en double.
let file: Promise<void> = Promise.resolve();

/** Remplace tous les rappels programmés par cette liste. */
export function programmerRappels(liste: RappelPrevu[]): Promise<void> {
  file = file
    .then(async () => {
      // Sauf le rappel d'essai, qui part dans 3 secondes.
      for (const n of await Notifications.getAllScheduledNotificationsAsync()) {
        if (n.identifier !== ESSAI) await Notifications.cancelScheduledNotificationAsync(n.identifier);
      }
      if (!liste.length || !(await rappelsAutorises())) return;
      await creerCanal();
      for (const r of liste) {
        await Notifications.scheduleNotificationAsync({
          content: { title: r.titre, body: r.texte, data: { page: INFOS_RAPPELS[r.cle].page } },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.date, channelId: CANAL },
        });
      }
    })
    .catch(() => {});
  return file;
}

/** Envoie un rappel d'essai dans quelques secondes. */
export async function essayerRappel(): Promise<void> {
  await creerCanal();
  await Notifications.scheduleNotificationAsync({
    identifier: ESSAI,
    content: { title: '🔔 Les rappels marchent', body: 'Tu recevras les tiens comme celui-ci.', data: { page: '/' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: CANAL },
  });
}

/** Appelle `ouvrir` avec la page à montrer quand on touche un rappel (appli ouverte ou fermée). */
export function suivreRappelsTouches(ouvrir: (page: string) => void): () => void {
  const traiter = (r: Notifications.NotificationResponse | null) => {
    const page = r?.notification.request.content.data?.page;
    if (typeof page !== 'string') return;
    Notifications.clearLastNotificationResponse();
    ouvrir(page);
  };
  traiter(Notifications.getLastNotificationResponse());
  const abo = Notifications.addNotificationResponseReceivedListener(traiter);
  return () => abo.remove();
}
