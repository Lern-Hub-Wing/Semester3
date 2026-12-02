import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LinkedText } from '../components/ui/LinkedText';

describe('LinkedText', () => {
  it('macht aus einer YouTube-Zeile eine Video-Zeile mit Beschriftung', () => {
    const html = renderToStaticMarkup(<LinkedText text={'▶ Schalenmodell: https://www.youtube.com/watch?v=6OfmF-3D51I'} />);
    expect(html).toContain('href="https://www.youtube.com/watch?v=6OfmF-3D51I"');
    expect(html).toContain('>Schalenmodell<');
    expect(html).toContain('target="_blank"');
  });
  it('verlinkt normale URLs und lässt Text stehen', () => {
    const html = renderToStaticMarkup(<LinkedText text={'Siehe https://example.org/a. Danke'} />);
    expect(html).toContain('href="https://example.org/a"');
    expect(html).toContain('. Danke');
  });
  it('erzeugt keine Links für javascript:', () => {
    const html = renderToStaticMarkup(<LinkedText text={'javascript:alert(1)'} />);
    expect(html).not.toContain('href');
  });
});
