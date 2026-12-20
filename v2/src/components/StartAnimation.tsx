import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LogoMark } from './Logo';
import { useAppName } from '../store/derived';

/**
 * Startanimation (V2) – einmal pro Sitzung, beim Öffnen der App.
 *
 *   0 ms     leerer Grund (gleiche Farbe wie der iOS-Startbildschirm)
 *   120 ms   der hintere Gipfel steigt hinter der Horizontlinie auf, der vordere 70 ms später
 *   560 ms   „StudySpace“ steigt aus einer Maske
 *   1350 ms  das ganze Logo gleitet an seinen festen Platz (Kopfzeile, Profilwahl
 *            oder Anmeldung: Element mit data-brand-target), der Grund blendet aus
 *
 * Ohne Ziel (z. B. Tablet mit schmaler Leiste) blendet das Logo an Ort und Stelle aus.
 * Bei „Bewegung reduzieren“ entfällt die Animation ganz.
 */
const KEY = 'studyspace.v2.started';
const SIZE = 64;
const EASE_RISE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const EASE_IOS = 'cubic-bezier(0.32, 0.72, 0, 1)';

function shouldPlay(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    const prefs = JSON.parse(localStorage.getItem('studyspace.prefs.v1') || '{}') as { motion?: string };
    if (prefs.motion === 'reduced') return false;
    // Automatisierte Tests: nur auf ausdrücklichen Wunsch
    if (navigator.webdriver && localStorage.getItem('studyspace.v2.forceStart') !== '1') return false;
    if (sessionStorage.getItem(KEY)) return false;
    sessionStorage.setItem(KEY, '1');
  } catch {
    return false;
  }
  return true;
}

/** Sichtbares Ziel: das Logo an seinem festen Platz */
function findTarget(): HTMLElement | null {
  for (const host of document.querySelectorAll<HTMLElement>('[data-brand-target]')) {
    const logo = host.classList.contains('ss-logo') ? host : host.querySelector<HTMLElement>('.ss-logo');
    if (!logo) continue;
    const r = logo.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.top < window.innerHeight && r.bottom > 0) return logo;
  }
  return null;
}

export function StartAnimation() {
  const [show, setShow] = useState(shouldPlay);
  const appName = useAppName();
  const bgRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLSpanElement>(null);
  const wordRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!show) return;
    const root = document.documentElement;
    root.classList.add('v2-starting');
    const row = rowRef.current!;
    const word = wordRef.current!;
    const bg = bgRef.current!;
    const timers: number[] = [];
    let waited = 0;

    word.animate([{ transform: 'translateY(110%)' }, { transform: 'translateY(0)' }], { duration: 560, delay: 560, easing: EASE_RISE, fill: 'both' });

    const finish = () => {
      root.classList.remove('v2-starting');
      setShow(false);
    };

    const fly = () => {
      const target = findTarget();
      if (!target && waited < 900) {
        // Die Seite darunter lädt noch – kurz warten
        waited += 100;
        timers.push(window.setTimeout(fly, 100));
        return;
      }
      bg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, delay: 140, easing: 'cubic-bezier(0.33, 1, 0.68, 1)', fill: 'forwards' });
      if (!target) {
        row.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.96)' }], { duration: 360, easing: EASE_IOS, fill: 'forwards' });
        timers.push(window.setTimeout(finish, 680));
        return;
      }
      const a = row.getBoundingClientRect();
      const b = target.getBoundingClientRect();
      const s = b.height / a.height;
      const dx = b.left + b.width / 2 - (a.left + a.width / 2);
      const dy = b.top + b.height / 2 - (a.top + a.height / 2);
      row.animate([{ transform: 'translate(0, 0) scale(1)' }, { transform: `translate(${dx}px, ${dy}px) scale(${s})` }], { duration: 760, easing: EASE_IOS, fill: 'forwards' });
      // Wortmarke nimmt die Farbe am Ziel an (z. B. weiß auf dem Bergfoto der Anmeldung)
      const targetWord = target.querySelector<HTMLElement>('.brand-word');
      const to = targetWord ? getComputedStyle(targetWord).color : '';
      const from = getComputedStyle(word).color;
      if (to && to !== from) word.animate([{ color: from }, { color: to }], { duration: 520, delay: 120, easing: 'ease-out', fill: 'forwards' });
      timers.push(window.setTimeout(finish, 780));
    };
    timers.push(window.setTimeout(fly, 1350));

    return () => {
      timers.forEach(clearTimeout);
      root.classList.remove('v2-starting');
    };
  }, [show]);

  if (!show) return null;
  return createPortal(
    <div className="v2-start" aria-hidden data-testid="start-animation">
      <div ref={bgRef} className="v2-start-bg" />
      <span ref={rowRef} className="ss-logo relative inline-flex items-center" style={{ gap: SIZE * 0.3 }}>
        <LogoMark size={SIZE} animate delay={0.12} />
        <span className="v2-start-mask" style={{ fontSize: Math.round(SIZE * 0.6) }}>
          <span ref={wordRef} className="brand-word block">
            {appName}
          </span>
        </span>
      </span>
    </div>,
    document.body,
  );
}
