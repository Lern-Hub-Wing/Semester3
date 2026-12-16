import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ArrowLeftRight, CircleX, Copy, Crown, Gauge, KeyRound, LogOut, RefreshCw, Send, Share2, Ticket, Trash2, UserMinus, Users, UsersRound } from 'lucide-react';
import { sendTestMail } from './mailTest';
import { TINT } from '../lib/tints';
import { getSupabase } from '../lib/supabase';
import { describeError } from '../lib/errors';
import { toast } from '../store/toast';
import { resync } from '../store/sync';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Avatar } from '../components/ui/Avatar';
import { Row, Section } from '../components/ui/SettingsCard';
import { ListGroup, ListRow } from '../components/ui/List';
import { useCurrentMember } from '../store/derived';
import { api, daysLeft, formatCode, GROUP_LIMITS, isValidCode, myPlanLabel, normalizeCode, passwordProblem, PLAN_NAMES, plusLabel, type GroupMember, type Usage } from './api';
import { PlanCheckout } from './PlanCheckout';
import { Link } from '../lib/router';
import { describeAuthError, inviteLink, refreshMe, reloadIntoGroup, signOut, updatePassword, useAccount } from './account';
import { useFlash } from '../hooks/useFlash';
import { HoldButton } from '../components/ui/HoldButton';

const sb = () => getSupabase();

/** Führt eine Aktion aus und meldet Fehler verständlich. */
function useAction() {
  const [busy, setBusy] = useState<string | null>(null);
  // Zuletzt erfolgreiche Aktion: der Knopf zeigt kurz den Haken (Erfolgsimpuls)
  const [ok, setOk] = useState<{ key: string; at: number } | null>(null);
  const run = useCallback(async (key: string, fn: () => Promise<unknown>, success?: string): Promise<boolean> => {
    setBusy(key);
    try {
      await fn();
      if (success) toast.success(success);
      setOk({ key, at: Date.now() });
      return true;
    } catch (err) {
      toast.error(describeError(err));
      return false;
    } finally {
      setBusy(null);
    }
  }, []);
  const flash = useFlash(ok?.at ?? null);
  const done = (key: string) => flash && ok?.key === key;
  return { busy, run, done };
}

/** Bestätigung mit Eingabe – nutzt den gemeinsamen ConfirmDialog. */
function ConfirmTyped({
  open, onClose, title, text, expected, label, action, onConfirm, busy,
}: {
  open: boolean; onClose: () => void; title: string; text: ReactNode; expected: string; label: string; action: string; onConfirm: (typed: string) => void; busy?: boolean;
}) {
  return (
    <ConfirmDialog open={open} onClose={onClose} title={title} confirmLabel={action} onConfirm={onConfirm} typed={expected} typedLabel={label} busy={busy} testId="confirm-typed">
      {text}
    </ConfirmDialog>
  );
}

// ---------------------------------------------------------------------
// Konto
// ---------------------------------------------------------------------

