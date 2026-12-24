// Appelé par Android (ajout, toutes les 30 min, changement de taille), même quand l'appli est fermée.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { DONNEES_VIDES, type Donnees } from '@/lib/donnees';
import { CLE_DONNEES, dateLocale } from '@/lib/jour';
import { resumeWidget } from '@/lib/widget-resume';
import { dessinerWidget } from './dessin';

async function lireDonnees(): Promise<Donnees> {
  try {
    const brut = await AsyncStorage.getItem(CLE_DONNEES);
    return brut ? { ...DONNEES_VIDES, ...JSON.parse(brut) } : DONNEES_VIDES;
  } catch {
    return DONNEES_VIDES;
  }
}

export async function tacheWidget({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps): Promise<void> {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
  renderWidget(dessinerWidget(widgetInfo.widgetName, resumeWidget(await lireDonnees(), dateLocale())));
}
