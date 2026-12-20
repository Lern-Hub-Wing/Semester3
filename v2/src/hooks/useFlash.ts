import { useEffect, useRef, useState } from 'react';

/**
 * Kurzer Erfolgsmoment: wird `true`, sobald sich `stamp` auf einen neuen,
 * nicht leeren Wert ändert, und fällt nach `ms` wieder zurück.
 * Für Knöpfe, die nach einer Aktion kurz „Gespeichert“ zeigen.
 */
export function useFlash(stamp: unknown, ms = 1800): boolean {
  const [on, setOn] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (stamp === null || stamp === undefined || stamp === false) return;
    setOn(true);
    const t = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(t);
  }, [stamp, ms]);
  return on;
}
