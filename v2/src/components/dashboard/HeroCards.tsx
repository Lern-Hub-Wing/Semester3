import { CalendarDays, CalendarPlus, ChevronRight, Plus, Sparkles } from 'lucide-react';
import { IS_APP } from '../../lib/edition';
import type { Member } from '../../lib/types';
import { groupBy, isDone, type TaskView } from '../../lib/progress';
import { Link } from '../../lib/router';
import { useData } from '../../store/data';
import { useUI } from '../../store/ui';
import { TaskRow } from '../TaskRow';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';

export function CardHead({ title, sub, to, action }: { title: string; sub?: string; to?: string; action?: React.ReactNode; icon?: React.ReactNode }) {
  const inner = (
    <>
      {/* V2: Kartenköpfe ohne Symbol – Titel, darunter eine leise Zeile */}
      <span className="min-w-0 flex-1">
        <span className="title block text-[17px] leading-snug">{title}</span>
        {sub && <span className="block text-[13px] leading-snug text-muted">{sub}</span>}
      </span>
      {to && <ChevronRight className="size-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5" aria-hidden />}
    </>
  );
  return (
    <div className="flex items-center gap-2">
      {to ? (
        <Link to={to} expand="section, .card" className="group flex min-w-0 flex-1 items-center gap-2">
          {inner}
        </Link>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-2">{inner}</div>
      )}
      {action}
    </div>
  );
}

/** „Heute“ – Aufgaben des Tages (jede Aufgabe genau einmal auf dem Dashboard) */
export function TodayCard({ views, today, me, members, className = '', allEmpty }: { views: TaskView[]; today: string; me: Member; members: Member[]; className?: string; allEmpty: boolean }) {
  const completions = useData((s) => s.task_completions);
  const openEditor = useUI((s) => s.openEntryEditor);
  const open = views.filter((v) => !isDone(completions, v.task.id, me.id)).length;
  const byEntry = groupBy(views, (v) => v.entry.id);
  return (
    <section id="today-card" className={`card flex flex-col gap-2 rounded-[var(--r-card)] p-4 md:p-5 ${className}`}>
      <CardHead
        title="Heute"
        icon={<CalendarDays />}
        sub={views.length ? (open === 0 ? 'Alles erledigt' : `${views.length - open} von ${views.length} erledigt`) : undefined}
        to={`/lernplan?ansicht=tag&datum=${today}`}
      />
      {allEmpty ? (
        <EmptyState
          compact
          icon={<CalendarPlus />}
          title="Dein Lernplan ist noch leer"
          text="Leg deinen ersten Lerntag an – jede Person hakt ihre Aufgaben selbst ab."
          action={
            IS_APP ? (
              <div className="flex flex-wrap gap-2">
                <Link to="/ki-lernplan" className="ai-badge inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-white" data-testid="dash-ai">
                  <Sparkles className="size-4" aria-hidden /> Mit KI planen
                </Link>
                <Button icon={<Plus className="size-4" />} onClick={() => openEditor({ date: today })}>
                  Selbst anlegen
                </Button>
              </div>
            ) : (
              <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => openEditor({ date: today })}>
                Ersten Lerntag anlegen
              </Button>
            )
          }
        />
      ) : views.length === 0 ? (
        <EmptyState
          compact
          icon={<CalendarDays />}
          title="Heute ist nichts geplant"
          text="Zeit zum Durchatmen – oder plan dir etwas ein."
          action={
            <Button size="sm" icon={<Plus className="size-4" />} onClick={() => openEditor({ date: today })}>
              Für heute planen
            </Button>
          }
        />
      ) : (
        <div className="scroll-thin scroll-fade -mx-2 max-h-[300px] overflow-y-auto pb-3 lg:max-h-[232px]">
          {[...byEntry.values()].map((list) => {
            const { entry, module } = list[0];
            return (
              <div key={entry.id} className="mb-1">
                <p className="flex items-center gap-1.5 px-2 pb-0.5 pt-1.5 text-[11.5px] font-medium text-muted">
                  <span className="size-1.5 rounded-full" style={{ background: module.color }} aria-hidden />
                  <span className="truncate">
                    {entry.title} · {module.name}
                  </span>
                </p>
                <ul>
                  {list.map((v) => (
                    <TaskRow key={v.task.id} task={v.task} member={me} members={members} dense />
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
