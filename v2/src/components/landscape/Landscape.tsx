import { useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { peakGeometry, type ImgGeo } from './geometry';

/**
 * Berg-Panorama im Alpenglühen (gerendert mit scripts/render-mountains.mjs).
 * Ein Bild für alle Bühnen (Dashboard, Profilwahl, Fokus, Vorschauen):
 * WebP mit JPEG-Rückfall, drei Größen. Rein dekorativ.
 *
 * `position` legt fest, welcher Bildteil sichtbar bleibt, wenn der Rahmen
 * schmaler ist als das Bild (Standard: Gipfel mittig).
 */
const base = import.meta.env.BASE_URL;

/** Bildvarianten (1200, 2000, 3000 px breit) für srcset */
export const scenerySrcSet = (file: 'mountains' | 'mountains-peak', ext: 'webp' | 'jpg' = 'webp') =>
  `${base}scenery/${file}-1200.${ext} 1200w, ${base}scenery/${file}-2000.${ext} 2000w, ${base}scenery/${file}.${ext} 3000w`;

/**
 * Anzeigebreite eines bildschirmfüllenden Panoramas (object-fit: cover, Seitenverhältnis 2:1):
 * Im Hochformat bestimmt die Höhe die Breite (200vh) – sonst lädt das Handy die
 * 1200er-Variante und streckt sie auf das Vierfache.
 */
export const COVER_SIZES = '(max-aspect-ratio: 2/1) 200vh, 100vw';

export function Landscape({ className = '', position = '50% 40%', sizes = COVER_SIZES }: { className?: string; position?: string; sizes?: string }) {
  return (
    <picture className={`landscape ${className}`} aria-hidden>
      <source type="image/webp" srcSet={scenerySrcSet('mountains')} sizes={sizes} />
      <img
        src={`${base}scenery/mountains-2000.jpg`}
        srcSet={scenerySrcSet('mountains', 'jpg')}
        sizes={sizes}
        alt=""
        decoding="async"
        draggable={false}
        style={{ objectPosition: position }}
      />
    </picture>
  );
}

/**
 * Fenster mit Berg-Panorama, aus dem die Bergspitze leicht herausragt.
 *
 * Zwei deckungsgleiche Ebenen: das Panorama im (abgerundeten, beschnittenen)
 * Fenster und darüber die freigestellte Spitze (Himmel durchsichtig), die nur
 * oberhalb des Fensterrands sichtbar ist. Die Bildlage wird aus der Fenster-
 * größe berechnet, damit immer genau der Gipfel `pop` Pixel herausschaut –
 * auf Handy, Tablet und Desktop.
 */
// Maskiertes Erscheinen nur beim ersten Laden je Sitzung – danach (häufig besucht) ruhig
let peakRevealed = false;

export function PeakStage({
  pop,
  className = '',
  hidden = false,
  arriving = false,
  children,
  ...rest
}: { pop: number; className?: string; hidden?: boolean; arriving?: boolean; children: ReactNode } & Omit<HTMLAttributes<HTMLElement>, 'hidden'>) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  // Bild erst zeigen, wenn es geladen ist – kein leeres, dunkles Fenster beim Start
  const [ready, setReady] = useState(false);
  const [reveal] = useState(() => !peakRevealed);
  useEffect(() => {
    if (ready) peakRevealed = true;
  }, [ready]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Bildlage: Gipfel knapp unter der Oberkante des erweiterten Rahmens, waagerecht mittig
  const geo: ImgGeo | null = box ? peakGeometry(box.w, box.h, pop) : null;

  const img = (file: 'mountains' | 'mountains-peak', y: number) =>
    geo && (
      <img
        src={`${base}scenery/${file}-2000${file === 'mountains' ? '.jpg' : '.webp'}`}
        srcSet={scenerySrcSet(file)}
        sizes={`${Math.ceil(geo.width)}px`}
        alt=""
        decoding="async"
        draggable={false}
        ref={file === 'mountains' ? (el) => void (el?.complete && el.naturalWidth > 0 && !ready && setReady(true)) : undefined}
        onLoad={file === 'mountains' ? () => setReady(true) : undefined}
        className="absolute max-w-none select-none"
        style={{ left: geo.left, top: y + geo.top, width: geo.width, height: geo.height }}
      />
    );

  return (
    <div className={`peak-stage relative ${ready ? 'peak-stage--ready' : ''} ${ready && reveal ? 'peak-stage--reveal' : ''} ${arriving ? 'peak-stage--arrive' : ''}`} style={{ marginTop: pop, visibility: hidden ? 'hidden' : undefined }}>
      <section ref={ref} {...rest} data-pop={pop} className={`photo-stage ${className}`}>
        <div className="landscape" aria-hidden>
          {img('mountains', -pop)}
        </div>
        {children}
      </section>
      {/* Gipfel über dem Fensterrand (2 px Überlappung verdecken die Kante) */}
      <div className="peak-pop" aria-hidden style={{ top: -pop, height: pop + 2 }}>
        {img('mountains-peak', 0)}
      </div>
    </div>
  );
}
