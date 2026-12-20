/**
 * Klänge (V2) – nur zwei, beide physikalisch nachgebildet statt Synthesizer-Piepser:
 *
 *   „Erledigt“      zwei kurze Schläge auf ein Holzklangstab (G5 → C6), wie ein kleines Marimba
 *   „Fokus fertig“  eine kleine Glocke in derselben Tonart (lib/chime.ts)
 *
 * Häufige Aktionen (Antippen, Auswählen, Umschalten) sind bewusst still – Töne, die bei
 * jeder Berührung kommen, nutzen sich ab. Abschaltbar in den Einstellungen („Klänge“);
 * auf dem iPhone folgen sie dem Stummschalter.
 */
import { context } from './chime';
import type { HapticKind } from './haptics';

let enabled = true;
let lastAt = 0;

export function setSoundsEnabled(value: boolean) {
  enabled = value;
}

export function soundsEnabled() {
  return enabled;
}

/**
 * Teiltöne eines gestimmten Holzklangstabs (Marimba): Grundton, 4. und 10. Teilton –
 * die hohen klingen viel schneller ab, das macht den „holzigen“ Schlag.
 */
const BAR: [ratio: number, gain: number, decay: number][] = [
  [1, 1, 0.26],
  [3.93, 0.22, 0.06],
  [9.2, 0.06, 0.025],
];

/** Ein Schlag mit dem Schlegel: kurzer Anschlag (gefiltertes Rauschen) + abklingende Teiltöne */
function strike(c: AudioContext, out: AudioNode, freq: number, at: number, level: number) {
  for (const [ratio, g, decay] of BAR) {
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * ratio, at);
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(level * g, at + 0.002);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + decay * 4);
    osc.connect(amp).connect(out);
    osc.start(at);
    osc.stop(at + decay * 4 + 0.02);
  }
  // Anschlag: 6 ms Rauschen durch einen Bandpass um 2,5 kHz
  const len = Math.floor(c.sampleRate * 0.006);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const noise = c.createBufferSource();
  noise.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2500;
  bp.Q.value = 1.2;
  const ng = c.createGain();
  ng.gain.value = level * 0.35;
  noise.connect(bp).connect(ng).connect(out);
  noise.start(at);
}

/** „Erledigt“: G5 → C6, 75 ms Abstand, der zweite Schlag etwas leiser */
function done(c: AudioContext) {
  const t0 = c.currentTime + 0.005;
  // leichter Tiefpass: nimmt dem Klang die Schärfe auf kleinen Lautsprechern
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 7000;
  lp.connect(c.destination);
  strike(c, lp, 783.99, t0, 0.11);
  strike(c, lp, 1046.5, t0 + 0.075, 0.085);
}

/** Spielt den passenden Klang (muss aus einer Benutzeraktion kommen, damit iOS Ton erlaubt). */
export function playUiSound(kind: HapticKind) {
  if (!enabled || kind !== 'success') return;
  const now = Date.now();
  if (now - lastAt < 120) return;
  lastAt = now;
  const c = context();
  if (!c) return;
  if (c.state === 'suspended') void c.resume().catch(() => undefined);
  done(c);
}
