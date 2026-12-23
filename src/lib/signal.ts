// Signal de fin de repos : vibration sur Android.
import { Vibration } from 'react-native';

export function preparerSignal(): void {}

export function signaler(type: 'court' | 'fin'): void {
  Vibration.vibrate(type === 'court' ? 300 : [0, 400, 200, 400]);
}
