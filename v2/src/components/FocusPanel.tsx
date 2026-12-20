import { useDigitMetrics } from '../lib/digitMetrics';
import { useId, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { formatClock, isRunning, isStarted, phaseTitle, progressOf, remainingSec, type FocusState } from '../lib/focus';
import { useNow } from '../hooks/useNow';
import { rhythmOf, useFocus } from '../store/focus';

/** Farben je Phase: Fokus violett, kurze Pause mint, lange Pause blau */
export function phaseColors(timer: Pick<FocusState, 'phase' | 'long'>) {
  // V2: Fokus im Alpenglühen, lange Pause Himmelblau, kurze Pause Grün
  if (timer.phase === 'focus') return { main: '#ff8a55', soft: '#ffc4a6', tint: 'rgba(255,122,69,0.16)' };
  if (timer.long) return { main: '#8cb8e8', soft: '#c3daf2', tint: 'rgba(110,160,220,0.18)' };
  return { main: '#7ccfa6', soft: '#beebd4', tint: 'rgba(90,190,150,0.16)' };
}

/** Live-Zustand des Timers – tickt nur sekündlich und nur, solange er läuft */
export function useFocusLive() {
  const timer = useFocus((s) => s.timer);
  const settings = useFocus((s) => s.settings);
  const running = isRunning(timer);
  const now = useNow(running ? 1000 : 60_000);
  const rhythm = rhythmOf(settings);
  return {
    timer,
    rhythm,
    running,
    started: isStarted(timer),
    rest: remainingSec(timer, now),
    progress: progressOf(timer, now),
    isBreak: timer.phase === 'break',
    title: phaseTitle(timer, rhythm),
  };
}

/** Fortschrittsring; der Bogen gleitet linear von Sekunde zu Sekunde */
export function FocusRing({
  size,
  stroke,
  color,
  soft,
  glow = true,
  children,
}: {
  size: number;
  stroke: number;
  color: string;
  soft: string;
  glow?: boolean;
  children?: ReactNode;
}) {
  const { running, progress } = useFocusLive();
  const id = `fr-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pad = Math.ceil(stroke * 4);
  const offset = c * (1 - progress);
  const arc: CSSProperties = { transition: running ? 'stroke-dashoffset 1s linear' : 'stroke-dashoffset 0.6s var(--ease-out)' };
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} data-testid="focus-ring">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 overflow-visible" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={soft} />
            <stop offset="100%" stopColor={color} />
          </linearGradient>
          {/* Filterfläche großzügig (userSpaceOnUse), damit der Schein nie eckig abgeschnitten wird */}
          <filter id={`${id}-glow`} filterUnits="userSpaceOnUse" x={-pad} y={-pad} width={size + pad * 2} height={size + pad * 2} colorInterpolationFilters="sRGB">
            <feGaussianBlur stdDeviation={stroke * 0.8} />
          </filter>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={stroke} />
        {glow && progress > 0 && (
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={offset} opacity={running ? 0.5 : 0.28} filter={`url(#${id}-glow)`} style={arc} />
        )}
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={offset} style={arc} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

/** Große Uhr mit gleich breiten Ziffern; jede Ziffer gleitet beim Wechsel weich nach */
export function FocusDigits({ className = '', style, seconds = true, duration = 0.38 }: { className?: string; style?: CSSProperties; seconds?: boolean; duration?: number }) {
  const { rest } = useFocusLive();
  return <RollingDigits text={formatClock(rest, seconds)} value={formatClock(rest)} className={className} style={style} duration={duration} />;
}

/** Ziffern, die beim Wechsel weich rollen (Fokus-Timer und Hausaufgaben-Zähler) */
export function RollingDigits({ text, value, className = '', style, duration = 0.38, testId = 'focus-time' }: { text: string; value?: string; className?: string; style?: CSSProperties; duration?: number; testId?: string }) {
  const reduce = useReducedMotion();
  const animate = !reduce && duration > 0;
  // Echte Ziffernmaße der gewählten Schrift: breite Schriften werden nicht abgeschnitten, schmale nicht auseinandergezogen
  const m = useDigitMetrics(style?.fontFamily as string | undefined, Number(style?.fontWeight) || 600);
  const slot = (m.width * 1.04).toFixed(3);
  // Höhe: Ziffern + etwas Luft; nur oben/unten wird beim Rollen abgeschnitten, nie seitlich
  const top = Math.max(0.78, m.ascent + 0.08);
  const bottom = Math.max(0.1, m.descent + 0.1);
  return (
    <span className={`num inline-flex leading-none ${className}`} style={{ ...style, fontVariantNumeric: 'lining-nums tabular-nums' }} aria-hidden data-testid={testId} data-value={value ?? text}>
      {text.split('').map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={i} className="digit-slot relative inline-block text-center" style={{ width: `${slot}em`, height: `${(top + bottom).toFixed(3)}em` }}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={ch + i}
                className="absolute inset-y-0 inset-x-[-0.2em] text-center"
                style={{ lineHeight: `${(top + bottom).toFixed(3)}em` }}
                initial={animate ? { y: '-60%', opacity: 0 } : false}
                animate={{ y: 0, opacity: 1 }}
                exit={animate ? { y: '60%', opacity: 0 } : undefined}
                transition={{ duration, ease: [0.16, 1, 0.3, 1] }}
              >
                {ch}
              </motion.span>
            </AnimatePresence>
          </span>
        ) : (
          <span key={i} className="inline-block text-center opacity-70" style={{ width: `${Math.min(m.colon * 1.2, 0.42).toFixed(3)}em`, lineHeight: `${(top + bottom).toFixed(3)}em` }}>
            {ch}
          </span>
        ),
      )}
    </span>
  );
}

/** Kurzer Status als Text (für Karte und Vollbild) */
export function focusStatusLabel(running: boolean, started: boolean, finished: boolean): string {
  if (finished) return 'Phase beendet';
  return running ? 'Läuft' : started ? 'Pausiert' : 'Bereit';
}
