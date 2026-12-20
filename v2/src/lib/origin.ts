/**
 * „Dasselbe Element klappt auf, statt ausgetauscht zu werden.“
 *
 * Merkt sich, welches Bedienelement zuletzt angetippt wurde (Ort, Rundung,
 * Farbe). Ebenen wie die Fokus-Ansicht oder Dialoge wachsen dann genau aus
 * diesem Element heraus und schrumpfen beim Schließen wieder hinein – der
 * Blick bleibt auf dem Bildschirm, nichts springt.
 */
export interface Origin {
  el: HTMLElement;
  rect: DOMRect;
  radius: number;
  /** Hintergrund des Elements (Farbe oder Verlauf) – null, wenn durchsichtig */
  paint: string | null;
  at: number;
}

let last: Origin | null = null;
let installed = false;

const SELECTOR = 'button, a[href], [role="button"], [role="link"], [data-origin]';

function paintOf(cs: CSSStyleDeclaration): string | null {
  if (cs.backgroundImage && cs.backgroundImage !== 'none') return cs.background;
  const c = cs.backgroundColor;
  if (!c || c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c)) return null;
  return c;
}

export function snapshot(el: HTMLElement): Origin {
  const cs = getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  // „rounded-full“ liefert riesige Radien – auf die halbe Höhe begrenzen, sonst wird der Zuschnitt zum Kreis
  const radius = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, rect.height / 2, rect.width / 2);
  return { el, rect, radius, paint: paintOf(cs), at: performance.now() };
}

/** Einmal beim Start: jede Berührung/jeder Klick merkt sich sein Element. */
export function installOriginTracking() {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  const remember = (e: Event) => {
    const t = (e.target as Element | null)?.closest?.(SELECTOR) as HTMLElement | null;
    if (t) last = snapshot(t);
  };
  // pointerdown: Finger/Maus; click: auch Tastatur (Enter/Leertaste)
  document.addEventListener('pointerdown', remember, true);
  document.addEventListener('click', remember, true);
}

/** Zuletzt angetipptes Element – nur wenn es gerade eben war (sonst: kein Ursprung). */
export function takeOrigin(maxAgeMs = 1500): Origin | null {
  if (!last || performance.now() - last.at > maxAgeMs) return null;
  // Ort neu messen (das Element kann sich seit dem Antippen bewegt haben)
  return last.el.isConnected ? { ...snapshot(last.el), paint: last.paint } : last;
}

/** Wohin eine Ebene beim Schließen zurückschrumpft: dasselbe Element, falls es noch sichtbar ist. */
export function returnRect(o: Origin | null): DOMRect | null {
  if (!o || !o.el.isConnected) return null;
  const r = o.el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return null;
  if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) return null;
  return r;
}

/** clip-path, der eine Vollbild-Ebene auf das Rechteck r zuschneidet */
export function clipTo(r: DOMRect | { top: number; left: number; right: number; bottom: number }, radius: number, w = window.innerWidth, h = window.innerHeight): string {
  const top = Math.max(0, r.top);
  const left = Math.max(0, r.left);
  const right = Math.max(0, w - r.right);
  const bottom = Math.max(0, h - r.bottom);
  return `inset(${top.toFixed(1)}px ${right.toFixed(1)}px ${bottom.toFixed(1)}px ${left.toFixed(1)}px round ${radius.toFixed(1)}px)`;
}

/** Deckende Fläche in der Farbe des Ursprungs (durchscheinende Knöpfe bekommen einen festen Grund) */
export function veilBackground(paint: string): { background: string } {
  if (/gradient\(/.test(paint)) return { background: paint };
  return { background: `linear-gradient(${paint}, ${paint}), var(--ss-surface, #1a1937)` };
}

export const CLIP_FULL = 'inset(0px 0px 0px 0px round 0px)';
