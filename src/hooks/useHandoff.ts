import { useRef } from 'react';

/**
 * Skelett-Übergabe: Liefert die Klasse `handoff-in`, sobald nach einer Ladephase
 * (Skelett sichtbar) echte Inhalte erscheinen. Der Schimmer läuft dann einmal
 * über den Inhalt und deckt ihn auf – kein harter Austausch.
 * Kam der Inhalt sofort (ohne Skelett), passiert nichts: oft Benutztes bleibt ruhig.
 */
export function useHandoff(loading: boolean): string {
  const was = useRef(loading);
  if (loading) was.current = true;
  return !loading && was.current ? 'handoff-in' : '';
}
