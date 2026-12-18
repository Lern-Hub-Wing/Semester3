import { memo, useState } from 'react';

/**
 * Ziffern rollen an ihren Platz (Kilometerzähler): Die alte Ziffer gleitet
 * hinaus, die neue kommt mit leichter Bewegungsunschärfe herein.
 * `dir="down"` für herunterzählende Werte (Countdown), sonst aufwärts.
 * Für Screenreader steht der Wert einmal als Text da.
 */
export function Odometer({ value, dir = 'up', className = '' }: { value: string; dir?: 'up' | 'down'; className?: string }) {
  const chars = [...value];
  return (
    <span className={`odo ${className}`}>
      <span className="sr-only">{value}</span>
      <span aria-hidden className="odo-row">
        {chars.map((ch, i) =>
          /\d/.test(ch) ? <OdoDigit key={chars.length - i} d={ch} dir={dir} /> : <span key={`s${chars.length - i}`}>{ch}</span>,
        )}
      </span>
    </span>
  );
}

const OdoDigit = memo(function OdoDigit({ d, dir }: { d: string; dir: 'up' | 'down' }) {
  const [s, setS] = useState({ cur: d, prev: null as string | null, n: 0 });
  // Abgeleiteter Zustand: Ziffer hat sich geändert → alte merken, Animation neu starten
  if (d !== s.cur) setS({ cur: d, prev: s.cur, n: s.n + 1 });
  return (
    <span className="odo-digit" data-dir={dir}>
      {s.prev !== null && (
        <span key={`p${s.n}`} className="odo-out">
          {s.prev}
        </span>
      )}
      <span key={`c${s.n}`} className={s.n ? 'odo-in' : undefined}>
        {s.cur}
      </span>
    </span>
  );
});
