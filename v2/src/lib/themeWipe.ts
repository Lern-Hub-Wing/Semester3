/**
 * Hell/Dunkel-Wechsel breitet sich vom angetippten Schalter aus wie Tinte
 * (View Transitions). Ohne Unterstützung oder bei reduzierter Bewegung:
 * sofortiger Wechsel.
 */
import { flushSync } from 'react-dom';
import { prefersReducedMotion } from './motion';
import { takeOrigin } from './origin';

type VT = { ready: Promise<void>; finished: Promise<void> };
type DocVT = Document & { startViewTransition?: (cb: () => void) => VT };

function darkFor(theme: string): boolean {
  return theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
}

export function themeWipe(theme: 'system' | 'light' | 'dark', apply: () => void) {
  const doc = document as DocVT;
  const root = document.documentElement;
  const changes = darkFor(theme) !== root.classList.contains('dark');
  if (!changes || !doc.startViewTransition || prefersReducedMotion()) {
    apply();
    return;
  }
  const o = takeOrigin(2000);
  const x = o ? o.rect.left + o.rect.width / 2 : window.innerWidth / 2;
  const y = o ? o.rect.top + o.rect.height / 2 : 0;
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  root.classList.add('theme-wipe');
  let vt: VT;
  try {
    vt = doc.startViewTransition(() => {
      flushSync(apply);
      // Klasse sofort setzen (der Effekt in useAppearance zieht gleich nach)
      root.classList.toggle('dark', darkFor(theme));
      root.dataset.theme = darkFor(theme) ? 'dark' : 'light';
    });
  } catch {
    root.classList.remove('theme-wipe');
    apply();
    return;
  }
  vt.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 680, easing: 'cubic-bezier(0.3, 0.8, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    })
    .catch(() => {});
  vt.finished.finally(() => root.classList.remove('theme-wipe')).catch(() => {});
}
