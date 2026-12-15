import type { ReactNode } from 'react';
import { IS_APP } from '../../lib/edition';

/**
 * Inhalt einer Kategorie.
 * App: kleine Gruppen-Überschrift über einer schlichten Karte; Hinweis darunter.
 * `icon` und `tint` bleiben als Angaben erhalten, werden aber nicht mehr gezeigt.
 * Bisherige Seite: unverändert – nur Karte + Hinweis.
 */
export function Section({
  children,
  hint,
  className = '',
  title,
  testId,
}: {
  title?: string;
  icon?: ReactNode;
  /** Farbe des Symbols (TINT aus lib/tints) */
  tint?: string;
  children: ReactNode;
  hint?: string;
  className?: string;
  testId?: string;
}) {
  if (!IS_APP) {
    return (
      <div className={className}>
        <div className="settings-card">{children}</div>
        {hint && <p className="list-group-footer">{hint}</p>}
      </div>
    );
  }
  return (
    <section className={className} data-testid={testId}>
      {/* Schlichte Gruppen-Überschrift wie in den System-Einstellungen – ohne farbige Kachel */}
      {title && <h3 className="list-group-title">{title}</h3>}
      <div className="card settings-card settings-card--app rounded-[var(--radius-card)]">{children}</div>
      {hint && <p className="list-group-footer">{hint}</p>}
    </section>
  );
}

/**
 * Eine Einstellung. `inline`: Bedienelement (z. B. Schalter) steht auch auf
 * dem Handy rechts neben der Beschriftung, sonst darunter in voller Breite.
 */
export function Row({ label, hint, children, inline, stacked }: { label: string; hint?: string; children: ReactNode; inline?: boolean; /** Bedienelement unter der Beschriftung, volle Breite (z. B. viele Auswahl-Chips) */ stacked?: boolean }) {
  return (
    <div
      className={`settings-row flex gap-2 border-t border-line py-3.5 first:border-t-0 first:pt-0 last:pb-0 ${inline ? 'flex-row items-center justify-between gap-4' : stacked ? 'flex-col gap-3' : 'flex-col sm:flex-row sm:items-center sm:justify-between'}`}
    >
      <div className="min-w-0">
        <p className="text-[14.5px] font-medium">{label}</p>
        {hint && <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{hint}</p>}
      </div>
      <div className={`settings-row-control ${stacked ? 'min-w-0' : inline ? 'shrink-0' : 'shrink-0 max-sm:w-full'}`}>{children}</div>
    </div>
  );
}
