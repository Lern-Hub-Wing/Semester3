import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence } from 'motion/react';
import { PresenceDiv } from './PresenceDiv';
import { EllipsisVertical } from 'lucide-react';
import { IconButton } from './Button';
import { haptic } from '../../lib/haptics';
import { spring } from '../../lib/motion';

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  hidden?: boolean;
}

/** Kompaktes Aktionsmenü (⋮) mit Tastaturbedienung. */
export function Menu({ items, label = 'Weitere Aktionen', align = 'right' }: { items: MenuItem[]; label?: string; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const visible = items.filter((i) => !i.hidden);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const btns = [...(root.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
        const idx = btns.indexOf(document.activeElement as HTMLButtonElement);
        const next = e.key === 'ArrowDown' ? (idx + 1) % btns.length : (idx - 1 + btns.length) % btns.length;
        btns[next]?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    setTimeout(() => root.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus(), 30);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative" onClick={(e) => e.stopPropagation()}>
      <IconButton label={label} size="sm" aria-haspopup="menu" aria-expanded={open} onClick={() => {
          if (!open) haptic('tap');
          setOpen((o) => !o);
        }}>
        <EllipsisVertical className="size-[18px]" />
      </IconButton>
      <AnimatePresence>
        {open && (
          <PresenceDiv
            role="menu"
            // Wächst aus dem Knopf heraus, der es geöffnet hat (Ursprung = Knopfmitte)
            initial={{ opacity: 0, scale: 0.5, filter: 'blur(3px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.6, filter: 'blur(2px)', transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }}
            transition={spring.comp}
            style={{ transformOrigin: align === 'right' ? 'calc(100% - 18px) -22px' : '18px -22px' }}
            className={`glass glass-strong nest-pop absolute top-10 z-50 min-w-[210px] rounded-[var(--r-pop)] p-1.5 ${align === 'right' ? 'right-0' : 'left-0'}`}
          >
            {visible.map((item, i) => (
              <Fragment key={item.label}>
              {/* Zerstörende Aktionen stehen abgesetzt am Ende, mit Trennlinie */}
              {item.danger && i > 0 && !visible[i - 1]!.danger && <span role="separator" className="mx-2 my-1 block h-px bg-[var(--ss-edge)]" />}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={`flex w-full items-center gap-2.5 rounded-[var(--nest)] px-3 py-2.5 text-left text-sm transition-colors hover:bg-[color-mix(in_srgb,var(--ss-text)_6%,transparent)] focus-visible:bg-[color-mix(in_srgb,var(--ss-text)_6%,transparent)] ${
                  item.danger ? 'text-danger' : 'text-ink'
                }`}
              >
                <span className={`${item.danger ? 'text-danger' : 'text-muted'} [&>svg]:size-4`}>{item.icon}</span>
                {item.label}
              </button>
              </Fragment>
            ))}
          </PresenceDiv>
        )}
      </AnimatePresence>
    </div>
  );
}
