import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../../lib/motion';

const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&*+=?/<>';
const lastPlayed = new Map<string, number>();

/**
 * Text entschlüsselt sich: Zeichen flackern kurz durch zufällige Glyphen und
 * rasten dann von links nach rechts ein. Läuft höchstens alle 30 s pro Text,
 * damit oft Gesehenes ruhig bleibt. Die Breite steht fest (echter Text liegt
 * unsichtbar darunter) – nichts springt.
 */
export function DecodeText({ text, className = '', duration = 720 }: { text: string; className?: string; duration?: number }) {
  const overlay = useRef<HTMLSpanElement>(null);
  const base = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const now = performance.now();
    if (prefersReducedMotion() || now - (lastPlayed.get(text) ?? -1e9) < 30_000) return;
    lastPlayed.set(text, now);
    const o = overlay.current;
    const b = base.current;
    if (!o || !b) return;
    const [done, noise] = o.children as unknown as [HTMLSpanElement, HTMLSpanElement];
    b.style.visibility = 'hidden';
    o.hidden = false;
    let raf = 0;
    let lastSwap = 0;
    const start = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      // weich anlaufend: anfangs mehr Rauschen, dann rasten Zeichen schneller ein
      const reveal = Math.floor(text.length * (1 - Math.pow(1 - p, 2)));
      if (t - lastSwap > 45 || p === 1) {
        lastSwap = t;
        done.textContent = text.slice(0, reveal);
        let rest = '';
        for (let i = reveal; i < text.length; i++) rest += text[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        noise.textContent = rest;
      }
      if (p < 1) raf = requestAnimationFrame(step);
      else {
        o.hidden = true;
        done.textContent = '';
        noise.textContent = '';
        b.style.visibility = '';
      }
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      o.hidden = true;
      done.textContent = '';
      noise.textContent = '';
      b.style.visibility = '';
    };
  }, [text, duration]);

  return (
    <span className={`relative inline-block max-w-full align-top ${className}`}>
      <span ref={base}>{text}</span>
      <span ref={overlay} hidden aria-hidden className="decode-overlay">
        <span />
        <span className="decode-noise" />
      </span>
    </span>
  );
}
