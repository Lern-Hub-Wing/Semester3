import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { haptic } from '../../lib/haptics';
import { Link } from '../../lib/router';

/**
 * Gruppierte Liste im Stil moderner Mobil-Apps: Überschrift, abgerundete
 * Gruppe, Zeilen mit Symbol, Titel, optionaler Zusatzinfo und Pfeil.
 * Wird für das „Mehr“-Menü und die Einstellungen verwendet.
 */
export function ListGroup({ title, footer, children, className = '' }: { title?: string; footer?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className} aria-label={title}>
      {title && <h3 className="list-group-title">{title}</h3>}
      <div className="list-group">{children}</div>
      {footer && <p className="list-group-footer">{footer}</p>}
    </section>
  );
}

interface RowProps {
  icon?: ReactNode;
  /** Symbol ohne farbige Kachel, schlicht in Grau (App-Einstellungen) */
  plain?: boolean;
  /** Farbe des Symbolhintergrunds (Standard: Akzent) */
  tint?: string;
  label: ReactNode;
  /** zweite Zeile unter dem Titel */
  sub?: ReactNode;
  /** rechtsbündige Angabe (z. B. „6 Fächer“) */
  value?: ReactNode;
  /** eigenes Element rechts (z. B. Schalter) – ersetzt Wert und Pfeil */
  trailing?: ReactNode;
  to?: string;
  onClick?: () => void;
  danger?: boolean;
  /** Text in Akzentfarbe (z. B. „Auf allen Geräten abmelden“) */
  accent?: boolean;
  /** Beschriftung mittig, ohne Pfeil (z. B. „Abmelden“ am Ende der Liste) */
  center?: boolean;
  disabled?: boolean;
  /** hervorgehoben (z. B. gewählte Kategorie in der Seitenliste) */
  active?: boolean;
  testId?: string;
}

/** Eine Zeile: als Link (`to`), als Knopf (`onClick`) oder als reine Anzeige mit eigenem Bedienelement. */
export function ListRow({ icon, plain, tint, label, sub, value, trailing, to, onClick, danger, accent, center, disabled, active, testId }: RowProps) {
  const tone = danger ? 'text-danger' : accent ? 'text-accent' : '';
  const body = (
    <>
      {icon && (
        <span className={`list-row-icon ${plain ? 'list-row-icon--plain' : ''}`} style={tint && !plain ? ({ '--row-tint': tint } as React.CSSProperties) : undefined} aria-hidden>
          {icon}
        </span>
      )}
      <span className={`min-w-0 flex-1 ${center ? 'text-center' : ''}`}>
        <span className={`block text-[15px] font-medium leading-snug [overflow-wrap:anywhere] ${tone}`} lang="de" style={{ hyphens: 'auto' }}>
          {label}
        </span>
        {sub && <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{sub}</span>}
      </span>
      {trailing ?? (
        <>
          {value !== undefined && <span className="num max-w-[45%] shrink-0 truncate text-right text-[14px] text-muted">{value}</span>}
          {(to || onClick) && !center && !danger && !accent && <ChevronRight className="size-4 shrink-0 text-faint" aria-hidden />}
        </>
      )}
    </>
  );
  const cls = `list-row ${icon ? (plain ? 'list-row--plain' : '') : 'list-row--noicon'}`;
  if (to)
    return (
      <Link to={to} className={`${cls} list-row--action ${active ? 'list-row--active' : ''}`} aria-current={active ? 'page' : undefined} data-testid={testId} onClick={() => haptic('tap')}>
        {body}
      </Link>
    );
  if (onClick)
    return (
      <button
        type="button"
        className={`${cls} list-row--action disabled:opacity-50`}
        data-testid={testId}
        disabled={disabled}
        onClick={() => {
          haptic('tap');
          onClick();
        }}
      >
        {body}
      </button>
    );
  return (
    <div className={cls} data-testid={testId}>
      {body}
    </div>
  );
}
