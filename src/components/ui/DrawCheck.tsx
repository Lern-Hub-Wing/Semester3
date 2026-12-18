/** Erfolg: Der Kreis schließt sich, dann zeichnet sich der Haken – mit kurzem Nachfedern. */
export function DrawCheck({ className = 'size-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={`draw-check ${className}`} aria-hidden>
      <circle cx="12" cy="12" r="10" transform="rotate(-90 12 12)" />
      <path d="M7.5 12.4l3.1 3.1 5.9-6.3" />
    </svg>
  );
}
