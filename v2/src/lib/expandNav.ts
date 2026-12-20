/**
 * Karte → Seite: Die angetippte Karte spannt sich über den Inhaltsbereich auf,
 * dann erscheint darunter die Zielseite („Same object expands“ statt eines
 * harten Seitenwechsels). Die Reaktion beginnt sofort; navigiert wird, sobald
 * die Fläche den Bereich bedeckt.
 */
import { navigate, preloadRoute } from './router';
import { prefersReducedMotion } from './motion';

const OPEN = 'cubic-bezier(0.2, 0.9, 0.1, 1)';
let busy = false;

function contentArea(): { left: number; top: number; right: number; bottom: number } {
  // Bereich rechts der Seitenleiste (Handy: ganze Breite)
  const aside = document.querySelector('aside');
  const left = aside && aside.getBoundingClientRect().width > 0 ? aside.getBoundingClientRect().right : 0;
  return { left, top: 0, right: window.innerWidth, bottom: window.innerHeight };
}

/** Sichtbare Oberfläche: das Element selbst oder die nächste Karte/Fläche darüber */
function surfaceOf(el: HTMLElement): HTMLElement {
  for (let a: HTMLElement | null = el; a && a !== document.body; a = a.parentElement) {
    const cs = getComputedStyle(a);
    const bg = cs.backgroundColor;
    const painted = (cs.backgroundImage && cs.backgroundImage !== 'none') || (bg && bg !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(bg));
    if (painted || a.classList.contains('card') || a.classList.contains('glass')) return a;
  }
  return el;
}

export function expandNavigate(from: HTMLElement | null, to: string) {
  if (!from || busy || prefersReducedMotion() || typeof from.animate !== 'function') {
    navigate(to);
    return;
  }
  const r = from.getBoundingClientRect();
  if (r.width < 8 || r.height < 8) {
    navigate(to);
    return;
  }
  busy = true;
  preloadRoute(to);
  const cs = getComputedStyle(from);
  const radius = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, r.height / 2);
  const area = contentArea();
  const w = area.right - area.left;
  const h = area.bottom - area.top;

  // Gleiche Oberfläche wie die Karte (Klassen + Tönung), aber ohne Inhalt
  const veil = surfaceOf(from).cloneNode(false) as HTMLElement;
  veil.removeAttribute('id');
  veil.removeAttribute('data-testid');
  veil.removeAttribute('aria-labelledby');
  veil.setAttribute('aria-hidden', 'true');
  veil.setAttribute('data-expand-veil', '');
  Object.assign(veil.style, {
    position: 'fixed',
    left: `${area.left}px`,
    top: `${area.top}px`,
    width: `${w}px`,
    height: `${h}px`,
    margin: '0',
    // unter der Tab-Leiste (z-40), über Seitenleiste und Inhalt
    zIndex: '35',
    pointerEvents: 'none',
    borderRadius: '0px',
    transform: 'none',
  });
  const inset = (top: number, right: number, bottom: number, left: number, rad: number) => `inset(${top}px ${right}px ${bottom}px ${left}px round ${rad}px)`;
  const start = inset(r.top - area.top, area.right - r.right, area.bottom - r.bottom, r.left - area.left, radius);
  const end = inset(0, 0, 0, 0, 0);
  veil.style.clipPath = start;
  document.body.appendChild(veil);

  const grow = veil.animate([{ clipPath: start, opacity: 0.7 }, { clipPath: end, opacity: 1 }], { duration: 420, easing: OPEN, fill: 'forwards' });
  // Ab etwa 60 % der Bewegung liegt die Fläche fast überall – dann darunter wechseln
  let switched = false;
  const swap = () => {
    if (switched) return;
    switched = true;
    navigate(to);
  };
  const navTimer = setTimeout(swap, 250);
  const done = () => {
    clearTimeout(navTimer);
    swap();
    // Zielseite liegt darunter – Fläche löst sich auf
    requestAnimationFrame(() => {
      const fade = veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'forwards' });
      fade.onfinish = () => {
        veil.remove();
        busy = false;
      };
    });
  };
  grow.onfinish = done;
  grow.oncancel = () => {
    clearTimeout(navTimer);
    veil.remove();
    busy = false;
    swap();
  };
  // Sicherheitsnetz (z. B. Tab im Hintergrund: Animationen pausieren)
  setTimeout(() => {
    if (veil.isConnected && busy) {
      veil.remove();
      busy = false;
      swap();
    }
  }, 1500);
}
