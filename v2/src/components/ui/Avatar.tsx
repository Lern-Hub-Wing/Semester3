import { initials, readableTextOn } from '../../lib/colors';

interface Props {
  name: string;
  color: string;
  size?: number;
  className?: string;
  ring?: boolean;
  /** ohne farbigen Schatten – z. B. eingebettet in eine Glasfläche */
  flat?: boolean;
  dimmed?: boolean;
}

/** Farbiger Avatar mit Initialen (Farbe ist nie das einzige Merkmal). */
export function Avatar({ name, color, size = 40, className = '', ring, dimmed, flat }: Props) {
  return (
    <span
      aria-hidden
      className={`relative inline-grid shrink-0 place-items-center rounded-full font-semibold leading-none tracking-tight ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, size * 0.36),
        color: readableTextOn(color),
        // V2: flache Farbe – kein Glanz, kein farbiger Schatten
        background: color,
        boxShadow: ring ? `0 0 0 2px var(--ss-card), 0 0 0 3.5px ${color}` : flat ? undefined : 'inset 0 0 0 0.5px rgba(0,0,0,.06)',
        opacity: dimmed ? 0.45 : 1,
      }}
    >
      {/* Initialen exakt auf der Versalhöhe zentriert (nicht auf der Zeilenhöhe) */}
      <span className="cap-center">{initials(name)}</span>
    </span>
  );
}
