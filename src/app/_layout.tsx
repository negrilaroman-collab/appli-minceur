import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { Colors, THEMES, themeActif } from '@/constants/theme';
import { StoreProvider } from '@/lib/store';

SplashScreen.preventAutoHideAsync();

const clair = THEMES[themeActif].clair;
const base = clair ? DefaultTheme : DarkTheme;

export default function TabLayout() {
  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, background: Colors.dark.background, card: Colors.dark.background } }}>
      <StatusBar style={clair ? 'dark' : 'light'} />
      <StoreProvider>
        <AnimatedSplashOverlay />
        <AppTabs />
      </StoreProvider>
    </ThemeProvider>
  );
}
