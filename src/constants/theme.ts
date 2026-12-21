/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Thèmes de couleurs. « Sombre sportif » reste celui par défaut.
// Le thème est lu une seule fois, de façon synchrone, au démarrage de l'appli : tous les écrans
// prennent ses couleurs au chargement. Changer de thème = l'enregistrer puis relancer l'appli.
const Sombre = {
    text: '#F4F6F8',
    background: '#0A0B0D',
    backgroundElement: '#15181C',
    backgroundSelected: '#23282F',
    textSecondary: '#8B95A3',
    accent: '#C6FF3D',
    accentText: '#0A0B0D',
    orange: '#FF7A1A',
    cyan: '#3CCBFF',
    jaune: '#FFC93C',
    danger: '#FF4D5E',
    bordure: '#262B33',
  };

type Palette = typeof Sombre;

export const THEMES = {
  sportif: { nom: 'Sombre sportif', clair: false, couleurs: Sombre },
  ocean: {
    nom: 'Nuit bleue',
    clair: false,
    couleurs: { ...Sombre, background: '#070D17', backgroundElement: '#0F1A2A', backgroundSelected: '#1A2940', bordure: '#1C2B42', textSecondary: '#8A9BB3', accent: '#3CCBFF', cyan: '#7EF0D0' },
  },
  rose: {
    nom: 'Rose néon',
    clair: false,
    couleurs: { ...Sombre, background: '#0E0A10', backgroundElement: '#1B1420', backgroundSelected: '#2B2032', bordure: '#2E2236', textSecondary: '#A193AB', accent: '#FF5FD2', orange: '#FFB13C' },
  },
  clair: {
    nom: 'Clair',
    clair: true,
    couleurs: {
      text: '#14171C',
      background: '#F2F4F7',
      backgroundElement: '#FFFFFF',
      backgroundSelected: '#E3E7EC',
      textSecondary: '#5D6776',
      accent: '#3E9B0F',
      accentText: '#FFFFFF',
      orange: '#E8650A',
      cyan: '#0A8CCB',
      jaune: '#C98A00',
      danger: '#D92D3F',
      bordure: '#DCE1E7',
    },
  },
} satisfies Record<string, { nom: string; clair: boolean; couleurs: Palette }>;

export type NomTheme = keyof typeof THEMES;
const CLE_THEME = 'appli-minceur.theme';

function lireTheme(): NomTheme {
  try {
    const v = Platform.OS === 'web' ? globalThis.localStorage?.getItem(CLE_THEME) : SecureStore.getItem(CLE_THEME);
    return v && v in THEMES ? (v as NomTheme) : 'sportif';
  } catch {
    return 'sportif';
  }
}

/** Thème choisi dans le Profil (lu au démarrage). */
export const themeActif: NomTheme = lireTheme();
const palette: Palette = THEMES[themeActif].couleurs;

/** Enregistre le thème : il s'applique au prochain démarrage (voir `relancerAppli`). */
export function enregistrerTheme(nom: NomTheme) {
  if (Platform.OS === 'web') globalThis.localStorage?.setItem(CLE_THEME, nom);
  else SecureStore.setItem(CLE_THEME, nom);
}

export const Colors = {
  light: palette,
  dark: palette,
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
