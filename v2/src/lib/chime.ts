/**
 * „Fokus fertig“ (V2): eine kleine Glocke, nachgebildet aus den Teiltönen einer
 * gegossenen Glocke (Unterton, Grundton, kleine Terz, Quinte, Oktave …) – jeder
 * Teilton klingt unterschiedlich lang aus, zwei sind minimal verstimmt und
 * schweben dadurch leicht. Gleiche Tonart wie „Erledigt“ (lib/sound.ts).
 *
 * Browser erlauben Ton erst nach einer Benutzeraktion – der Start-Knopf des
 * Timers „entsperrt“ den AudioContext über unlockAudio().
 */
let ctx: AudioContext | null = null;

/** Gemeinsamer AudioContext (Glocke, „Erledigt“) */
export function context(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  return ctx;
}

export function unlockAudio() {
  const c = context();
  if (c && c.state === 'suspended') void c.resume().catch(() => undefined);
}

/** Teiltöne einer kleinen Glocke: Verhältnis zum Grundton, Lautstärke, Ausklingzeit (s) */
const BELL: [ratio: number, gain: number, decay: number][] = [
  [0.5, 0.35, 2.4], // Unterton
  [1, 1, 1.9], // Grundton
  [1.002, 0.5, 1.9], // leicht verstimmt → Schweben
  [1.19, 0.32, 1.2], // kleine Terz
  [1.5, 0.22, 1.0], // Quinte
  [2, 0.4, 0.8], // Oktave (Nominal)
  [2.5, 0.12, 0.45],
  [3.01, 0.08, 0.3],
];

function bell(c: AudioContext, freq: number, at: number, level: number) {
  const bus = c.createGain();
  bus.gain.value = level;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 6000;
  bus.connect(lp).connect(c.destination);
  for (const [ratio, g, decay] of BELL) {
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * ratio, at);
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(g, at + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    osc.connect(amp).connect(bus);
    osc.start(at);
    osc.stop(at + decay + 0.05);
  }
}

/**
 * volume: 0…1 · rising: Pause vorbei (zwei Schläge, G5 → C6) statt Fokus fertig (ein Schlag, C6)
 */
export function playChime(volume = 0.6, rising = false) {
  const c = context();
  if (!c || c.state !== 'running' || volume <= 0) return;
  const level = 0.09 * Math.min(1, volume);
  const t = c.currentTime + 0.01;
  if (rising) {
    bell(c, 783.99, t, level * 0.8);
    bell(c, 1046.5, t + 0.22, level);
  } else {
    bell(c, 1046.5, t, level);
  }
}
