// Vrai dans « Minceur ESSAI », l'appli à part qui reçoit les nouveautés avant tout le monde (voir app.config.js).
import Constants from 'expo-constants';

import { EN_ATTENTE, type EnAttente } from './essais';

export const ESSAI = Constants.expoConfig?.extra?.essai === true;

/** Une modification à revoir reste cachée dans la version de tout le monde. Une fois validée, la retirer d'EN_ATTENTE. */
export const disponible = (id: EnAttente) => ESSAI || !EN_ATTENTE.includes(id);
