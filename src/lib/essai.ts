// Vrai dans « Minceur ESSAI », l'appli à part qui reçoit les nouveautés avant tout le monde (voir app.config.js).
import Constants from 'expo-constants';

export const ESSAI = Constants.expoConfig?.extra?.essai === true;
