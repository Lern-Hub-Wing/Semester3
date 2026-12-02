// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useNow } from '../hooks/useNow';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => vi.useRealTimers());

describe('useNow', () => {
  it('liefert beim Wechsel des Intervalls sofort die aktuelle Zeit (kein „25:59“ beim Timer-Start)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-02T10:00:00.000Z'));
    const seen: number[] = [];
    let setFast: (v: boolean) => void = () => undefined;
    function Probe() {
      const [fast, set] = useState(false);
      setFast = set;
      seen.push(useNow(fast ? 1000 : 60_000));
      return null;
    }
    const el = document.createElement('div');
    const root = createRoot(el);
    act(() => root.render(createElement(Probe)));
    // 40 s vergehen, ohne dass der Minutentakt feuert
    vi.setSystemTime(new Date('2026-12-02T10:00:40.000Z'));
    seen.length = 0;
    act(() => setFast(true));
    // Spätestens der letzte Render vor dem Malen muss die neue Zeit haben
    expect(seen.at(-1)).toBe(Date.parse('2026-12-02T10:00:40.000Z'));
    act(() => root.unmount());
  });
});
