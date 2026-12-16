import { useEffect, useRef, useState } from 'react';
import { Slider } from 'glisse';
import { prefersReducedMotion } from '../../lib/motion';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  /** Angezeigter Wert rechts neben der Beschriftung */
  display?: string;
  /** Beschriftung ausblenden (nur für Screenreader) */
  hideLabel?: boolean;
}

/**
 * Elastischer Glisse-Regler mit Beschriftung und Wertanzeige.
 * Beim Ziehen schwebt der Wert als Blase über dem Knopf und neigt sich mit der
 * Zuggeschwindigkeit (wie ein Pendel, das hinterherhängt) – loslassen, und sie
 * federt gerade.
 */
export function GlassSlider({ label, value, min, max, step = 1, onChange, display, hideLabel }: Props) {
  const [dragging, setDragging] = useState(false);
  const [tilt, setTilt] = useState(0);
  const last = useRef<{ v: number; t: number } | null>(null);
  const settle = useRef<number | undefined>(undefined);
  const p = max > min ? (value - min) / (max - min) : 0;

  useEffect(() => {
    if (!dragging) return;
    const up = () => setDragging(false);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [dragging]);
  useEffect(() => () => window.clearTimeout(settle.current), []);

  const change = (v: number) => {
    onChange(v);
    if (!dragging || prefersReducedMotion()) return;
    const now = performance.now();
    const prev = last.current;
    last.current = { v, t: now };
    if (!prev || now === prev.t) return;
    // Anteil der Skala pro Sekunde → Neigung (gegen die Zugrichtung), gedeckelt
    const speed = ((v - prev.v) / (max - min)) / ((now - prev.t) / 1000);
    setTilt(Math.max(-14, Math.min(14, -speed * 6)));
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => setTilt(0), 90);
  };

  return (
    <label className="block">
      <span className={`flex items-center justify-between text-[13px] ${hideLabel ? 'sr-only' : ''}`}>
        <span className="font-medium">{label}</span>
        {display && <span className="num text-muted">{display}</span>}
      </span>
      <span
        className="relative block"
        onPointerDown={() => {
          last.current = null;
          setDragging(true);
        }}
      >
        <Slider aria-label={label} className="ss-gslider" value={value} min={min} max={max} step={step} onValueChange={change} />
        <span
          className="slider-bubble num"
          data-show={dragging ? '' : undefined}
          style={{ '--p': p, '--tilt': `${tilt.toFixed(1)}deg` } as React.CSSProperties}
          aria-hidden
        >
          {display ?? value}
        </span>
      </span>
    </label>
  );
}
