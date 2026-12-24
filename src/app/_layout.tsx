import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { SynchroRappels } from '@/components/rappels';
import { GuideInstallation } from '@/components/guide-installation';
import { SynchroSante } from '@/components/synchro-sante';
import { Verrou } from '@/components/verrou';
import { Colors, THEMES, themeActif } from '@/constants/theme';
import { preparerPlateforme } from '@/lib/plateforme';
import { StoreProvider } from '@/lib/store';
import { SynchroWidget } from '@/widget/synchro';

SplashScreen.preventAutoHideAsync();
preparerPlateforme();

const clair = THEMES[themeActif].clair;
const base = clair ? DefaultTheme : DarkTheme;

export default function TabLayout() {
  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, background: Colors.dark.background, card: Colors.dark.background } }}>
      <StatusBar style={clair ? 'dark' : 'light'} />
      <StoreProvider>
        <AnimatedSplashOverlay />
        <AppTabs />
        <SynchroRappels />
        <SynchroSante />
        <SynchroWidget />
        <GuideInstallation />
        <Verrou />
      </StoreProvider>
    </ThemeProvider>
  );
}
