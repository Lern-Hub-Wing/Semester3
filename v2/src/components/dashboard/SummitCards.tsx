import { useSessionsWithLive } from '../../hooks/useSessionsWithLive';
import { useEffect, useMemo } from 'react';
import { Play } from 'lucide-react';
import { daysUntil, getCountdownState } from '../../lib/countdown';
import { formatInstant } from '../../lib/time';
import { formatClock } from '../../lib/focus';
import { addDaysISO, weekdayIndex } from '../../lib/time';
import { Link, navigate } from '../../lib/router';
import { haptic } from '../../lib/haptics';
import { useNow } from '../../hooks/useNow';
import { useToday } from '../../hooks/useToday';
import { useData } from '../../store/data';
import { loadFocusSessions, useFocus } from '../../store/focus';
import { focusByDay } from '../../lib/focusWeek';
import { PeakStage } from '../landscape/Landscape';
import { useFlight } from '../../store/flight';
import { useFocusLive } from '../FocusPanel';
import type { Member } from '../../lib/types';

/** Fokus-Knopf: zeigt die laufende Zeit, wenn gerade eine Session läuft */
export function FocusButton({ className = '' }: { className?: string }) {
  // data-tour: Ziel der Einführung, wenn „Fokus“ nicht in der Tab-Leiste steht
  const { running, started, rest } = useFocusLive();
  const label = running ? `Fokus läuft · ${formatClock(rest)}` : started ? 'Fokus fortsetzen' : 'Fokus starten';
  return (
    <button
      data-tour="focus-start"
      type="button"
      onClick={() => {
        haptic('select');
        navigate('/fokus');
      }}
      className={`btn-primary inline-flex h-[52px] items-center justify-center gap-2.5 rounded-[14px] px-7 text-[16px] font-semibold ${className}`}
      data-testid="focus-start"
    >
      <Play className="size-4" fill="currentColor" aria-hidden />
      <span className="num">{label}</span>
    </button>
  );
}

/**
 * V2: Fenster mit Panorama und der nächsten Prüfung – in Tagen, nicht in Sekunden.
 * Der Gipfel ragt über den oberen Rand (gleiche Geometrie wie bisher).
 */
export function ExamWindow() {
  const now = useNow(60_000);
  const examsMap = useData((s) => s.exams);
  const modules = useData((s) => s.modules);
  // Übergang von der Profilwahl: Fenster erst zeigen, wenn der Berg angekommen ist
  const flying = useFlight((s) => s.start !== null);
  const arrivedAt = useFlight((s) => s.arrivedAt);
  const arriving = arrivedAt > 0 && Date.now() - arrivedAt < 1500;
  const exams = useMemo(() => Object.values(examsMap), [examsMap]);
  const live = getCountdownState(exams, now);
  const exam = live.kind === 'upcoming' || live.kind === 'running' ? live.exam : null;
  const days = exam ? daysUntil(exam.starts_at, now) : 0;
  const name = exam ? (modules[exam.module_id]?.name ?? 'Prüfung') : null;
  const when = exam
    ? `${formatInstant(exam.starts_at, { weekday: 'short', day: 'numeric', month: 'short' }, exam.timezone)} · ${formatInstant(exam.starts_at, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, exam.timezone)} Uhr`
    : '';

  return (
    <PeakStage pop={30} hidden={flying} arriving={arriving} aria-label="Nächste Prüfung" className="rounded-[var(--r-card)] px-5 pb-4 pt-16" data-testid="dashboard-hero">
      <Link to={exam ? `/faecher/${exam.module_id}` : '/faecher'} className="on-photo flex items-end justify-between gap-4">
        <span className="min-w-0">
          <span className="block text-[13px] font-medium text-white/80">{live.kind === 'running' ? 'Prüfung läuft' : exam ? 'Nächste Prüfung' : 'Prüfungen'}</span>
          <span className="mt-0.5 block truncate text-[19px] font-semibold leading-tight">{name ?? (live.kind === 'finished' ? 'Alle geschafft' : 'Noch keine eingetragen')}</span>
          {exam && <span className="mt-0.5 block text-[13px] text-white/80">{when}</span>}
        </span>
        {exam && live.kind !== 'running' && (
          <span className="shrink-0 text-right" aria-label={days === 0 ? 'heute' : `in ${days} Tagen`}>
            <span className="num-round block text-[44px] font-semibold leading-[0.95]">{days === 0 ? 'Heute' : days}</span>
            {days > 0 && <span className="block text-[13px] font-medium text-white/80">{days === 1 ? 'Tag' : 'Tage'}</span>}
          </span>
        )}
      </Link>
    </PeakStage>
  );
}

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/** Gelernte Fokuszeit (nur echte Fokusphasen) – heute und je Wochentag */
export function useFocusWeek(memberId: string) {
  const sessions = useSessionsWithLive();
  const available = useFocus((s) => s.available);
  const today = useToday();
  useEffect(() => {
    void loadFocusSessions();
  }, []);
  return useMemo(() => {
    // Letzte 7 Tage, heute ganz rechts
    const days = Array.from({ length: 7 }, (_, i) => addDaysISO(today, i - 6));
    // Sitzungen über Mitternacht zählen anteilig an beiden Tagen (lib/focusWeek)
    const perDay = new Map([...focusByDay(sessions, days, memberId)].map(([d, sec]) => [d, Math.round(sec)]));
    return { available, today: perDay.get(today) ?? 0, days: days.map((d) => ({ date: d, label: WEEKDAYS[weekdayIndex(d)]!, seconds: perDay.get(d)!, isToday: d === today, future: false })) };
  }, [sessions, available, memberId, today]);
}

export function formatHours(sec: number): string {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

export function FocusStatsCard({ me, className = '' }: { me: Member; className?: string }) {
  const week = useFocusWeek(me.id);
  const max = Math.max(1, ...week.days.map((d) => d.seconds));
  const total = week.days.reduce((a, d) => a + d.seconds, 0);
  return (
    <section className={`card flex flex-col rounded-[var(--r-card)] p-5 ${className}`} data-testid="focus-stats" aria-label="Fokus-Statistik">
      <h3 className="title text-[17px]">Fokus diese Woche</h3>
      {week.available !== false && (
        <p className="mt-1 text-[13px] leading-snug text-muted" data-testid="focus-week-total">
          {total > 0 ? `Insgesamt ${formatHours(total)}` : 'Noch keine Fokuszeit. Jede Session füllt hier einen Balken.'}
        </p>
      )}
      <div className="mt-5 flex flex-1 items-end justify-between gap-4">
        <div>
          <p className="num-round whitespace-nowrap text-[30px] font-semibold leading-none" data-testid="focus-today" data-seconds={week.today}>
            {week.available === false ? '–' : formatHours(week.today)}
          </p>
          <p className="mt-1.5 text-[13px] text-muted">Heute</p>
        </div>
        <div className="flex h-[112px] items-end gap-2" role="img" aria-label={`Fokuszeit diese Woche: ${week.days.map((d) => `${d.label} ${formatHours(d.seconds)}`).join(', ')}`}>
          {week.days.map((d) => (
            <div key={d.date} className="flex flex-col items-center gap-1.5">
              <div className="flex h-[92px] w-[16px] items-end">
                <div
                  className="stat-bar w-full"
                  data-today={d.isToday || undefined}
                  style={{ height: Math.max(3, (d.seconds / max) * 92) }}
                />
              </div>
              <span className={`text-[10.5px] ${d.isToday ? 'font-semibold text-ink' : 'text-faint'}`}>{d.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
