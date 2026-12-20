import { useMemo } from 'react';
import { BookOpen, ChartLine, ChevronRight, Clock3, Sparkles } from 'lucide-react';
import { IS_APP } from '../lib/edition';
import type { Member } from '../lib/types';
import { overdueFor, type TaskView } from '../lib/progress';
import { addDaysISO, formatInstant, greetingFor, relativeDayLabel } from '../lib/time';
import { daysUntil, upcomingExams } from '../lib/countdown';
import { Link } from '../lib/router';
import { useData } from '../store/data';
import { useActiveMembers, useTaskViews } from '../store/derived';
import { useToday } from '../hooks/useToday';
import { useNow } from '../hooks/useNow';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { TaskRow } from '../components/TaskRow';
import { TeamProgressGrid } from '../components/MemberProgress';
import { ExamWindow, FocusButton, FocusStatsCard } from '../components/dashboard/SummitCards';
import { HomeworkDashCard } from '../components/homework/HomeworkDashCard';
import { CardHead, TodayCard } from '../components/dashboard/HeroCards';
import { ListGroup, ListRow } from '../components/ui/List';
import { startStudyMode } from '../lib/studyModeStart';

/**
 * Start (V2): beginnt mitten in der Aufgabe.
 * Oben Begrüßung und Datum, dann die nächste Prüfung (in Tagen), der Fokus-Knopf
 * und was heute ansteht. Alles andere ist eine Berührung entfernt.
 */
export function Dashboard({ me }: { me: Member }) {
  const views = useTaskViews();
  const members = useActiveMembers();
  const completions = useData((s) => s.task_completions);
  const today = useToday();
  const wide = useMediaQuery('(min-width: 1200px)');

  const todayViews = useMemo(() => views.filter((v) => v.date === today), [views, today]);
  const overdue = useMemo(() => overdueFor(views, me.id, completions, today), [views, me.id, completions, today]);
  const date = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' }).format(new Date());

  const head = (
    <header className="px-1 pt-1">
      <p className="text-[15px] font-medium text-muted">{date}</p>
      <h1 className="v2-large-title mt-0.5">
        {greetingFor()}, {me.name}
      </h1>
    </header>
  );

  const work = (
    <>
      <TodayCard views={todayViews} today={today} me={me} members={members} allEmpty={views.length === 0} />
      {overdue.length > 0 && <OverdueCard overdue={overdue} me={me} members={members} today={today} />}
      <HomeworkDashCard me={me} />
    </>
  );

  if (!wide) {
    return (
      <div className="mx-auto flex max-w-[640px] flex-col gap-4">
        {head}
        <div className="mt-1 flex flex-col gap-3">
          <ExamWindow />
          <FocusButton className="w-full" />
        </div>
        {work}
        <NextExams skipFirst />
        <ListGroup className="mt-1">
          <ListRow plain icon={<BookOpen />} label="Fächer & Prüfungen" to="/faecher" />
          <ListRow plain icon={<ChartLine />} label="Statistiken" to="/analyse" />
          {IS_APP && <ListRow plain icon={<Sparkles />} label="KI-Lernplan" to="/ki-lernplan" />}
          <ListRow plain icon={<Clock3 />} label="Lernmodus" sub="Uhr im Vollbild" onClick={startStudyMode} />
        </ListGroup>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-[1160px] grid-cols-[minmax(0,1fr)_380px] items-start gap-x-8 gap-y-5">
      <div className="col-span-2">{head}</div>
      <div className="flex min-w-0 flex-col gap-5 pt-9">{work}</div>
      <aside className="flex min-w-0 flex-col gap-5 pt-9" aria-label="Überblick">
        <div className="flex flex-col gap-3">
          <ExamWindow />
          <FocusButton className="w-full" />
        </div>
        <FocusStatsCard me={me} />
        <NextExams skipFirst />
        <section className="card rounded-[var(--r-card)] p-5" data-testid="team-card">
          <CardHead title="Team" to="/team" />
          <TeamProgressGrid members={members} meId={me.id} className="-mx-2 mt-2" />
        </section>
      </aside>
    </div>
  );
}

function OverdueCard({ overdue, me, members, today }: { overdue: TaskView[]; me: Member; members: Member[]; today: string }) {
  const yesterday = addDaysISO(today, -1);
  const fromYesterday = overdue.every((v) => v.date === yesterday);
  return (
    <section className="card rounded-[var(--r-card)] p-4 md:p-5" data-testid="overdue-card">
      <CardHead title="Noch offen" sub={fromYesterday ? 'Von gestern' : 'Aus vergangenen Lerntagen'} action={<span className="num text-[15px] font-medium text-danger">{overdue.length}</span>} />
      <ul className="-mx-2 mt-1 max-h-[300px] overflow-y-auto scroll-thin">
        {overdue.slice(0, 8).map((v) => (
          <TaskRow key={v.task.id} task={v.task} member={me} members={members} dense showGroup={false} subtitle={`${relativeDayLabel(v.date, today)} · ${v.module.name}`} />
        ))}
      </ul>
      {overdue.length > 8 && (
        <Link to="/lernplan?ansicht=liste&status=ueberfaellig" className="mt-1 inline-flex items-center gap-1 px-1 text-[15px] font-medium text-accent">
          Alle {overdue.length} <ChevronRight className="size-4" aria-hidden />
        </Link>
      )}
    </section>
  );
}

/** Weitere Prüfungen als ruhige Liste: Fach, Termin, Tage */
function NextExams({ skipFirst = false, limit = 4 }: { skipFirst?: boolean; limit?: number }) {
  const now = useNow(60_000);
  const exams = useData((s) => s.exams);
  const modules = useData((s) => s.modules);
  const from = skipFirst ? 1 : 0;
  const list = useMemo(() => upcomingExams(Object.values(exams), now).slice(from, from + limit), [exams, now, from, limit]);
  if (list.length === 0) return null;
  return (
    <section className="card rounded-[var(--r-card)] p-4 md:p-5" aria-label="Weitere Prüfungen" data-testid="next-exams">
      <CardHead title={skipFirst ? 'Danach' : 'Prüfungen'} to="/faecher" />
      <ul className="mt-1.5">
        {list.map((e) => {
          const m = modules[e.module_id];
          const days = daysUntil(e.starts_at, now);
          const running = Date.parse(e.starts_at) <= now;
          return (
            <li key={e.id}>
              <Link to={`/faecher/${e.module_id}`} className="press -mx-2 flex items-center gap-3 rounded-[var(--nest)] px-2 py-2.5 active:bg-[var(--ss-surface-2)]">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: m?.color }} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium">{m?.name ?? 'Prüfung'}</span>
                  <span className="block text-[13px] text-muted">
                    {formatInstant(e.starts_at, { weekday: 'short', day: 'numeric', month: 'short' }, e.timezone)} · {formatInstant(e.starts_at, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, e.timezone)} Uhr
                  </span>
                </span>
                <span className="num-round shrink-0 text-right text-[15px] font-semibold">{running ? 'läuft' : days === 0 ? 'heute' : days === 1 ? 'morgen' : `${days} Tage`}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
