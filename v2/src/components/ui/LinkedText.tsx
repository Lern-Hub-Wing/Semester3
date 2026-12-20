import { Fragment } from 'react';
import { ExternalLink, Play } from 'lucide-react';
import { parseYouTube } from '../../lib/youtube';

const URL_RE = /(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]])/gi;

/** Zerlegt eine Zeile in Text und Links. */
function parts(line: string): { text: string; url?: string }[] {
  const out: { text: string; url?: string }[] = [];
  let last = 0;
  for (const m of line.matchAll(URL_RE)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ text: line.slice(last, i) });
    out.push({ text: m[0], url: m[0] });
    last = i + m[0].length;
  }
  if (last < line.length) out.push({ text: line.slice(last) });
  return out;
}

const safeHref = (u: string) => (/^https?:\/\//i.test(u) ? u : undefined);

/**
 * Freitext mit klickbaren Links. Eine Zeile mit genau einem YouTube-Link
 * wird zur Video-Zeile: der übrige Text der Zeile ist die Beschriftung.
 */
export function LinkedText({ text, className }: { text: string; className?: string }) {
  const lines = text.split(/\r?\n/);
  return (
    <div className={className}>
      {lines.map((line, li) => {
        const segs = parts(line);
        const links = segs.filter((s) => s.url);
        const yt = links.length === 1 ? parseYouTube(links[0].url!) : null;
        if (yt) {
          const label = segs
            .filter((s) => !s.url)
            .map((s) => s.text)
            .join('')
            .replace(/^[\s▶•·\-–:]+|[\s\-–:]+$/g, '')
            .trim();
          return (
            <a
              key={li}
              href={safeHref(links[0].url!)}
              target="_blank"
              rel="noopener noreferrer"
              className="press -mx-1 flex items-center gap-2.5 rounded-[var(--nest,12px)] px-1 py-1.5 text-ink hover:bg-[color-mix(in_srgb,var(--ss-text)_6%,transparent)]"
            >
              <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-[#ff0033]/10 text-[#e0002d]">
                <Play className="size-3.5 translate-x-px fill-current" />
              </span>
              <span className="min-w-0 flex-1 line-clamp-2 text-[13.5px] leading-snug">{label || 'Video ansehen'}</span>
            </a>
          );
        }
        if (!line.trim()) return <div key={li} className="h-2" />;
        return (
          <p key={li}>
            {segs.map((s, si) =>
              s.url ? (
                <a key={si} href={safeHref(s.url)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 break-all text-accent underline-offset-2 hover:underline">
                  {s.text.replace(/^https?:\/\/(www\.)?/i, '')}
                  <ExternalLink aria-hidden className="size-3" />
                </a>
              ) : (
                <Fragment key={si}>{s.text}</Fragment>
              ),
            )}
          </p>
        );
      })}
    </div>
  );
}
