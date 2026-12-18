import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, animate, motion, useDragControls, useReducedMotion, type DragControls, type PanInfo } from 'motion/react';
import { X } from 'lucide-react';
import { useIsMobile } from '../../hooks/useMediaQuery';
import { IconButton } from './Button';
import { PresenceContainer } from './PresenceDiv';
import { prefersReducedMotion, spring } from '../../lib/motion';
import { returnRect, takeOrigin, veilBackground, type Origin } from '../../lib/origin';

const GROW_EASE = [0.2, 0.9, 0.1, 1] as const;

/** Zuschnitt eines Fensters (Größe p) auf ein mittig liegendes Rechteck der Größe o */
function insetFor(p: DOMRect, o: DOMRect, radius: number) {
  const ix = Math.max(0, (p.width - o.width) / 2);
  const iy = Math.max(0, (p.height - o.height) / 2);
  return `inset(${iy.toFixed(1)}px ${ix.toFixed(1)}px ${iy.toFixed(1)}px ${ix.toFixed(1)}px round ${radius.toFixed(1)}px)`;
}

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

/**
 * Dialog: auf dem Smartphone ein Bottom Sheet (nach unten wischen zum
 * Schließen), ab Tablet ein zentriertes Glasfenster.
 */
export function Modal({ open, onClose, title, description, children, footer, wide }: Props) {
  const mobile = useIsMobile();
  const reduce = useReducedMotion();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);
  const dragControls = useDragControls();
  const veilRef = useRef<HTMLDivElement>(null);

  // Tablet/Desktop: Das Fenster wächst aus dem angetippten Knopf heraus und
  // schrumpft beim Schließen dorthin zurück (gleiches Element, kein Austausch).
  const wasOpen = useRef(false);
  const origin = useRef<Origin | null>(null);
  if (open && !wasOpen.current) origin.current = mobile || reduce || prefersReducedMotion() ? null : takeOrigin();
  wasOpen.current = open;
  const grow = !!origin.current;

  useLayoutEffect(() => {
    const el = panelRef.current;
    const o = origin.current;
    if (!open || !el || !o) return;
    const p = el.getBoundingClientRect();
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 28;
    const dx = o.rect.left + o.rect.width / 2 - (p.left + p.width / 2);
    const dy = o.rect.top + o.rect.height / 2 - (p.top + p.height / 2);
    const from = insetFor(p, o.rect, o.radius);
    // sofort (vor dem ersten Bild) auf den Knopf setzen, dann aufspannen
    el.style.transform = `translateX(${dx}px) translateY(${dy}px)`;
    el.style.clipPath = from;
    animate(el, { x: [dx, 0], y: [dy, 0], clipPath: [from, `inset(0px 0px 0px 0px round ${radius}px)`] }, { duration: 0.5, ease: GROW_EASE });
    if (veilRef.current) animate(veilRef.current, { opacity: [1, 0] }, { duration: 0.28, delay: 0.1, ease: 'easeOut' });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    restoreFocus.current = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
      if (e.key === 'Tab' && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Anfangsfokus setzen – aber niemals einen Fokus „stehlen“, den die Person
    // schon selbst in ein Feld des Dialogs gesetzt hat (sonst landet Getipptes
    // im falschen Feld).
    const focusInitial = () => {
      const panel = panelRef.current;
      if (!panel) return;
      const active = document.activeElement;
      if (active && active !== panel && panel.contains(active)) return;
      const target = panel.querySelector<HTMLElement>('[data-autofocus]') ?? panel;
      target.focus({ preventScroll: true });
    };
    focusInitial();
    const t = setTimeout(focusInitial, 60);
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      restoreFocus.current?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 600) onClose();
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <PresenceContainer className="fixed inset-0 z-[60] flex items-end justify-center md:items-center md:p-6">
          <motion.div
            className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-[10px] backdrop-saturate-150"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className={`glass mat-float nest-sheet relative flex max-h-[92dvh] w-full flex-col outline-none ${
              mobile ? 'rounded-t-[var(--r-sheet)] pb-[env(safe-area-inset-bottom)]' : `rounded-[var(--r-sheet)] ${wide ? 'max-w-3xl' : 'max-w-lg'}`
            }`}
            initial={grow ? { opacity: 1 } : mobile ? { y: '100%' } : { opacity: 0, scale: 0.9, y: 28 }}
            animate={grow ? { opacity: 1 } : mobile ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
            variants={{
              shrink: () => {
                const el = panelRef.current;
                const back = returnRect(origin.current);
                if (!el || !back || !origin.current) return { opacity: 0, scale: 0.95, transition: { duration: 0.2 } };
                const p = el.getBoundingClientRect();
                const dx = back.left + back.width / 2 - (p.left + p.width / 2);
                const dy = back.top + back.height / 2 - (p.top + p.height / 2);
                if (veilRef.current) animate(veilRef.current, { opacity: [0, 1] }, { duration: 0.18, delay: 0.12 });
                return { x: dx, y: dy, clipPath: insetFor(p, back, origin.current.radius), transition: { duration: 0.36, ease: [0.4, 0, 0.2, 1] } };
              },
            }}
            exit={grow ? 'shrink' : mobile ? { y: '100%', transition: { duration: 0.28, ease: [0.4, 0, 1, 1] } } : { opacity: 0, scale: 0.95, y: 10, transition: { duration: 0.2 } }}
            transition={reduce ? { duration: 0 } : mobile ? spring.page : spring.moment}
            data-grow={grow ? 'origin' : undefined}
            drag={mobile ? 'y' : false}
            dragConstraints={{ top: 0, bottom: 0 }}
            // Gummiband: nach oben spürbarer Widerstand statt hartem Anschlag
            dragElastic={{ top: 0.08, bottom: 0.6 }}
            dragListener={false}
            dragControls={dragControls}
            onDragEnd={onDragEnd}
          >
            {grow && origin.current?.paint && <div ref={veilRef} aria-hidden className="pointer-events-none absolute inset-0 z-20 rounded-[inherit]" style={veilBackground(origin.current.paint)} />}
            {mobile && <SheetHandle controls={dragControls} />}
            <header className="flex items-start gap-3 px-5 pt-4 md:px-6 md:pt-6">
              <div className="min-w-0 flex-1">
                <h2 id={titleId} className="title text-[19px]">
                  {title}
                </h2>
                {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
              </div>
              {/* Kreis teilt den Mittelpunkt mit der Rundung der Dialogecke (32 px) */}
              <IconButton label="Schließen" size="sm" onClick={onClose} className="-mr-1.5 -mt-0.5 md:-mr-2.5 md:-mt-2.5">
                <X className="size-5" />
              </IconButton>
            </header>
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 md:px-6">{children}</div>
            {footer && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3 md:px-6 md:py-4">{footer}</footer>}
          </motion.div>
        </PresenceContainer>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function SheetHandle({ controls }: { controls: DragControls }) {
  return (
    <div className="flex cursor-grab touch-none justify-center pb-1 pt-2.5" aria-hidden onPointerDown={(e) => controls.start(e)}>
      <span className="h-1.5 w-10 rounded-full bg-[var(--ss-track)]" />
    </div>
  );
}
