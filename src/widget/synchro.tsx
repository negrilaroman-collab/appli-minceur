// Redessine les widgets quand les données changent dans l'appli, et propose d'en ajouter un.
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { requestPinWidget, requestWidgetUpdate } from 'react-native-android-widget';

import { aujourdhui, useStore } from '@/lib/store';
import { resumeWidget } from '@/lib/widget-resume';
import { dessinerWidget } from './dessin';

export const WIDGET_POSSIBLE = Platform.OS === 'android';
const NOMS = ['Kcal', 'Journee'] as const;

export function SynchroWidget() {
  const store = useStore();
  const { pret } = store;
  // Le texte ne change que si un chiffre affiché change.
  const resume = pret ? JSON.stringify(resumeWidget(store, aujourdhui())) : null;

  useEffect(() => {
    if (!WIDGET_POSSIBLE || resume === null) return;
    const t = setTimeout(() => {
      for (const widgetName of NOMS) {
        requestWidgetUpdate({ widgetName, renderWidget: () => dessinerWidget(widgetName, JSON.parse(resume)) }).catch(() => {});
      }
    }, 800);
    return () => clearTimeout(t);
  }, [resume]);

  return null;
}

/** Ouvre la fenêtre d'Android « Ajouter à l'écran d'accueil ». Faux si le téléphone ne sait pas le faire. */
export const ajouterWidget = (nom: (typeof NOMS)[number]): Promise<boolean> => requestPinWidget({ widgetName: nom }).catch(() => false);
