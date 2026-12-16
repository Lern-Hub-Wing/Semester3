import { useEffect, useState, type ReactNode } from 'react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { AnimatePresence, motion } from 'motion/react';
import {
  NotebookPen,
  AlarmClock, ArrowLeft, Bell, BellOff, BellRing, CalendarClock, CircleAlert, CircleCheck, GraduationCap, LoaderCircle, Moon, PartyPopper, RefreshCw, Send, ShieldCheck, Smartphone, Sparkles, Sunrise, Trophy,
} from 'lucide-react';
import type { Member } from '../lib/types';
import { pushEnvironment, type PushPrefs } from '../lib/push';
import { Link } from '../lib/router';
import { IS_APP } from '../lib/edition';
import { spring } from '../lib/motion';
import { formatInstant } from '../lib/time';
import { useNow } from '../hooks/useNow';
import { effectiveMinute } from '../../supabase/functions/_shared/reminders.ts';
import { inQuietHours, minutesToTime, timeToMinutes } from '../../supabase/functions/_shared/prefs.ts';
import { disablePush, enablePush, initPush, refreshPushStatus, sendTestPush, setPushMember, updatePushPrefs, usePush, type PushPhase } from '../store/push';
import { useActiveMembers, useCurrentMember } from '../store/derived';
import { toast } from '../store/toast';
import { Card, CardHeader, IconTile } from '../components/ui/Card';
import { Button, DrawnCheck } from '../components/ui/Button';
import { Switch } from '../components/ui/Switch';
import { Avatar } from '../components/ui/Avatar';
import { InstallSteps } from '../components/PushOnboarding';
import { LockScreenPreview } from '../components/LockScreenPreview';
import { ListGroup, ListRow } from '../components/ui/List';
import { useAccount } from '../app/account';
import { useFlash } from '../hooks/useFlash';

/**
 * App: Benachrichtigungen als Unterseite der Einstellungen – ein Schalter,
 * das Thema, die Ruhezeit und ein Test. Keine Technik-Erklärungen; Hinweise
 * für die Einrichtung sehen nur Admins.
 */
