import { useState, type ReactNode } from 'react';
import { motion, type Variants } from 'motion/react';
import { CLIP_FULL, clipTo, returnRect, takeOrigin, veilBackground, type Origin } from '../../lib/origin';
import { prefersReducedMotion } from '../../lib/motion';

/** Betonte Verzögerung: schnell los, weich am Ziel (wie ein Element, das sich aufspannt) */
const OPEN_EASE = [0.2, 0.9, 0.1, 1] as const;
const CLOSE_EASE = [0.4, 0, 0.2, 1] as const;

/**
 * Vollbild-Ebene, die aus dem angetippten Element herauswächst
 * („Same object expands“): Der Fokus-Knopf spannt sich zur Fokus-Ansicht auf,
 * beim Schließen schrumpft sie zurück in genau diesen Knopf. Der Rest der
 * Seite wird dabei abgedunkelt (Fokus inszenieren).
 *
 * Ohne frisch angetippten Ursprung (Tastenkürzel, Direktaufruf) oder bei
 * reduzierter Bewegung: ruhiges Einblenden.
 */
export function ExpandLayer({ children, className = '', testId }: { children: ReactNode; className?: string; testId?: string }) {
  const [reduce] = useState(prefersReducedMotion);
  const [origin] = useState<Origin | null>(() => (reduce ? null : takeOrigin()));
  const cx = origin ? origin.rect.left + origin.rect.width / 2 : 0;
  const cy = origin ? origin.rect.top + origin.rect.height / 2 : 0;

  const layer: Variants = {
    from: origin ? { clipPath: clipTo(origin.rect, origin.radius), opacity: 1 } : { opacity: 0, scale: reduce ? 1 : 1.03 },
    open: { clipPath: CLIP_FULL, opacity: 1, scale: 1, transition: origin ? { duration: 0.56, ease: OPEN_EASE } : { duration: reduce ? 0.15 : 0.32, ease: OPEN_EASE } },
    close: () => {
      const r = reduce ? null : returnRect(origin);
      if (r && origin) return { clipPath: clipTo(r, origin.radius), transition: { duration: 0.42, ease: CLOSE_EASE } };
      return { opacity: 0, scale: reduce ? 1 : 1.02, transition: { duration: 0.22 } };
    },
  };
  // Inhalt zoomt leicht mit – vom Ursprung aus
  const content: Variants = {
    from: { scale: origin ? 0.9 : 1 },
    open: { scale: 1, transition: { duration: 0.56, ease: OPEN_EASE } },
    close: () => (returnRect(origin) ? { scale: 0.92, transition: { duration: 0.42, ease: CLOSE_EASE } } : { scale: 1 }),
  };
  // Die Farbe des Knopfes liegt anfangs über der Ansicht und löst sich auf
  const veil: Variants = {
    from: { opacity: 1 },
    open: { opacity: 0, transition: { duration: 0.3, delay: 0.12, ease: 'easeOut' } },
    close: () => (returnRect(origin) ? { opacity: 1, transition: { duration: 0.2, delay: 0.16 } } : { opacity: 0 }),
  };

  return (
    <>
      <motion.div
        aria-hidden
        className="fixed inset-0 z-[49] bg-black/45"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { duration: 0.4 } }}
        exit={{ opacity: 0, transition: { duration: 0.36 } }}
        data-testid="expand-dim"
      />
      <motion.div
        className={`fixed inset-0 z-50 overflow-hidden ${className}`}
        variants={layer}
        initial="from"
        animate="open"
        exit="close"
        data-testid={testId}
        data-expand={origin ? 'origin' : 'fade'}
      >
        <motion.div className="h-full w-full" variants={content} style={{ transformOrigin: origin ? `${cx}px ${cy}px` : '50% 50%' }}>
          {children}
        </motion.div>
        {origin?.paint && <motion.div aria-hidden className="pointer-events-none absolute inset-0 z-10" style={veilBackground(origin.paint)} variants={veil} />}
      </motion.div>
    </>
  );
}
