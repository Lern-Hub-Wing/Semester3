import { forwardRef, isValidElement, useEffect, useImperativeHandle, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
import { SwapIcon } from './SwapIcon';
import { extraMotionOn } from '../../lib/motionFlags';
import { prefersReducedMotion } from '../../lib/motion';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'glass';
type Size = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  loading?: boolean;
  /** Erfolg: Haken zeichnet sich, ein Impuls läuft einmal um den Knopf */
  done?: boolean;
  /** Beschriftung im Erfolgszustand (z. B. „Gespeichert“) */
  doneLabel?: ReactNode;
  /** 0–1: der Knopf wird zum Fortschrittsbalken und danach wieder zum Knopf */
  progress?: number | null;
  /** Immer als Kapsel – auch in Karten (sonst übernimmt der Knopf den Innenradius der Fläche) */
  pill?: boolean;
}

const VARIANTS: Record<Variant, string> = {
  primary: 'btn-primary font-semibold',
  secondary: 'glass mat-interactive text-ink',
  ghost: 'text-ink hover:bg-[color-mix(in_srgb,var(--ss-text)_6%,transparent)]',
  danger: 'bg-[color-mix(in_srgb,var(--ss-danger)_14%,transparent)] text-danger hover:bg-[color-mix(in_srgb,var(--ss-danger)_22%,transparent)]',
  glass: 'glass mat-interactive text-ink',
};

/*
 * Rundung: frei stehend eine Kapsel; in einer Karte, einem Dialog oder Menü
 * übernimmt der Knopf den Innenradius der Fläche (--nest), damit seine Ecken
 * mit der Ecke der Fläche denselben Mittelpunkt haben.
 */
const SIZES: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-[13px] gap-1.5',
  md: 'h-11 px-4.5 text-sm gap-2',
  lg: 'h-[52px] px-6 text-[15px] gap-2',
};

/** Knopf lehnt sich leicht zum Mauszeiger, die Beschriftung noch etwas weiter. */
function useMagnetic(ref: React.RefObject<HTMLButtonElement | null>, on: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !on || typeof window === 'undefined') return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const move = (e: PointerEvent) => {
      if (!extraMotionOn() || prefersReducedMotion() || el.disabled) return;
      const r = el.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)));
      const y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2)));
      el.style.setProperty('--mag-x', `${(x * 3).toFixed(2)}px`);
      el.style.setProperty('--mag-y', `${(y * 2).toFixed(2)}px`);
      el.dataset.magnet = '';
    };
    const leave = () => {
      el.style.removeProperty('--mag-x');
      el.style.removeProperty('--mag-y');
      delete el.dataset.magnet;
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      leave();
    };
  }, [ref, on]);
}

/** Haken, der sich selbst zeichnet (Erfolg). */
export function DrawnCheck({ className = 'size-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`drawn-check ${className}`} aria-hidden>
      <path d="M5 12.5l4.2 4.2L19 7" pathLength={1} />
    </svg>
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, loading, done, doneLabel, progress, pill, children, className = '', disabled, type = 'button', ...rest },
  ref,
) {
  const local = useRef<HTMLButtonElement>(null);
  useImperativeHandle(ref, () => local.current as HTMLButtonElement);
  const magnetic = variant === 'primary' && size !== 'sm';
  useMagnetic(local, magnetic);
  const inProgress = typeof progress === 'number';
  const pct = inProgress ? Math.round(Math.max(0, Math.min(1, progress)) * 100) : 0;
  const shownIcon = done ? <DrawnCheck /> : loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : icon;
  const radius = pill ? 'rounded-full' : 'rounded-[var(--nest,999px)]';
  return (
    <button
      ref={local}
      type={type}
      disabled={disabled || loading || inProgress}
      data-done={done ? '' : undefined}
      data-progress={inProgress ? '' : undefined}
      aria-busy={loading || inProgress || undefined}
      className={`btn inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-medium transition-[transform,translate,scale,opacity,background-color,filter,box-shadow] duration-[260ms] ease-[var(--ease-spring)] active:scale-[0.95] disabled:opacity-50 ${magnetic ? 'btn-magnetic' : ''} ${done || inProgress ? 'relative' : ''} ${VARIANTS[variant]} ${SIZES[size]} ${radius} ${className}`}
      {...rest}
    >
      <span className="btn-label inline-flex min-w-0 items-center justify-center [gap:inherit]">
        {shownIcon && <SwapIcon swapKey={done ? 'done' : loading ? 'loading' : undefined}>{shownIcon}</SwapIcon>}
        {done && doneLabel ? (
          <span key="done" className="ss-swap-in">
            {doneLabel}
          </span>
        ) : (
          children
        )}
      </span>
      {done && <span key="pulse" className="btn-pulse" aria-hidden />}
      {inProgress && (
        <span className="btn-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Fortschritt">
          <span className="btn-bar-fill" style={{ width: `${pct}%` }} />
        </span>
      )}
    </button>
  );
});

export const IconButton = forwardRef<HTMLButtonElement, ButtonProps & { label: string }>(function IconButton(
  { label, className = '', size = 'md', variant = 'ghost', children, ...rest },
  ref,
) {
  // Runde Symbolknöpfe behalten ihre Kreisform (eigener Radius)
  const dim = size === 'sm' ? 'size-9' : size === 'lg' ? 'size-12' : 'size-11';
  // Fitts: auf Touch-Geräten eine unsichtbar größere Trefferfläche (mind. 44 px), ohne das Layout zu ändern.
  // Bereits positionierte Knöpfe (absolute/fixed/sticky) dienen selbst als Bezug.
  const positioned = /(^|\s)!?(absolute|fixed|sticky)(\s|$)/.test(className);
  const hit = size === 'lg' ? '' : `hit-slop ${positioned ? '' : 'relative'}`;
  return (
    <Button ref={ref} aria-label={label} title={label} variant={variant} pill className={`!px-0 ${dim} ${hit} ${className}`} {...rest}>
      {isValidElement(children) ? <SwapIcon>{children}</SwapIcon> : children}
    </Button>
  );
});
