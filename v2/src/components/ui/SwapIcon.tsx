import { isValidElement, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

/** Schlüssel eines Symbols: Lucide-Symbole tragen ihren Namen als displayName. */
export function iconKey(node: ReactNode): string {
  if (!isValidElement(node)) return String(node ?? '');
  const t = node.type as { displayName?: string; name?: string } | string;
  return typeof t === 'string' ? t : t.displayName || t.name || 'icon';
}

/**
 * Wechselt ein Symbol nicht hart, sondern überblendet mit Skalierung und
 * Unschärfe – das wirkt wie eine Verwandlung statt wie ein Flackern
 * (Kopieren → Haken, Abspielen → Pause, Auge → durchgestrichenes Auge).
 * Ohne `swapKey` wird der Schlüssel aus dem Symbol selbst gebildet.
 */
export function SwapIcon({ children, swapKey, className = '' }: { children: ReactNode; swapKey?: string; className?: string }) {
  const reduce = useReducedMotion();
  const key = swapKey ?? iconKey(children);
  if (reduce) return <span className={`inline-grid place-items-center ${className}`}>{children}</span>;
  return (
    <span className={`inline-grid place-items-center ${className}`}>
      <AnimatePresence initial={false}>
        <motion.span
          key={key}
          className="col-start-1 row-start-1 inline-grid place-items-center"
          initial={{ opacity: 0, scale: 0.4, filter: 'blur(4px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, scale: 0.4, filter: 'blur(4px)' }}
          transition={{ type: 'spring', stiffness: 520, damping: 34, mass: 0.6 }}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
