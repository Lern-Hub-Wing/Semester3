import { useMemo } from 'react';
import { BookOpen, CalendarClock, ChevronRight, Plus } from 'lucide-react';
import { DrawCheck } from '../ui/DrawCheck';
import { EmptyState } from '../ui/EmptyState';
import type { Member } from '../../lib/types';
import { dueLabel, hwKey } from '../../lib/homework';
import { Link } from '../../lib/router';
import { useHomework, setHomeworkDone } from '../../store/homework';
import { openHomeworkEditor } from '../../store/ui';
import { useData } from '../../store/data';
import { useToday } from '../../hooks/useToday';
import { Card } from '../ui/Card';
import { TaskCheckbox } from '../ui/TaskCheckbox';

/** Dashboard: nächste offene Hausaufgaben und heutige Arbeitseinheiten. Ohne Migration 005 unsichtbar. */
export function HomeworkDashCard({ me, className = '' }: { me: Member; className?: string }) {
  const available = useHomework((s) => s.available);
  const homework = useHomework((s) => s.homework);
  const parts = useHomework((s) => s.parts);
  const completions = useHomework((s) => s.completions);
  const modules = useData((s) => s.modules);
  const today = useToday();

  const { next, todayUnits, openCount } = useMemo(() => {
    const done = (id: string) => completions[hwKey(id, me.id)]?.is_completed === true;
    const open = Object.values(homework)
      .filter((h) => !h.deleted_at && !done(h.id))
      .sort((a, b) => a.due_date.localeCompare(b.due_date) || b.priority - a.priority);
    const openIds = new Set(open.map((h) => h.id));
    const units = Object.values(parts).filter((p) => p.kind === 'unit' && !p.deleted_at && p.planned_date === today && openIds.has(p.homework_id) && !done(p.id));
    return { next: open.slice(0, Math.max(1, 3 - Math.min(units.length, 2))), todayUnits: units.slice(0, 2), openCount: open.length };
  }, [homework, parts, completions, me.id, today]);

  if (!available) return null;

  return (
    <Card className={`flex h-full flex-col p-5 ${className}`} data-testid="homework-card">
      {/* Ganze Kopfzeile führt zu den Hausaufgaben */}
      <Link to="/hausaufgaben" expand="section, .card" className="group flex items-center gap-2.5">
        <BookOpen className="size-[18px] text-ink" aria-hidden />
        <span className="title flex-1 text-[15px] group-hover:text-accent">Hausaufgaben</span>
        {openCount > 0 && <span className="rounded-full bg-[var(--ss-accent-soft)] px-2.5 py-1 text-[12px] font-semibold text-accent">{openCount} offen</span>}
        <ChevronRight className="size-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5" aria-hidden />
      </Link>
      {next.length === 0 ? (
        <div className="mt-3">
          <EmptyState compact icon={<DrawCheck className="size-5 text-success" />} title="Alles abgegeben" text="Neue Hausaufgaben erscheinen hier." />
        </div>
      ) : (
        <ul className="mt-3 flex flex-col gap-1">
          {todayUnits.map((u) => {
            const hw = homework[u.homework_id]!;
            return (
              <li key={u.id} className="flex items-center gap-3 rounded-[var(--nest)] bg-[color-mix(in_srgb,var(--ss-accent)_8%,transparent)] px-2.5 py-2">
                <TaskCheckbox size={22} checked={false} color={me.color} label={`${hw.title}: ${u.title} erledigt`} onChange={(v) => void setHomeworkDone(hw.id, u.id, me.id, v)} />
                <Link to="/hausaufgaben" expand="section, .card" className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium">{hw.title}</span>
                  <span className="block truncate text-[12px] text-muted">Heute · {u.title}</span>
                </Link>
              </li>
            );
          })}
          {next.map((h) => {
            const m = modules[h.module_id];
            const overdue = h.due_date < today;
            return (
              <li key={h.id} className="flex items-center gap-3 rounded-[var(--nest)] px-2.5 py-2">
                <TaskCheckbox size={22} checked={false} color={me.color} label={`${h.title} erledigt`} onChange={(v) => void setHomeworkDone(h.id, h.id, me.id, v)} />
                <Link to="/hausaufgaben" expand="section, .card" className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: m?.color }} aria-hidden />
                    <span className="truncate text-[14px] font-medium">{h.title}</span>
                  </span>
                  <span className={`mt-0.5 flex items-center gap-1 text-[12px] ${overdue ? 'font-medium text-danger' : h.due_date <= today ? 'text-warn' : 'text-muted'}`}>
                    <CalendarClock className="size-3" aria-hidden />
                    {dueLabel(h.due_date, today)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-auto flex items-center justify-between gap-3 pt-3">
        <button type="button" onClick={() => openHomeworkEditor()} className="inline-flex items-center gap-2 text-[14px] font-medium text-accent hover:underline">
          <Plus className="size-4" aria-hidden /> Hausaufgabe hinzufügen
        </button>
        {openCount > next.length && (
          <Link to="/hausaufgaben" className="text-[13px] text-muted hover:text-ink">
            Alle {openCount}
          </Link>
        )}
      </div>
    </Card>
  );
}
