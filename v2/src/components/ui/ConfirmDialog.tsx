import { useEffect, useState, type ReactNode } from 'react';
import { Button } from './Button';
import { Modal } from './Modal';
import { TextField } from './Field';
import { HoldButton } from './HoldButton';
import { IS_APP } from '../../lib/edition';

/**
 * Einheitliche Bestätigung für alle Aktionen mit Folgen (entfernen, löschen,
 * kündigen …): Titel, kurzer Text, „Abbrechen“ links, Aktion rechts. Mit
 * `typed` muss vorher ein Wort/Name abgetippt werden (endgültige Löschungen).
 * Mit `hold` (nur App) wird die Aktion gedrückt gehalten statt angetippt –
 * `hold` ist dann die Beschriftung, z. B. „Zum Entfernen halten“.
 */
export function ConfirmDialog({
  open, onClose, title, children, confirmLabel, onConfirm, tone = 'danger', typed, typedLabel, busy, testId, hold,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: (typed: string) => void;
  tone?: 'danger' | 'primary';
  typed?: string;
  typedLabel?: string;
  busy?: boolean;
  testId?: string;
  hold?: string;
}) {
  const [value, setValue] = useState('');
  useEffect(() => setValue(''), [open]);
  const ok = !typed || value.trim().toLowerCase() === typed.trim().toLowerCase();
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Abbrechen
          </Button>
          {hold && IS_APP ? (
            <HoldButton variant={tone} disabled={!ok} loading={busy} onConfirm={() => onConfirm(value.trim())} data-testid={testId ?? 'confirm-dialog'}>
              {hold}
            </HoldButton>
          ) : (
            <Button variant={tone} disabled={!ok} loading={busy} onClick={() => onConfirm(value.trim())} data-testid={testId ?? 'confirm-dialog'}>
              {confirmLabel}
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-3 text-[14px]">
        <div className="leading-relaxed text-muted">{children}</div>
        {typed !== undefined && (
          <TextField label={typedLabel ?? `Zur Bestätigung „${typed}“ eingeben`} value={value} onChange={(e) => setValue(e.target.value)} placeholder={typed} autoComplete="off" />
        )}
      </div>
    </Modal>
  );
}
