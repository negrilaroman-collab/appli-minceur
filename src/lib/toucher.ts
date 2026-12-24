// Petites vibrations au toucher (Android). Elles suivent le réglage « Vibration au toucher » du téléphone.
import * as Haptics from 'expo-haptics';

const TYPES = {
  choix: Haptics.AndroidHaptics.Clock_Tick,
  bouton: Haptics.AndroidHaptics.Virtual_Key,
  reussi: Haptics.AndroidHaptics.Confirm,
};

export function toucher(type: keyof typeof TYPES): void {
  Haptics.performAndroidHapticsAsync(TYPES[type]).catch(() => {});
}
