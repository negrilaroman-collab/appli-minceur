// Version iPhone (web) : Safari ne sait pas faire vibrer le téléphone, on joue un bip.
let audio: AudioContext | null = null;

/** À appeler pendant un appui : Safari n'autorise le son qu'après un geste. */
export function preparerSignal(): void {
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch {
    // pas de son : le minuteur reste visible à l'écran
  }
}

export function signaler(type: 'court' | 'fin'): void {
  preparerSignal();
  if (!audio) return;
  for (const debut of type === 'court' ? [0] : [0, 0.35]) {
    const t = audio.currentTime + debut;
    const son = audio.createOscillator();
    const volume = audio.createGain();
    son.frequency.value = 880;
    volume.gain.setValueAtTime(0.3, t);
    volume.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    son.connect(volume).connect(audio.destination);
    son.start(t);
    son.stop(t + 0.25);
  }
}
