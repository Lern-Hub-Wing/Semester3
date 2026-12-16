import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, type ButtonProps } from './Button';
import { haptic } from '../../lib/haptics';

/**
 * Gedrückt halten zum Bestätigen (für Aktionen, die sich nicht rückgängig machen lassen).
 * Während des Haltens füllt sich der Knopf von links; wer zu früh loslässt,
 * sieht die Füllung zurücklaufen – es passiert nichts.
 * Tastatur: Leertaste oder Enter gedrückt halten. Bildschirmleser (Klick ohne Zeiger)
 * bestätigen direkt, weil sie ohnehin schon im Bestätigungsdialog stehen.
 */
export function HoldButton({
  onConfirm,
  ms = 900,
  variant = 'danger',
  children,
  className = '',
  disabled,
  loading,
  ...rest
}: Omit<ButtonProps, 'onClick'> & { onConfirm: () => void; ms?: number; children: ReactNode }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const lastInput = useRef(0);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const start = () => {
    if (disabled || loading || timer.current !== undefined) return;
    lastInput.current = Date.now();
    setHolding(true);
    haptic('tap');
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      setHolding(false);
      haptic('success');
      onConfirm();
    }, ms);
  };
  const stop = () => {
    lastInput.current = Date.now();
    if (timer.current === undefined) return;
    window.clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
  };

  return (
    <Button
      variant={variant}
      disabled={disabled}
      loading={loading}
      title="Gedrückt halten zum Bestätigen"
      aria-description="Gedrückt halten zum Bestätigen"
      data-holding={holding ? '' : undefined}
      className={`hold-btn relative overflow-hidden touch-none ${className}`}
      style={{ '--hold-ms': `${ms}ms` } as React.CSSProperties}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        start();
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        e.preventDefault();
        if (!e.repeat) start();
      }}
      onKeyUp={(e) => {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        e.preventDefault();
        stop();
      }}
      onClick={(e) => {
        // Nur ein „virtueller“ Klick (Bildschirmleser, Schaltersteuerung) ohne Zeiger/Taste bestätigt sofort
        if (e.detail === 0 && Date.now() - lastInput.current > 600) onConfirm();
      }}
      {...rest}
    >
      {children}
    </Button>
  );
}
