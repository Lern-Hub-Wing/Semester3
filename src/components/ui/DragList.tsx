import { useRef, useState, type ReactNode } from 'react';
import { Reorder, useDragControls } from 'motion/react';
import { GripVertical } from 'lucide-react';
import { haptic } from '../../lib/haptics';

/**
 * Sortierbare Liste: Am Griff ziehen – die Zeile hebt sich an (größer,
 * tieferer Schatten), die übrigen Zeilen weichen aus. Gespeichert wird beim
 * Loslassen. „Nach oben/unten“ in den Menüs bleibt für Tastatur und Screenreader.
 */
export function DragList<T extends { id: string }>({
  items,
  onCommit,
  render,
  className = '',
  itemClassName = '',
  itemTestId,
}: {
  items: T[];
  onCommit: (ids: string[]) => void;
  render: (item: T, index: number, handle: ReactNode) => ReactNode;
  className?: string;
  itemClassName?: string | ((item: T) => string);
  itemTestId?: string;
}) {
  const ids = items.map((i) => i.id);
  const key = ids.join(',');
  const [order, setOrder] = useState(ids);
  const [seen, setSeen] = useState(key);
  const dragging = useRef(false);
  if (key !== seen && !dragging.current) {
    setSeen(key);
    setOrder(ids);
  }
  const byId = new Map(items.map((i) => [i.id, i]));
  const shown = order.filter((id) => byId.has(id));
  return (
    <Reorder.Group axis="y" values={shown} onReorder={setOrder} as="ul" className={className}>
      {shown.map((id, i) => {
        const item = byId.get(id)!;
        return (
          <DragItem
            key={id}
            value={id}
            className={typeof itemClassName === 'function' ? itemClassName(item) : itemClassName}
            testId={itemTestId}
            onStart={() => {
              dragging.current = true;
              haptic('select');
            }}
            onEnd={() => {
              dragging.current = false;
              if (shown.join(',') !== key) onCommit(shown);
            }}
          >
            {(handle) => render(item, i, handle)}
          </DragItem>
        );
      })}
    </Reorder.Group>
  );
}

function DragItem({ value, className, testId, onStart, onEnd, children }: { value: string; className: string; testId?: string; onStart: () => void; onEnd: () => void; children: (handle: ReactNode) => ReactNode }) {
  const controls = useDragControls();
  const [lifted, setLifted] = useState(false);
  const handle = (
    <span
      aria-hidden
      className="icon-plain -ml-1 grid w-6 shrink-0 cursor-grab touch-none place-items-center text-faint hover:text-muted active:cursor-grabbing"
      onPointerDown={(e) => {
        e.preventDefault();
        controls.start(e);
      }}
      data-testid="drag-handle"
    >
      <GripVertical className="size-[18px]" />
    </span>
  );
  return (
    <Reorder.Item
      value={value}
      dragListener={false}
      dragControls={controls}
      onDragStart={() => {
        setLifted(true);
        onStart();
      }}
      onDragEnd={() => {
        setLifted(false);
        onEnd();
      }}
      whileDrag={{ scale: 1.035, boxShadow: '0 22px 44px -16px rgba(0,0,0,0.5)', zIndex: 20 }}
      className={`drag-item relative ${className}`}
      data-lifted={lifted || undefined}
      data-testid={testId}
    >
      {children(handle)}
    </Reorder.Item>
  );
}
