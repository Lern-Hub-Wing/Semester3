import { useCallback, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CircleAlert, Info, X } from 'lucide-react';
import { DrawCheck } from './DrawCheck';
import { useToasts, type Toast } from '../../store/toast';
import { spring } from '../../lib/motion';

const GAP = 8;

/**
 * Rückmeldungen am unteren Rand (über der mobilen Navigation).
 * Mehrere Meldungen liegen als Stapel übereinander (die neueste vorne);
 * Darüberfahren, Fokussieren oder Antippen fächert den Stapel auf.
 */
export function Toasts() {
  const { toasts, dismiss } = useToasts();
  const [expanded, setExpanded] = useState(false);
  const [heights, setHeights] = useState<Record<number, number>>({});
  const measure = useCallback((id: number, h: number) => setHeights((m) => (m[id] === h ? m : { ...m, [id]: h })), []);

  // neueste zuerst
  const order = [...toasts].reverse();
  const open = expanded && order.length > 1;
  const front = heights[order[0]?.id ?? -1] ?? 56;
  const total = order.reduce((sum, t, i) => sum + (heights[t.id] ?? 56) + (i ? GAP : 0), 0);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar-height)+var(--tabbar-gap)+12px)] z-[80] flex justify-center px-4 md:bottom-6"
      aria-live="polite"
      role="status"
    >
      <div
        className="relative w-full max-w-md transition-[height] duration-300"
        style={{ height: order.length ? (open ? total : front + Math.min(order.length - 1, 2) * 10) : 0 }}
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => setExpanded(false)}
        onFocus={() => setExpanded(true)}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setExpanded(false)}
        data-testid="toast-stack"
        data-expanded={open || undefined}
      >
        <AnimatePresence initial={false}>
          {order.map((t, i) => {
            const offset = open ? order.slice(0, i).reduce((s, x) => s + (heights[x.id] ?? 56) + GAP, 0) : i * 10;
            return (
              <ToastCard
                key={t.id}
                toast={t}
                index={i}
                y={-offset}
                stacked={!open && i > 0}
                hidden={!open && i > 2}
                onMeasure={measure}
                onDismiss={() => dismiss(t.id)}
                onTapStack={() => order.length > 1 && setExpanded((v) => !v)}
              />
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}

function ToastCard({
  toast: t,
  index,
  y,
  stacked,
  hidden,
  onMeasure,
  onDismiss,
  onTapStack,
}: {
  toast: Toast;
  index: number;
  y: number;
  stacked: boolean;
  hidden: boolean;
  onMeasure: (id: number, h: number) => void;
  onDismiss: () => void;
  onTapStack: () => void;
}) {
  return (
    <motion.div
      ref={(el) => {
        if (el) onMeasure(t.id, el.offsetHeight);
      }}
      initial={{ opacity: 0, y: 28, scale: 0.86 }}
      animate={{ opacity: hidden ? 0 : 1, y, scale: stacked ? 1 - index * 0.05 : 1 }}
      exit={{ opacity: 0, y: y + 10, scale: 0.94, transition: { duration: 0.2 } }}
      transition={spring.moment}
      style={{ zIndex: 100 - index, transformOrigin: '50% 100%' }}
      className={`glass mat-float absolute inset-x-0 bottom-0 flex items-center gap-3 rounded-[var(--r-card)] px-4 py-3 text-sm ${hidden ? 'pointer-events-none' : 'pointer-events-auto'}`}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        onTapStack();
      }}
      aria-hidden={stacked || undefined}
      data-testid="toast"
    >
      {/* hintere Karten zeigen nur ihre Kante – Inhalt erst beim Auffächern */}
      <motion.div className="flex min-w-0 flex-1 items-center gap-3" animate={{ opacity: stacked ? 0 : 1 }} transition={{ duration: 0.18 }}>
        {t.kind === 'success' ? (
          <DrawCheck className="size-5 shrink-0 text-success" />
        ) : t.kind === 'error' ? (
          <CircleAlert className="size-5 shrink-0 text-danger" aria-hidden />
        ) : (
          <Info className="size-5 shrink-0 text-accent" aria-hidden />
        )}
        <span className="min-w-0 flex-1">{t.message}</span>
        {t.action && (
          <button
            type="button"
            data-testid="toast-action"
            tabIndex={stacked ? -1 : undefined}
            className="shrink-0 rounded-[var(--nest)] px-2.5 py-1.5 font-semibold text-accent hover:bg-[color-mix(in_srgb,var(--ss-text)_6%,transparent)]"
            onClick={() => {
              t.action!.run();
              onDismiss();
            }}
          >
            {t.action.label}
          </button>
        )}
        <button type="button" aria-label="Meldung schließen" tabIndex={stacked ? -1 : undefined} onClick={onDismiss} className="-mr-1.5 grid size-9 shrink-0 place-items-center rounded-full text-muted hover:text-ink">
          <X className="size-4" />
        </button>
      </motion.div>
    </motion.div>
  );
}
