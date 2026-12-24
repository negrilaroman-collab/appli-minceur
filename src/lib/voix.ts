// Voix du téléphone (gratuite, sans internet si la voix française est installée). Marche aussi dans Safari.
import * as Speech from 'expo-speech';

export function dire(texte: string): void {
  try {
    Speech.stop().catch(() => {});
    Speech.speak(texte, { language: 'fr-FR' });
  } catch {
    // Pas de voix sur ce téléphone : la séance continue avec les vibrations.
  }
}

export function taire(): void {
  try {
    Speech.stop().catch(() => {});
  } catch {}
}
