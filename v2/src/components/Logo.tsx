import { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { EASE_EMPH } from '../lib/motion';

/**
 * StudySpace-Zeichen: zwei Gipfel mit Schneekappen – „gemeinsam nach oben“.
 * Flach und ruhig gezeichnet (keine Glanz- oder Glüheffekte), damit es auch
 * als App-Symbol klein gut lesbar bleibt. Gleiche Geometrie wie in
 * scripts/generate-icons.mjs.
 */
export const MARK = {
  back: 'M20 36 L31.5 15 L44 36 Z',
  front: 'M4 36 L18.5 10 L33 36 Z',
  snowFront: 'M18.5 10 L23.7 19.4 L21.2 17.9 L18.7 20.6 L16.3 17.6 L13.3 19.4 Z',
  snowBack: 'M31.5 15 L35.4 22.2 L33.5 21 L31.7 22.8 L29.8 20.8 L27.7 21.9 Z',
} as const;

interface MarkProps {
  size?: number;
  /** Startanimation: die Gipfel wachsen von unten herauf */
  animate?: boolean;
  delay?: number;
}

export function LogoMark({ size = 40, animate = false, delay = 0 }: MarkProps) {
  const reduce = useReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const play = animate && !reduce;
  // Startanimation: die Gipfel steigen hinter einer Horizontlinie herauf (Maske), der hintere zuerst
  const rise = (i: number) =>
    play
      ? { initial: { y: 30 }, animate: { y: 0 }, transition: { duration: 0.62, delay: delay + i * 0.07, ease: EASE_EMPH } }
      : {};
  return (
    <svg width={size} height={size} viewBox="2 4 44 36" aria-hidden className="shrink-0">
      <defs>
        {/* Vorderer Gipfel: Alpenglühen – Licht kommt von oben rechts */}
        <linearGradient id={`${uid}-front`} x1="0.2" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#F08A4B" />
          <stop offset="1" stopColor="#C8501F" />
        </linearGradient>
        {/* Hinterer Gipfel: Fels im Schatten */}
        <linearGradient id={`${uid}-back`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--logo-back-top, #56606E)" }} />
          <stop offset="1" style={{ stopColor: "var(--logo-back-bottom, #343B45)" }} />
        </linearGradient>
        <clipPath id={`${uid}-horizon`}>
          <rect x="0" y="0" width="48" height="36.8" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${uid}-horizon)`}>
        <motion.g {...rise(0)}>
          <path d={MARK.back} fill={`url(#${uid}-back)`} stroke={`url(#${uid}-back)`} strokeWidth="1.2" strokeLinejoin="round" />
          <path d={MARK.snowBack} fill="#F4F3F0" opacity="0.95" />
        </motion.g>
        <motion.g {...rise(1)}>
          <path d={MARK.front} fill={`url(#${uid}-front)`} stroke={`url(#${uid}-front)`} strokeWidth="1.2" strokeLinejoin="round" />
          <path d={MARK.snowFront} fill="#FFFFFF" />
        </motion.g>
      </g>
    </svg>
  );
}

/** Wortmarke: Zeichen + „StudySpace“ in Textfarbe (eine Farbe, kein Zweiklang) */
export function Logo({ name = 'StudySpace', size = 32, className = '', animate = false, delay = 0 }: { name?: string; size?: number; className?: string; animate?: boolean; delay?: number }) {
  // Abstand wächst mit der Größe – so ist das Logo in jeder Größe exakt gleich proportioniert (Startanimation)
  return (
    <span className={`ss-logo inline-flex items-center ${className}`} style={{ gap: size * 0.3 }}>
      <LogoMark size={size} animate={animate} delay={delay} />
      <span className="brand-word" style={{ fontSize: Math.round(size * 0.6) }}>
        {name}
      </span>
    </span>
  );
}