export function AppNotificationSection() {
  const me = useCurrentMember();
  const phase = usePush((s) => s.phase);
  const prefs = usePush((s) => s.prefs);
  const error = usePush((s) => s.error);
  const isAdmin = useAccount((s) => !!s.me?.is_admin);
  const [confirmOff, setConfirmOff] = useState(false);
  useEffect(() => {
    void initPush();
  }, []);
  useEffect(() => {
    if (phase === 'on') void refreshPushStatus();
  }, [phase]);
  if (!me) return null;
  const on = phase === 'on';
  const canToggle = on || phase === 'off';
  const value: Partial<Record<PushPhase, string>> = { loading: 'Wird geprüft …', working: 'Wird eingerichtet …', denied: 'Blockiert', 'needs-install': 'Einrichten', unsupported: 'Nicht verfügbar', 'not-configured': 'Nicht verfügbar' };
  const footer: Partial<Record<PushPhase, string>> = {
    on: 'Du erfährst sofort, wenn jemand aus deiner Gruppe eine Hausaufgabe einträgt – auch wenn StudySpace geschlossen ist.',
    off: 'Beim Einschalten fragt dein Gerät einmal nach der Erlaubnis.',
    working: 'Bitte bestätige die Anfrage deines Geräts.',
    unsupported: 'Dieser Browser kann keine Benachrichtigungen empfangen.',
    'not-configured': 'Benachrichtigungen sind für StudySpace noch nicht eingerichtet.',
  };
  const set = (key: keyof PushPrefs) => (v: string) => void updatePushPrefs({ [key]: v });

  return (
    <div className="flex flex-col gap-6" data-testid="notifications-section">
      <ListGroup footer={footer[phase]}>
        <ListRow
          label="Benachrichtigungen"
          value={canToggle ? undefined : value[phase]}
          testId="push-main"
          trailing={
            canToggle ? (
              <Switch
                label="Benachrichtigungen auf diesem Gerät"
                checked={on}
                onChange={async (v) => {
                  if (!v) return setConfirmOff(true);
                  const r = await enablePush(me.id);
                  if (r.ok) toast.success('Benachrichtigungen aktiviert.');
                }}
              />
            ) : undefined
          }
        />
      </ListGroup>

      {error && canToggle && (
        <p className="-mt-3 flex items-start gap-2 px-1.5 text-[13px] text-danger" role="alert">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
      {phase === 'needs-install' && (
        <section>
          <h3 className="list-group-title">Zuerst zum Home-Bildschirm hinzufügen</h3>
          <div className="settings-card">
            <p className="mb-3 text-[14px] text-muted">Auf iPhone und iPad kommen Benachrichtigungen nur an, wenn StudySpace vom Home-Bildschirm geöffnet wird.</p>
            <InstallSteps />
          </div>
        </section>
      )}
      {phase === 'denied' && (
        <section>
          <h3 className="list-group-title">Wieder erlauben</h3>
          <div className="settings-card">
            <DeniedHelp ios={pushEnvironment().ios} />
          </div>
        </section>
      )}
      {phase === 'not-configured' && isAdmin && (
        <p className="-mt-3 px-1.5 text-[12.5px] text-faint">
          Nur für Admins: GitHub-Variable <code>VITE_APP_VAPID_PUBLIC_KEY</code> setzen und neu veröffentlichen.
        </p>
      )}

      {on && (
        <>
          <ListGroup title="Mitteilen bei">
            <ListRow label="Neuen Hausaufgaben" sub="Sofort, wenn jemand aus der Gruppe eine einträgt" trailing={<Switch label="Neue Hausaufgaben" checked={prefs.homework} onChange={(v) => void updatePushPrefs({ homework: v })} />} />
          </ListGroup>
          <ListGroup title="Ruhezeit" footer="In der Ruhezeit bleibt dein Gerät still. Neue Hausaufgaben aus dieser Zeit kommen gesammelt, sobald sie endet.">
            <TimeRow label="Ab" aria="Ruhezeit ab" value={prefs.quietStart} onChange={set('quietStart')} />
            <TimeRow label="Bis" aria="Ruhezeit bis" value={prefs.quietEnd} onChange={set('quietEnd')} />
          </ListGroup>
          <AppTestRow />
          {isAdmin && <SchedulerStatus />}
        </>
      )}

      <ConfirmDialog
        open={confirmOff}
        onClose={() => setConfirmOff(false)}
        title="Benachrichtigungen ausschalten?"
        confirmLabel="Ausschalten"
        onConfirm={async () => {
          setConfirmOff(false);
          await disablePush();
          toast.info('Benachrichtigungen ausgeschaltet.');
        }}
      >
        Dieses Gerät bekommt dann keine Benachrichtigungen mehr. Du kannst sie jederzeit wieder einschalten.
      </ConfirmDialog>
    </div>
  );
}

function TimeRow({ label, aria, value, onChange }: { label: string; aria: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="list-row list-row--noicon">
      <span className="min-w-0 flex-1 text-[15px] font-medium">{label}</span>
      <input
        type="time"
        className="field num !w-[112px] !min-h-10 shrink-0 !py-1.5 text-center"
        value={value}
        step={300}
        onChange={(e) => /^\d\d:\d\d$/.test(e.target.value) && onChange(e.target.value)}
        aria-label={aria}
      />
    </label>
  );
}

/** Test als einfache Zeile; was passiert ist, steht darunter. */
function AppTestRow() {
  const test = usePush((s) => s.test);
  const lastSuccessAt = usePush((s) => s.lastSuccessAt);
  const now = useNow(test.state === 'cooldown' ? 1000 : 60_000);
  const cooling = test.state === 'cooldown' && test.until > now;
  const wait = cooling ? Math.ceil((test.until - now) / 1000) : 0;
  const sentFlash = useFlash(test.state === 'accepted' ? test.at : null, 2200);
  const note =
    test.state === 'accepted' ? (
      'Unterwegs – sie sollte gleich auf diesem Gerät erscheinen. Tipp: StudySpace dafür in den Hintergrund legen.'
    ) : test.state === 'failed' ? (
      <span className="text-danger">Versand fehlgeschlagen: {test.message}</span>
    ) : cooling ? (
      'Kurze Pause zwischen zwei Tests.'
    ) : lastSuccessAt ? (
      `Zuletzt gesendet: ${formatInstant(lastSuccessAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.`
    ) : undefined;
  return (
    <ListGroup footer={note}>
      <ListRow
        label={test.state === 'sending' ? 'Wird gesendet …' : cooling ? `Erneut möglich in ${wait} s` : 'Testbenachrichtigung senden'}
        accent
        disabled={test.state === 'sending' || cooling}
        onClick={() => void sendTestPush()}
        trailing={sentFlash ? <DrawnCheck className="size-5 text-success" /> : undefined}
        testId="push-test"
      />
    </ListGroup>
  );
}

export function NotificationSettings() {
  const me = useCurrentMember();
  const phase = usePush((s) => s.phase);
  useEffect(() => {
    void initPush();
  }, []);
  useEffect(() => {
    if (phase === 'on') void refreshPushStatus();
  }, [phase]);
  if (!me) return null;
  return (
    <div>
      <Link to="/einstellungen" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Einstellungen
      </Link>
      <div className="mb-6 md:mb-8">
        <p className="eyebrow mb-1.5">Einstellungen</p>
        <h1 className="display text-[32px] md:text-[44px]">Benachrichtigungen</h1>
      </div>
      <div className="grid grid-cols-1 gap-[var(--gap-grid)] lg:grid-cols-12 [&>*]:min-w-0">
        <div className="flex flex-col gap-[var(--gap-grid)] lg:col-span-7">
          <StatusHero me={me} phase={phase} />
          {phase === 'on' && <Categories />}
          {phase === 'on' && <Times />}
        </div>
        <div className="flex flex-col gap-[var(--gap-grid)] lg:col-span-5">
          <TestCard phase={phase} />
          {phase === 'on' && !IS_APP && <DeviceProfile me={me} />}
          <Preview />
          <About />
        </div>
      </div>
    </div>
  );
}

const STATUS: Record<PushPhase, { icon: ReactNode; tint: string; title: string; text: (name: string) => string }> = {
  loading: { icon: <LoaderCircle className="animate-spin" />, tint: 'var(--ss-text-2)', title: 'Status wird geprüft …', text: () => 'Einen Moment.' },
  on: {
    icon: <BellRing />,
    tint: 'var(--ss-success)',
    title: 'Benachrichtigungen sind aktiviert',
    text: (n) => (IS_APP ? 'Du erfährst sofort, wenn jemand aus deiner Gruppe eine Hausaufgabe einträgt – auch wenn StudySpace geschlossen ist.' : `Dieses Gerät empfängt Erinnerungen für ${n}.`),
  },
  off: {
    icon: <BellOff />,
    tint: 'var(--ss-accent)',
    title: 'Benachrichtigungen sind deaktiviert',
    text: () => (IS_APP ? 'Schalte sie ein, um neue Hausaufgaben deiner Gruppe sofort auf diesem Gerät zu sehen.' : 'Aktiviere Erinnerungen, damit du keine Prüfungen und Lernaufgaben verpasst.'),
  },
  working: { icon: <LoaderCircle className="animate-spin" />, tint: 'var(--ss-accent)', title: 'Wird eingerichtet …', text: () => 'Bitte bestätige ggf. die Anfrage deines Geräts.' },
  denied: { icon: <BellOff />, tint: 'var(--ss-warn)', title: 'Berechtigung verweigert', text: () => 'Dein Gerät blockiert Benachrichtigungen von StudySpace. So erlaubst du sie wieder:' },
  'needs-install': { icon: <Smartphone />, tint: 'var(--ss-accent)', title: 'Zuerst zum Home-Bildschirm hinzufügen', text: () => 'Auf iPhone und iPad funktionieren Benachrichtigungen nur, wenn StudySpace vom Home-Bildschirm gestartet wird (ab iOS 16.4).' },
  unsupported: { icon: <CircleAlert />, tint: 'var(--ss-warn)', title: 'Nicht unterstützt', text: () => 'Dieser Browser unterstützt keine Web-Push-Benachrichtigungen. Aktuelle Versionen von Safari, Chrome, Edge und Firefox können es.' },
  'not-configured': {
    icon: <CircleAlert />,
    tint: 'var(--ss-warn)',
    title: 'Server noch nicht eingerichtet',
    text: () => (IS_APP ? 'Mitteilungen sind für diese App noch nicht eingerichtet. Alles andere funktioniert normal.' : 'Für Push-Benachrichtigungen fehlen noch VAPID-Schlüssel und Edge Functions (README, Schritt 12). Die App funktioniert ansonsten normal.'),
  },
};

/** Läuft die Zeitsteuerung (Cron)? Ohne sie gibt es nur Testnachrichten, keine geplanten Erinnerungen. */
function SchedulerStatus() {
  const at = usePush((s) => s.schedulerAt);
  if (at === undefined) return null;
  const ageMin = at ? (Date.now() - Date.parse(at)) / 60_000 : Infinity;
  if (ageMin <= 15) {
    return (
      <p className="mt-4 flex items-center gap-2 text-[13px] text-muted" data-testid="scheduler-ok">
        <span className="size-2 rounded-full bg-[var(--ss-success)]" aria-hidden />
        Automatische Erinnerungen aktiv · zuletzt geprüft {new Date(at!).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr
      </p>
    );
  }
  return (
    <p className="mt-4 flex items-start gap-2 rounded-[var(--nest,14px)] bg-[color-mix(in_srgb,var(--ss-warn)_12%,transparent)] px-3 py-2 text-[13px]" data-testid="scheduler-missing">
      <CircleAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
      <span>
        {at
          ? `Die Zeitsteuerung lief zuletzt vor ${Math.round(ageMin)} Minuten – geplante Erinnerungen kommen gerade nicht an.`
          : IS_APP
            ? 'Der automatische Versand ist noch nicht eingerichtet – nur Testnachrichten funktionieren.'
            : 'Geplante Erinnerungen sind noch nicht eingerichtet – nur Testnachrichten funktionieren.'}{' '}
        {IS_APP ? (
          <>
            Dafür im App-Projekt <code>supabase-app/push_setup.sql</code> ausführen (docs/APP.md).
          </>
        ) : (
          <>
            Dafür in Supabase <code>supabase/cron.sql</code> ausführen (README, Schritt 12.5).
          </>
        )}
      </span>
    </p>
  );
}

function StatusHero({ me, phase }: { me: Member; phase: PushPhase }) {
  const members = useActiveMembers();
  const deviceMember = usePush((s) => s.memberId);
  const error = usePush((s) => s.error);
  const s = STATUS[phase];
  const name = members.find((m) => m.id === deviceMember)?.name ?? me.name;
  const env = pushEnvironment();
  const [confirmOff, setConfirmOff] = useState(false);

  return (
    <Card material="hero" className="p-5 md:p-7" style={{ '--m-extra': `radial-gradient(80% 120% at 0% 0%, color-mix(in srgb, ${s.tint} 22%, transparent), transparent 65%)` } as React.CSSProperties}>
      <div className="flex items-start gap-4">
        <motion.div key={phase} className="hidden sm:block" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.moment}>
          <IconTile tint={s.tint} size={52}>
            {s.icon}
          </IconTile>
        </motion.div>
        <div className="min-w-0 flex-1" role="status" aria-live="polite">
          <h2 className="title text-[19px] leading-snug md:text-[22px]">{s.title}</h2>
          <p className="mt-1 text-[14.5px] text-muted">{s.text(name)}</p>
        </div>
        {(phase === 'on' || phase === 'off') && (
          <div className="shrink-0 pl-2 pt-1">
            <Switch
              label="Benachrichtigungen auf diesem Gerät"
              checked={phase === 'on'}
              onChange={async (v) => {
                if (v) {
                  const r = await enablePush(me.id);
                  if (r.ok) toast.success('Benachrichtigungen aktiviert.');
                } else setConfirmOff(true);
              }}
            />
          </div>
        )}
      </div>

      {phase === 'denied' && <DeniedHelp ios={env.ios} />}
      {phase === 'needs-install' && (
        <div className="mt-5">
          <InstallSteps />
        </div>
      )}
      {phase === 'off' && (
        <Button variant="primary" size="lg" icon={<Bell className="size-4" />} className="mt-5 w-full sm:w-auto" onClick={() => void enablePush(me.id)}>
          Benachrichtigungen aktivieren
        </Button>
      )}
      {phase === 'not-configured' && (
        <p className="mt-4 text-[13px] text-faint">
          Hinweis für die Einrichtung: GitHub-Variable <code>{IS_APP ? 'VITE_APP_VAPID_PUBLIC_KEY' : 'VITE_VAPID_PUBLIC_KEY'}</code> setzen und neu veröffentlichen.
        </p>
      )}
      {phase === 'on' && <SchedulerStatus />}
      {error && (phase === 'on' || phase === 'off') && (
        <p className="mt-4 flex items-start gap-2 rounded-[var(--nest,14px)] bg-[color-mix(in_srgb,var(--ss-danger)_10%,transparent)] px-3 py-2 text-[13px] text-danger">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
      <ConfirmDialog
        open={confirmOff}
        onClose={() => setConfirmOff(false)}
        title="Benachrichtigungen ausschalten?"
        confirmLabel="Ausschalten"
        onConfirm={async () => {
          setConfirmOff(false);
          await disablePush();
          toast.info('Benachrichtigungen ausgeschaltet.');
        }}
      >
        Dieses Gerät bekommt dann keine Erinnerungen mehr. Du kannst sie jederzeit wieder einschalten.
      </ConfirmDialog>
    </Card>
  );
}

function DeniedHelp({ ios }: { ios: boolean }) {
  const android = /Android/.test(navigator.userAgent);
  const steps = ios
    ? ['iPhone-Einstellungen öffnen', 'Mitteilungen → StudySpace', '„Mitteilungen erlauben“ einschalten', 'StudySpace neu öffnen']
    : android
      ? ['Lange auf das StudySpace-Symbol tippen → App-Info', 'Benachrichtigungen → erlauben', 'StudySpace neu öffnen']
      : ['Auf das Schloss-Symbol links in der Adressleiste klicken', 'Benachrichtigungen auf „Zulassen“ stellen', 'Seite neu laden'];
  return (
    <div className="mt-4">
      <ol className="flex flex-col gap-1.5 text-[13.5px]">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-2.5">
            <span className="num grid size-6 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--ss-warn)_18%,transparent)] text-[12px] font-semibold text-warn">{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      <Button size="sm" variant="glass" icon={<RefreshCw className="size-4" />} className="mt-4" onClick={() => location.reload()}>
        Neu prüfen
      </Button>
    </div>
  );
}

function Row({ icon, tint, title, hint, children }: { icon: ReactNode; tint: string; title: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-t border-line py-3.5 first:border-t-0 first:pt-1">
      <IconTile tint={tint} size={34}>
        {icon}
      </IconTile>
      <div className="min-w-0 flex-1">
        <p className="text-[14.5px] font-medium">{title}</p>
        <p className="text-[12.5px] text-muted">{hint}</p>
      </div>
      {children}
    </div>
  );
}

function Categories() {
  const prefs = usePush((s) => s.prefs);
  const toggle = (key: keyof PushPrefs) => (v: boolean) => void updatePushPrefs({ [key]: v });
  const all: { key: keyof PushPrefs; icon: ReactNode; tint: string; title: string; hint: string }[] = [
    { key: 'morning', icon: <Sunrise />, tint: '#F4B9A0', title: 'Morgendliche Lernübersicht', hint: `Um ${prefs.morningTime} Uhr: heutige Aufgaben und Hausaufgaben mit Abgabe heute/morgen` },
    { key: 'evening', icon: <AlarmClock />, tint: 'var(--ss-accent)', title: 'Offene Aufgaben', hint: `Um ${prefs.eveningTime} Uhr, nur wenn noch etwas offen ist oder morgen Abgabe ist` },
    { key: 'overdue', icon: <CircleAlert />, tint: 'var(--ss-warn)', title: 'Überfällige Aufgaben', hint: `Um ${prefs.overdueTime} Uhr – auch nicht abgehakte Hausaufgaben, nicht täglich dieselben` },
    { key: 'exams', icon: <GraduationCap />, tint: '#E8CB9D', title: 'Prüfungserinnerungen', hint: '7, 3 und 1 Tag vorher sowie 2 Stunden vor Beginn' },
    { key: 'homework', icon: <NotebookPen />, tint: '#F2C4DA', title: 'Neue Hausaufgaben', hint: 'Sofort, wenn jemand aus der Gruppe eine Hausaufgabe einträgt' },
    { key: 'planChanges', icon: <CalendarClock />, tint: '#A6DED7', title: 'Änderungen am Lernplan', hint: 'Neue Aufgaben, verschobene Lerntage, Prüfungstermine – gesammelt' },
    { key: 'groupSuccess', icon: <PartyPopper />, tint: '#CBB8F5', title: 'Gemeinsame Erfolge', hint: 'Wenn die Gruppe ein Modul zu 100 % geschafft hat' },
    { key: 'personalSuccess', icon: <Trophy />, tint: '#C3D7AD', title: 'Persönliche Erfolge', hint: 'Wenn du alle Aufgaben eines Moduls erledigt hast' },
    { key: 'badge', icon: <Sparkles />, tint: '#B4D3F2', title: 'Zahl am App-Symbol', hint: 'Offene Aufgaben als Badge (wo unterstützt)' },
  ];
  // Die App verschickt (noch) nur „neue Hausaufgabe“
  const items = IS_APP ? all.filter((it) => it.key === 'homework') : all;
  return (
    <Card className="p-5 md:p-6">
      <CardHeader title="Worüber informiert werden?" icon={<Bell />} />
      <div className="mt-3">
        {items.map((it) => (
          <Row key={it.key} icon={it.icon} tint={it.tint} title={it.title} hint={it.hint}>
            <Switch label={it.title} checked={prefs[it.key] as boolean} onChange={toggle(it.key)} />
          </Row>
        ))}
      </div>
    </Card>
  );
}

function TimeField({ label, value, onChange, note, warn }: { label: string; value: string; onChange: (v: string) => void; note?: string; warn?: string | null }) {
  return (
    <label className="flex items-center justify-between gap-3 border-t border-line py-3 text-[14.5px] first:border-t-0 first:pt-1">
      <span className="min-w-0">
        <span className="block">{label}</span>
        {note && <span className="block text-[12px] text-muted">{note}</span>}
        {warn && (
          <span className="block text-[12px] font-medium text-warn" data-testid="quiet-warning">
            {warn}
          </span>
        )}
      </span>
      <input
        type="time"
        className="field num !w-[118px] !min-h-10 shrink-0 !py-1.5 text-center"
        value={value}
        step={300}
        onChange={(e) => /^\d\d:\d\d$/.test(e.target.value) && onChange(e.target.value)}
        aria-label={label}
      />
    </label>
  );
}

function Times() {
  const prefs = usePush((s) => s.prefs);
  const set = (key: keyof PushPrefs) => (v: string) => void updatePushPrefs({ [key]: v });
  /** Liegt eine Uhrzeit in der Ruhezeit, sagt die App gleich, wann die Nachricht stattdessen kommt (wie der Server rechnet). */
  const shifted = (time: string) => {
    const target = timeToMinutes(time);
    if (!inQuietHours(target, prefs)) return null;
    return `Liegt in der Ruhezeit (${prefs.quietStart}–${prefs.quietEnd}) – kommt stattdessen um ${minutesToTime(effectiveMinute(target, prefs))} Uhr.`;
  };
  return (
    <Card className="p-5 md:p-6">
      <CardHeader title={IS_APP ? 'Ruhezeit' : 'Uhrzeiten & Ruhezeit'} subtitle="Europe/Berlin, inklusive Zeitumstellung" icon={<Moon />} />
      <div className="mt-3">
        {!IS_APP && (
          <>
            <TimeField label="Morgenübersicht" note="nur wenn heute etwas geplant oder abzugeben ist" value={prefs.morningTime} onChange={set('morningTime')} warn={shifted(prefs.morningTime)} />
            <TimeField label="Erinnerung an Offenes" note="nur wenn heute noch Aufgaben offen sind" value={prefs.eveningTime} onChange={set('eveningTime')} warn={shifted(prefs.eveningTime)} />
            <TimeField label="Überfällige Aufgaben" note="nur wenn etwas überfällig ist" value={prefs.overdueTime} onChange={set('overdueTime')} warn={shifted(prefs.overdueTime)} />
          </>
        )}
        <TimeField label="Ruhezeit ab" value={prefs.quietStart} onChange={set('quietStart')} />
        <TimeField label="Ruhezeit bis" value={prefs.quietEnd} onChange={set('quietEnd')} />
      </div>
      {IS_APP ? (
        <p className="mt-3 text-[12.5px] leading-relaxed text-muted">In der Ruhezeit bleibt dein Gerät still. Neue Hausaufgaben aus dieser Zeit kommen gesammelt, sobald sie endet.</p>
      ) : (
      <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
        In der Ruhezeit kommen keine normalen Erinnerungen: Abends werden sie auf 15 Minuten vor Beginn der Ruhezeit vorgezogen, morgens auf ihr Ende verschoben. Die Zeitsteuerung prüft alle 5 Minuten –
        eine Nachricht kann also bis zu 5 Minuten später kommen. Prüfungserinnerungen kommen bei frühen Terminen zum letzten erlaubten Zeitpunkt.
      </p>
      )}
    </Card>
  );
}

function TestCard({ phase }: { phase: PushPhase }) {
  const test = usePush((s) => s.test);
  const lastSuccessAt = usePush((s) => s.lastSuccessAt);
  const now = useNow(test.state === 'cooldown' ? 1000 : 60_000);
  const cooling = test.state === 'cooldown' && test.until > now;
  const wait = cooling ? Math.ceil((test.until - now) / 1000) : 0;
  const disabled = phase !== 'on' || test.state === 'sending' || cooling;
  const sentFlash = useFlash(test.state === 'accepted' ? test.at : null, 2200);

  return (
    <Card className="p-5 md:p-6" data-testid="push-test-card">
      <CardHeader title="Benachrichtigungen testen" subtitle="Echter Versand über den Server an dieses Gerät" icon={<Send />} />
      <Button
        variant="primary"
        size="lg"
        className="mt-5 w-full"
        icon={test.state === 'sending' ? undefined : <Send className="size-4" />}
        loading={test.state === 'sending'}
        done={sentFlash}
        doneLabel="Gesendet"
        disabled={disabled}
        onClick={() => void sendTestPush()}
      >
        {cooling ? `Erneut möglich in ${wait} s` : 'Testbenachrichtigung senden'}
      </Button>
      <div className="mt-3 min-h-[44px]" role="status" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p key={test.state + (phase === 'on' ? '' : phase)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }} className="flex items-start gap-2 text-[13px]">
            {phase !== 'on' ? (
              <span className="text-muted">
                {phase === 'denied' ? 'Berechtigung noch nicht erteilt.' : phase === 'off' ? 'Gerät noch nicht registriert – zuerst Benachrichtigungen aktivieren.' : 'Benachrichtigungen sind noch nicht eingerichtet.'}
              </span>
            ) : test.state === 'accepted' ? (
              <>
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                <span>
                  <strong>Vom Push-Dienst zum Versand angenommen.</strong> <span className="text-muted">Ob sie angekommen ist, siehst du auf deinem Gerät – eine Empfangsbestätigung gibt es bei Web Push nicht. Tipp: App dafür in den Hintergrund legen.</span>
                </span>
              </>
            ) : test.state === 'failed' ? (
              <>
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
                <span className="text-danger">Versand fehlgeschlagen: {test.message}</span>
              </>
            ) : cooling ? (
              <span className="text-muted">Kurze Pause zwischen zwei Tests (max. 10 pro Stunde).</span>
            ) : (
              <span className="flex items-center gap-2 text-muted">
                <CircleCheck className="size-4 text-success" aria-hidden /> Gerät erfolgreich registriert.
                {lastSuccessAt && ` Letzte Zustellung angenommen: ${formatInstant(lastSuccessAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.`}
              </span>
            )}
          </motion.p>
        </AnimatePresence>
      </div>
    </Card>
  );
}

function DeviceProfile({ me }: { me: Member }) {
  const members = useActiveMembers();
  const deviceMember = usePush((s) => s.memberId);
  return (
    <Card className="p-5 md:p-6">
      <CardHeader title="Für wen?" subtitle="Dieses Gerät erhält Erinnerungen für:" icon={<Smartphone />} />
      <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Lernprofil für Erinnerungen">
        {members.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={deviceMember === m.id}
            onClick={async () => {
              if (deviceMember === m.id) return;
              if (await setPushMember(m.id)) toast.success(`Dieses Gerät erhält jetzt Erinnerungen für ${m.name}.`);
            }}
            className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-[13.5px] font-medium transition-colors ${deviceMember === m.id ? 'lens' : 'text-muted hover:text-ink'}`}
          >
            <Avatar name={m.name} color={m.color} size={26} />
            {m.name}
            {m.id === me.id && <span className="text-[11px] font-normal text-faint">(aktiv)</span>}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[12px] text-faint">Mehrere Geräte pro Person sind möglich (z. B. iPhone und iPad).</p>
    </Card>
  );
}

function Preview() {
  return (
    <Card className="p-5 md:p-6">
      <CardHeader title="So sieht es aus" icon={<BellRing />} />
      <div className="mt-4">
        <LockScreenPreview title="Dein Lernplan für heute" body="Heute stehen 4 Aufgaben in Thermodynamik an. Du schaffst das!" when="Jetzt" />
      </div>
    </Card>
  );
}

function About() {
  return (
    <Card className="p-5 md:p-6">
      <CardHeader title="Gut zu wissen" icon={<ShieldCheck />} />
      <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-[13px] leading-relaxed text-muted">
        <li>
          {IS_APP
            ? 'Mitteilungen gehören zu deinem Konto und gelten für alle deine Lerngruppen. Beim Abmelden werden sie auf diesem Gerät beendet.'
            : 'Es gibt keine Anmeldung: Die Zuordnung „Gerät → Person“ ist eine Gerätepräferenz und keine geprüfte Identität.'}
        </li>
        <li>Erinnerungen werden vom Server verschickt – StudySpace muss dafür nicht geöffnet sein.</li>
        <li>Adresse und Schlüssel deines Abos sind öffentlich nicht auslesbar; nur der Server kann damit senden.</li>
        <li>iPhone/iPad: ab iOS/iPadOS 16.4, nur als Web-App vom Home-Bildschirm.</li>
      </ul>
    </Card>
  );
}
