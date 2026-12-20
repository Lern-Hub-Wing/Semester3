import { describe, expect, it } from 'vitest';
import { concentricRadius, RADIUS } from '../lib/radius';

describe('Verschachtelte Ecken', () => {
  it('Schritt 1: gleicher Mittelpunkt – außen minus Innenabstand', () => {
    expect(concentricRadius(12, 4)).toBe(8);
    expect(concentricRadius(24, 8)).toBe(16);
  });

  it('Schritt 2: der Rand zählt mit', () => {
    expect(concentricRadius(12, 4, 1)).toBe(7);
  });

  it('Schritt 3: nie unter die Hälfte des äußeren Radius', () => {
    expect(concentricRadius(12, 11, 1)).toBe(6);
    expect(concentricRadius(24, 16)).toBe(12);
    expect(concentricRadius(24, 36)).toBe(12);
  });

  it('Schritt 3: bei sehr viel Abstand zurück zum eigenen Radius', () => {
    // ab 1,5 × Radius gleitet es zurück, ab 2 × Radius ist es ganz der eigene
    expect(concentricRadius(12, 21, 0, 12)).toBe(9);
    expect(concentricRadius(12, 24, 0, 12)).toBe(12);
    expect(concentricRadius(12, 40, 0, 20)).toBe(20);
  });

  it('die Stufen der App passen ineinander', () => {
    expect(RADIUS.cardInner).toBe(12);
    expect(RADIUS.cardInner2).toBe(6);
    expect(RADIUS.sheetInner).toBe(16);
    expect(RADIUS.popoverInner).toBe(12);
  });
});