export function AccountSection() {
  const me = useAccount((s) => s.me);
  const member = useCurrentMember();
  const session = useAccount((s) => s.session);
  const user = session?.user;
  const providers = (user?.app_metadata?.providers as string[] | undefined) ?? [user?.app_metadata?.provider ?? 'email'];
  const hasPassword = providers.includes('email');
  const [name, setName] = useState(me?.display_name ?? '');
  const [nameOpen, setNameOpen] = useState(false);
  const [pw, setPw] = useState('');
  const [pwOpen, setPwOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { busy, run, done } = useAction();
  const providerNames = providers.map((p) => (p === 'email' ? 'E-Mail & Passwort' : p === 'google' ? 'Google' : p === 'apple' ? 'Apple' : p)).join(', ');
  const displayName = me?.display_name ?? member?.name ?? '';

  const saveName = () =>
    run(
      'name',
      async () => {
        await api.setDisplayName(sb(), name.trim());
        await refreshMe();
        await resync();
      },
      'Name gespeichert',
    );

  return (
    <div className="flex flex-col gap-6" data-testid="account-section">
      <div className="flex flex-col items-center pt-1 text-center">
        <Avatar name={displayName} color={member?.color ?? 'var(--ss-accent)'} size={76} ring />
        <p className="mt-3 text-[20px] font-semibold leading-tight">{displayName}</p>
        <p className="mt-0.5 text-[14px] text-muted [overflow-wrap:anywhere]">{user?.email}</p>
      </div>

      <ListGroup footer="Dein Name ist für alle in deinen Lerngruppen sichtbar.">
        <ListRow label="Name" value={displayName} onClick={() => (setName(displayName), setNameOpen(true))} testId="account-name" />
        <ListRow label="E-Mail" value={<span data-testid="account-email">{user?.email ?? '–'}</span>} />
        <ListRow label="Anmeldung" value={providerNames} />
      </ListGroup>

      {hasPassword && (
        <ListGroup>
          <ListRow plain icon={<KeyRound />} label="Passwort ändern" onClick={() => (setPw(''), setPwOpen(true))} testId="account-password" />
        </ListGroup>
      )}

      <ListGroup footer="Beendet die Anmeldung auf allen Geräten, auch auf diesem.">
        <ListRow label="Auf allen Geräten abmelden" accent onClick={() => void signOut('global')} testId="sign-out-everywhere" />
      </ListGroup>

      {/* Werkzeug für Admins: so sehen unsere E-Mails aus. Normale Nutzer sehen es nicht. */}
      {me?.is_admin && (
        <Section title="E-Mail testen (nur Admins)" hint="Schickt eine Beispiel-E-Mail „Dein Anmeldecode“ an deine Adresse.">
          <Row stacked label="An deine Adresse">
            <div className="flex flex-col gap-2 sm:flex-row">
              <TextField label="E-Mail-Adresse" value={user?.email ?? ''} readOnly className="flex-1" data-testid="mail-test-to" />
              <Button variant="glass" icon={<Send className="size-4" />} loading={busy === 'mail'} done={done('mail')} doneLabel="Gesendet" disabled={!user?.email} onClick={() => void run('mail', async () => void (await sendTestMail(sb(), user?.email ?? '')), `Test-E-Mail an ${user?.email} verschickt`)} data-testid="mail-test-send">
                Senden
              </Button>
            </div>
          </Row>
        </Section>
      )}

      <ListGroup
        footer={
          me?.is_admin
            ? 'Admin-Konten lassen sich hier nicht löschen.'
            : 'Löscht dein Konto endgültig. Eigene Lerngruppen ohne weitere Mitglieder werden mitgelöscht; sonst übernimmt das am längsten dabei gewesene Mitglied.'
        }
      >
        <ListRow label="Konto löschen" danger disabled={me?.is_admin} onClick={() => setDeleteOpen(true)} testId="account-delete" />
      </ListGroup>

      <Modal
        open={nameOpen}
        onClose={() => setNameOpen(false)}
        title="Name ändern"
        footer={
          <>
            <Button variant="ghost" onClick={() => setNameOpen(false)}>
              Abbrechen
            </Button>
            <Button variant="primary" loading={busy === 'name'} disabled={!name.trim() || name.trim() === me?.display_name} onClick={() => void saveName().then((ok) => ok && setNameOpen(false))} data-testid="account-name-save">
              Sichern
            </Button>
          </>
        }
      >
        <TextField label="Name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} data-autofocus />
      </Modal>

      <Modal
        open={pwOpen}
        onClose={() => setPwOpen(false)}
        title="Passwort ändern"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPwOpen(false)}>
              Abbrechen
            </Button>
            <Button
              variant="primary"
              loading={busy === 'pw'}
              disabled={!!passwordProblem(pw)}
              onClick={() =>
                void (async () => {
                  setPwOpen(false);
                  try {
                    await updatePassword(pw);
                    toast.success('Passwort geändert');
                  } catch (err) {
                    toast.error(describeAuthError(err));
                  }
                })()
              }
            >
              Speichern
            </Button>
          </>
        }
      >
        <TextField label="Neues Passwort" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} hint={passwordProblem(pw) ?? 'Passt.'} />
      </Modal>

      <ConfirmTyped
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Konto endgültig löschen?"
        text="Dein Konto und deine Anmeldung werden gelöscht. In Gruppen bleibt dein bisheriger Fortschritt anonym als „Ehemaliges Mitglied“ erhalten. Das lässt sich nicht rückgängig machen."
        expected={user?.email ?? ''}
        label="Zur Bestätigung deine E-Mail-Adresse"
        action="Endgültig löschen"
        busy={busy === 'delete'}
        onConfirm={(typed) =>
          void run('delete', async () => {
            await api.deleteAccount(sb(), typed);
            await signOut();
          })
        }
      />
    </div>
  );
}

