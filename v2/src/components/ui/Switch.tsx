import { useRef } from 'react';
import { Switch as GlisseSwitch } from 'glisse';
import { haptic } from '../../lib/haptics';

interface Props {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  id?: string;
}

/**
 * Schalter auf Basis von Glisse: Daumen lässt sich ziehen und hebt sich beim
 * Halten als Linse an. Beim Umschalten streckt sich der Knopf in Laufrichtung
 * und landet wieder rund (Toggle squash).
 */
export function Switch({ checked, onChange, label, disabled, id }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <GlisseSwitch
      ref={ref}
      id={id}
      aria-label={label}
      disabled={disabled}
      checked={checked}
      className="ss-gswitch"
      onCheckedChange={(next) => {
        haptic('toggle');
        const el = ref.current;
        if (el) {
          // Animation bei jedem Umschalten neu starten
          el.removeAttribute('data-squash');
          void el.offsetWidth;
          el.setAttribute('data-squash', next ? 'on' : 'off');
        }
        onChange(next);
      }}
    />
  );
}
