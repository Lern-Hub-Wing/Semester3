/**
 * Verschachtelte Ecken („concentric border radius“).
 *
 * Sitzt eine gerundete Fläche in der Ecke einer anderen gerundeten Fläche,
 * wirkt sie nur dann sauber, wenn beide Rundungen denselben Mittelpunkt
 * haben. Sonst ist der Spalt an der Seite 4 px, in der Ecke aber fast 6 px.
 *
 *  1. Mittelpunkt teilen:  innen = außen − Innenabstand
 *  2. Rand mitzählen:      innen = außen − Rand − Innenabstand
 *  3. Ausnahme bei viel Abstand: nie unter die Hälfte des äußeren Radius
 *     gehen; ab dem 1,5-fachen Abstand langsam zum eigenen Radius des
 *     inneren Elements zurück, ab dem doppelten ganz.
 *
 * Dieselbe Regel steht als CSS-Variable `--nest` in styles/index.css
 * (Abschnitt „Verschachtelte Ecken“): Flächen setzen sie für ihren Inhalt,
 * Knöpfe, Felder und innere Flächen übernehmen sie.
 */
export function concentricRadius(outer: number, padding: number, border = 0, own = outer): number {
  if (outer <= 0) return Math.max(0, own);
  const gap = Math.max(0, padding + border);
  const half = outer / 2;
  const concentric = Math.max(outer - gap, half);
  if (gap <= 1.5 * outer) return round(concentric);
  if (gap >= 2 * outer) return round(own);
  const t = (gap - 1.5 * outer) / (0.5 * outer);
  return round(half + (own - half) * t);
}

const round = (n: number) => Math.round(n * 2) / 2;

/** Die Rundungen der App – jede innere Stufe ergibt sich aus der äußeren. */
export const RADIUS = {
  /** Karten auf der Seite */
  card: 24,
  /** Alles, was in einer Kartenecke sitzt (Innenabstand 12–36 px) */
  cardInner: concentricRadius(24, 16),
  /** Eine Stufe tiefer: in einer inneren Fläche mit 8–18 px Abstand */
  cardInner2: concentricRadius(concentricRadius(24, 16), 10),
  /** Dialoge und Sheets */
  sheet: 32,
  sheetInner: concentricRadius(32, 20),
  /** Menüs und Popover (6 px Innenabstand) */
  popover: 18,
  popoverInner: concentricRadius(18, 6),
} as const;