// ---------------------------------------------------------------------
// Lerngruppe
// ---------------------------------------------------------------------

export function GroupSection() {
  const me = useAccount((s) => s.me);
  const group = me?.groups.find((g) => g.id === me.active_group_id) ?? null;
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [rename, setRename] = useState(group?.name ?? '');
  const [code, setCode] = useState('');
  const [newGroup, setNewGroup] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState<null | 'leave' | 'delete' | 'regenerate' | { remove: GroupMember }>(null);
  const { busy, run, done } = useAction();

  const load = useCallback(async () => {
    if (!group) return;
    try {
      const [m, u] = await Promise.all([api.groupMembers(sb(), group.id), api.usage(sb())]);
      setMembers(m);
      setUsage(u);
    } catch (err) {
      toast.error(describeError(err));
    }
  }, [group]);
  useEffect(() => {
    void load();
  }, [load]);

  if (!me || !group) return null;
  const owner = group.is_owner;
  const solo = group.kind === 'solo';
  const hasSolo = me.groups.some((g) => g.kind === 'solo');
  const link = group.invite_code ? inviteLink(group.invite_code) : null;
  const others = me.groups.filter((g) => g.id !== group.id);

  const copy = async () => {
    if (!link || !group.invite_code) return;
    try {
      await navigator.clipboard.writeText(`${link}\nCode: ${formatCode(group.invite_code)}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Kopieren nicht möglich – bitte den Code abschreiben.');
    }
  };
  const share = () => {
    if (!link || !group.invite_code) return;
    void navigator.share?.({ title: `Lerngruppe „${group.name}“`, text: `Tritt meiner Lerngruppe in StudySpace bei – Code ${formatCode(group.invite_code)}`, url: link }).catch(() => undefined);
  };

  const confirmGroupAction = () => {
    const c = confirm;
    if (c === 'leave') void run('leave', async () => (await api.leaveGroup(sb(), group.id), reloadIntoGroup()));
    else if (c === 'regenerate') void run('regen', async () => (await api.regenerateInvite(sb(), group.id), await refreshMe()), 'Neuer Code erstellt').then(() => setConfirm(null));
    else if (c && typeof c === 'object')
      void run('remove', async () => (await api.removeMember(sb(), group.id, c.remove.user_id), await load(), await refreshMe()), `${c.remove.name} entfernt`).then(() => setConfirm(null));
  };

  return (
    <div className="flex flex-col gap-5" data-testid="group-section">
      <Section title="Name & Zugang" icon={<Users />} tint={TINT.teal} hint={solo ? 'Dein persönlicher Lernbereich – nur du siehst ihn.' : owner ? 'Du verwaltest diese Gruppe.' : 'Lernplan, Prüfungen und Hausaufgaben teilt ihr; Fortschritt und Lernzeit bleiben persönlich.'}>
        <Row label={solo ? 'Lernbereich' : 'Gruppe'}>
          {owner ? (
            <div className="flex items-center gap-2">
              <input className="field w-full sm:w-56" value={rename} maxLength={60} onChange={(e) => setRename(e.target.value)} aria-label="Gruppenname" />
              <Button
                size="sm"
                variant="primary"
                loading={busy === 'rename'}
                done={done('rename')}
                doneLabel="Gesichert"
                disabled={!rename.trim() || rename.trim() === group.name}
                onClick={() => void run('rename', async () => (await api.renameGroup(sb(), group.id, rename.trim()), await refreshMe()), 'Gruppe umbenannt')}
              >
                Sichern
              </Button>
            </div>
          ) : (
            <span className="text-[14px] font-medium">{group.name}</span>
          )}
        </Row>
        <Row label="Zugang">
          <span className={`inline-flex items-center gap-1.5 text-[14px] ${group.has_plus ? 'text-accent' : 'text-muted'}`} data-testid="group-plus">
            <Crown className="size-4" aria-hidden /> {plusLabel(group)}
          </span>
        </Row>
      </Section>

      {!solo && owner && link && group.invite_code && (
        <Section title="Freunde einladen" icon={<Share2 />} tint={TINT.teal} hint="Mit Link oder Code treten andere kostenlos bei – höchstens 8 Personen inklusive dir.">
          <div className="flex flex-col gap-3" data-testid="invite-card">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted">Einladungscode</p>
              <p className="num select-all font-mono text-[28px] font-semibold tracking-[0.16em]" data-testid="invite-code">
                {formatCode(group.invite_code)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="primary" icon={<Copy className="size-4" />} done={copied} doneLabel="Kopiert" onClick={() => void copy()}>
                Link kopieren
              </Button>
              {typeof navigator !== 'undefined' && 'share' in navigator && (
                <Button size="sm" icon={<Share2 className="size-4" />} onClick={share}>
                  Teilen
                </Button>
              )}
              <Button size="sm" variant="ghost" icon={<RefreshCw className="size-4" />} onClick={() => setConfirm('regenerate')}>
                Neuer Code
              </Button>
            </div>
          </div>
        </Section>
      )}

      {!solo && (
      <Section title="Mitglieder" icon={<UsersRound />} tint={TINT.indigo} hint={`${members.length} von ${GROUP_LIMITS.members} Plätzen belegt.`}>
        <ul className="flex flex-col" data-testid="group-members">
          {members.map((m) => (
            <li key={m.user_id} className="flex items-center gap-3 border-t border-line py-2.5 first:border-t-0 first:pt-0 last:pb-0">
              <Avatar name={m.name} color={m.color} size={32} />
              <span className="min-w-0 flex-1 truncate text-[14.5px] font-medium">
                {m.name}
                {m.user_id === me.user_id && <span className="text-muted"> (du)</span>}
              </span>
              {m.role === 'owner' ? (
                <span className="text-[12px] font-semibold text-accent">Inhaber</span>
              ) : (
                owner && (
                  <Button size="sm" variant="ghost" icon={<UserMinus className="size-4" />} onClick={() => setConfirm({ remove: m })} aria-label={`${m.name} entfernen`}>
                    Entfernen
                  </Button>
                )
              )}
            </li>
          ))}
        </ul>
      </Section>
      )}

      {usage && (
        <Section title="Speicher" icon={<Gauge />} tint={TINT.slate} hint="Grenzen je Lerngruppe. Gelöschte Einträge zählen nicht und werden nach 7 Tagen endgültig entfernt.">
          <UsageRow label="Aktive Hausaufgaben" value={usage.homework} max={usage.homework_max} />
          <UsageRow label="Aktive Lernplaneinträge" value={usage.study_entries} max={usage.study_entries_max} />
          <UsageRow label="Mitglieder" value={usage.members} max={usage.members_max} />
        </Section>
      )}

      <Section title="Weitere Lernbereiche" icon={<ArrowLeftRight />} tint={TINT.slate}>
        {others.map((g) => (
          <Row key={g.id} label={g.kind === 'solo' ? 'Mein Lernbereich' : g.name} hint={g.kind === 'solo' ? `alleine · ${plusLabel(g)}` : `${g.members}/8 · ${plusLabel(g)}`} inline>
            <Button size="sm" loading={busy === `switch-${g.id}`} onClick={() => void run(`switch-${g.id}`, async () => (await api.switchGroup(sb(), g.id), reloadIntoGroup()))}>
              Wechseln
            </Button>
          </Row>
        ))}
        <Row label="Weiterer Gruppe beitreten" hint="Mit einem Einladungscode – kostenlos.">
          <div className="flex items-center gap-2">
            <input className="field w-full font-mono tracking-[0.12em] sm:w-40" value={code} placeholder="ABCD-2345" onChange={(e) => setCode(formatCode(e.target.value))} aria-label="Einladungscode" />
            <Button
              size="sm"
              disabled={!isValidCode(normalizeCode(code))}
              loading={busy === 'join'}
              onClick={() => void run('join', async () => (await api.joinGroup(sb(), normalizeCode(code)), reloadIntoGroup()))}
            >
              Beitreten
            </Button>
          </div>
        </Row>
        {!hasSolo && (me.level || !me.trial_used) && (
          <Row label="Eigener Lernbereich" hint={me.level ? 'Alleine lernen – in deinem Tarif enthalten.' : '14 Tage kostenlos alleine lernen.'} inline>
            <Button
              size="sm"
              loading={busy === 'solo'}
              onClick={() => void run('solo', async () => (await (me.level ? api.openSolo(sb()) : api.startTrial(sb())), reloadIntoGroup()))}
              data-testid="open-solo"
            >
              {me.level ? 'Öffnen' : 'Testen'}
            </Button>
          </Row>
        )}
        {!me.has_plus && (
          <Row label="Eigene Lerngruppe" hint="Mit dem Gruppenpass lernst du mit bis zu sieben Freunden." inline>
            <Link to="/einstellungen/plus" className="inline-flex h-9 items-center rounded-full px-3.5 text-[13px] font-medium glass mat-interactive">
              Gruppenpass
            </Link>
          </Row>
        )}
        {me.has_plus && (
          <Row label="Neue Gruppe erstellen" hint="Mit deinem Gruppenpass.">
            <div className="flex items-center gap-2">
              <input className="field w-full sm:w-44" value={newGroup} maxLength={60} placeholder="Name" onChange={(e) => setNewGroup(e.target.value)} aria-label="Name der neuen Gruppe" />
              <Button size="sm" disabled={!newGroup.trim()} loading={busy === 'create'} onClick={() => void run('create', async () => (await api.createGroup(sb(), newGroup.trim()), reloadIntoGroup()))}>
                Erstellen
              </Button>
            </div>
          </Row>
        )}
      </Section>

      <Section title={owner ? 'Löschen' : 'Verlassen'} icon={<LogOut />} tint={TINT.red}>
        {owner ? (
          <Row label={solo ? 'Lernbereich löschen' : 'Gruppe löschen'} hint={solo ? 'Löscht deinen Lernplan, Prüfungen, Hausaufgaben und Haken endgültig.' : 'Löscht Lernplan, Prüfungen, Hausaufgaben und alle Haken dieser Gruppe endgültig.'}>
            <Button size="sm" variant="danger" icon={<Trash2 className="size-4" />} onClick={() => setConfirm('delete')}>
              Gruppe löschen
            </Button>
          </Row>
        ) : (
          <Row label="Gruppe verlassen" hint="Dein Fortschritt bleibt als Verlauf in der Gruppe; du siehst die Inhalte danach nicht mehr.">
            <Button size="sm" variant="danger" icon={<LogOut className="size-4" />} onClick={() => setConfirm('leave')} data-testid="leave-group">
              Verlassen
            </Button>
          </Row>
        )}
      </Section>

      <Modal
        open={confirm === 'leave' || confirm === 'regenerate' || (typeof confirm === 'object' && confirm !== null)}
        onClose={() => setConfirm(null)}
        title={confirm === 'leave' ? 'Gruppe verlassen?' : confirm === 'regenerate' ? 'Neuen Code erzeugen?' : 'Mitglied entfernen?'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)}>
              Abbrechen
            </Button>
            {confirm === 'regenerate' ? (
              <Button variant="primary" loading={!!busy} onClick={confirmGroupAction}>
                Neuer Code
              </Button>
            ) : (
              // Verlassen/Entfernen lassen sich nicht mit einem Tipp auslösen: gedrückt halten
              <HoldButton loading={!!busy} onConfirm={confirmGroupAction}>
                {confirm === 'leave' ? 'Zum Verlassen halten' : 'Zum Entfernen halten'}
              </HoldButton>
            )}
          </>
        }
      >
        <p className="text-[14px] text-muted">
          {confirm === 'leave'
            ? 'Du kannst später mit einem neuen Einladungscode wieder beitreten.'
            : confirm === 'regenerate'
              ? 'Der bisherige Code und Link funktionieren danach nicht mehr. Bereits beigetretene Mitglieder bleiben.'
              : typeof confirm === 'object' && confirm
                ? `${confirm.remove.name} sieht die Inhalte der Gruppe danach nicht mehr. Bisherige Haken bleiben als Verlauf erhalten.`
                : null}
        </p>
      </Modal>

      <ConfirmTyped
        open={confirm === 'delete'}
        onClose={() => setConfirm(null)}
        title="Gruppe endgültig löschen?"
        text={<>Alle Inhalte von „{group.name}“ werden für alle Mitglieder gelöscht. Das lässt sich nicht rückgängig machen.</>}
        expected={group.name}
        label="Zur Bestätigung den Gruppennamen eingeben"
        action="Gruppe löschen"
        busy={busy === 'delete'}
        onConfirm={(typed) => void run('delete', async () => (await api.deleteGroup(sb(), group.id, typed), reloadIntoGroup()))}
      />
    </div>
  );
}

function UsageRow({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div className="border-t border-line py-3 first:border-t-0 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-3 text-[14px]">
        <span className="font-medium">{label}</span>
        <span className={`num ${pct >= 90 ? 'text-danger' : 'text-muted'}`}>
          {value} / {max}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--ss-text)_8%,transparent)]" aria-hidden>
        <div className="h-full rounded-full bg-[var(--ss-accent)]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
// Tarif & Abo
// ---------------------------------------------------------------------

export function PlusSection() {
  const me = useAccount((s) => s.me);
  const [tier, setTier] = useState<'solo' | 'group'>(me?.level === 'solo' || !me?.level ? 'solo' : 'group');
  const [pickOpen, setPickOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const { busy, run } = useAction();
  if (!me) return null;
  const group = me.groups.find((g) => g.id === me.active_group_id);
  const trialDays = me.plan === 'trial' ? daysLeft(me.plan_until) : null;
  const until = me.plan_until ? new Date(me.plan_until).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  const isBeta = me.plan_source === 'beta';
  const status =
    trialDays !== null
      ? `Testphase · noch ${trialDays} ${trialDays === 1 ? 'Tag' : 'Tage'}. Danach bleibt alles sichtbar; zum Bearbeiten Solo oder Gruppe wählen.`
      : me.plan
        ? me.auto_renew
          ? `Verlängert sich am ${until}`
          : until
            ? `Läuft bis ${until}`
            : 'Unbegrenzt'
        : null;

  return (
    <div className="flex flex-col gap-6" data-testid="plus-section">
      <div className="list-group px-4 py-4">
        <p className="text-[13px] text-muted">Dein Tarif</p>
        <p className={`mt-0.5 flex items-center gap-2 text-[22px] font-semibold leading-tight ${me.level ? 'text-accent' : ''}`} data-testid="own-plan">
          {me.level && <Crown className="size-5" aria-hidden />}
          {myPlanLabel(me)}
        </p>
        {status && <p className="mt-1 text-[14px] text-muted">{status}</p>}
      </div>

      {group && group.kind === 'team' && !group.is_owner && (
        <ListGroup footer="Den Gruppenpass bezahlt die Person, die die Gruppe verwaltet.">
          <ListRow label={`Gruppe „${group.name}“`} value={plusLabel(group)} />
        </ListGroup>
      )}

      <ListGroup footer="Läuft der Zugang ab, bleibt alles sichtbar. Neue Einträge und Änderungen gehen erst nach einer Verlängerung wieder; Haken und Fokuszeiten funktionieren weiter.">
        <ListRow plain icon={<ArrowLeftRight />} label={me.level ? 'Tarif ändern' : 'Tarif wählen'} onClick={() => setPickOpen(true)} testId="plan-change" />
        {isBeta && me.auto_renew && me.plan_id && <ListRow plain icon={<CircleX />} label="Abo kündigen" onClick={() => setCancelOpen(true)} testId="plan-cancel" />}
        <ListRow plain icon={<Ticket />} label="Code einlösen" to="/einstellungen/code" testId="settings-code" />
      </ListGroup>

      <Modal open={pickOpen} onClose={() => setPickOpen(false)} title={me.level ? 'Tarif ändern' : 'Tarif wählen'}>
        <div className="grid grid-cols-2 gap-2.5" role="tablist" aria-label="Tarif">
          {(['solo', 'group'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tier === t}
              onClick={() => setTier(t)}
              data-testid={`tier-${t}`}
              className={`rounded-[var(--nest,18px)] border p-3 text-left transition-colors ${tier === t ? 'border-[var(--ss-accent)] bg-[color-mix(in_srgb,var(--ss-accent)_10%,transparent)]' : 'border-line'}`}
            >
              <p className="text-[14px] font-semibold">{t === 'solo' ? 'Solo' : 'Gruppe'}</p>
              <p className="text-[12px] text-muted">{t === 'solo' ? 'ab 2,49 € / Monat' : 'ab 4,99 € / Monat · bis 8 Personen'}</p>
            </button>
          ))}
        </div>
        <div className="settings-card mt-3">
          <PlanCheckout key={tier} tier={tier} onDone={(r) => (setPickOpen(false), r.group_id || tier === 'group' ? reloadIntoGroup() : undefined)} />
        </div>
        <p className="list-group-footer">
          Monatstarife verlängern sich monatlich, solange nicht gekündigt wird. Semesterpässe enden nach sechs Monaten automatisch. Lifetime zahlst du einmal und behältst es für immer.
          {tier === 'group' && ' Nach dem Kauf erstellst du unter „Lerngruppe“ deine Gruppe.'}
        </p>
      </Modal>

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title={`${PLAN_NAMES[me.plan ?? ''] ?? 'Abo'} kündigen?`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCancelOpen(false)}>
              Behalten
            </Button>
            <HoldButton
              loading={busy === 'cancel'}
              onConfirm={() => void run('cancel', async () => (await api.betaCancel(sb(), me.plan_id!), await refreshMe(), setCancelOpen(false)), 'Gekündigt – läuft bis zum Ende des Zeitraums')}
            >
              Zum Kündigen halten
            </HoldButton>
          </>
        }
      >
        <p className="text-[14px] text-muted">Du behältst den Zugang bis {until}. Danach bleibt alles sichtbar, nur Bearbeiten ist gesperrt.</p>
      </Modal>
    </div>
  );
}
