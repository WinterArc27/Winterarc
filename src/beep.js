// Krótkie sygnały dźwiękowe przerwy (Web Audio, bez plików). Kontekst audio trzeba „odblokować” dotknięciem
// (iPhone), dlatego unlockAudio() wołamy przy odhaczeniu serii.
let ctx = null;

export function unlockAudio() {
  try {
    // dźwięk także przy wyciszonym telefonie tylko na prośbę systemu; „transient” = krótki sygnał, nie muzyka
    if (navigator.audioSession) navigator.audioSession.type = 'transient';
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch {
    ctx = null;
  }
}

// ton: częstotliwość (Hz), długość (s), głośność 0–1
function tone(freq, len, vol, at = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + len + 0.02);
}

// ostatnie sekundy przerwy: cichy „tik”
export const tick = () => tone(880, 0.08, 0.15);
// koniec przerwy: dwa wyraźne tony w górę
export function restDone() {
  tone(880, 0.18, 0.35);
  tone(1320, 0.28, 0.35, 0.2);
}
