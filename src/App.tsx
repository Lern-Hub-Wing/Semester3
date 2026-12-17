import { lazy, Suspense, useEffect } from 'react';
import { AnimatePresence, LayoutGroup, MotionConfig } from 'motion/react';
import { config } from './lib/config';
import { FILES_ENABLED, IS_APP } from './lib/edition';
import { purgeTrashOnce } from './lib/trashPurge';
import { DesignChooser } from './components/DesignChooser';
import { MoveWelcome } from './app/MoveWelcome';
import { AppGate, PlusBanner } from './app/AppGate';
import { useAccount } from './app/account';
import { Splash } from './app/AuthScreen';
import { EASE_OUT } from './lib/motion';
import { matchPath, navigate, setRoutePreloader, useLocation } from './lib/router';
import { useAppearance } from './hooks/useAppearance';
import { useData } from './store/data';
import { installResumePrompt, useSession } from './store/session';
import { startSync } from './store/sync';
import { AppShell } from './components/layout/AppShell';
import { Toasts } from './components/ui/Toasts';
import { PageSkeleton } from './components/ui/Skeleton';
import { ProfilePicker } from './pages/ProfilePicker';
import { Dashboard } from './pages/Dashboard';
import { Setup } from './pages/Setup';
import { EntryEditor } from './components/EntryEditor';
import { HomeworkEditor } from './components/homework/HomeworkEditor';
import { MiniPlayer } from './components/music/MiniPlayer';
import { MoveTaskDialog } from './components/MoveTaskDialog';
import { SearchPalette } from './components/SearchPalette';
import { AttachmentPreview } from './components/Attachments';
import { CelebrationWatcher, HomeworkFinishWatcher } from './components/Celebration';
import type { Member } from './lib/types';
import { installSpotlight } from './lib/spotlight';
import { installOriginTracking } from './lib/origin';
import { ExpandLayer } from './components/ui/ExpandLayer';
import { FocusWatcher } from './components/FocusTimer';
import { installAutoPause } from './store/autoPause';
import { MountainFlight } from './components/landscape/MountainFlight';
import { movedTarget, redirectToApp, rememberMoved, stayOnSite } from './components/layout/MovedScreen';
import { rememberReturnPath, returnPath } from './lib/focusReturn';
import { PushMemberSwitch, PushOnboarding } from './components/PushOnboarding';
import { BadgeSync } from './components/BadgeSync';
import { initPush } from './store/push';
import { useActiveMembers, useCurrentMember } from './store/derived';

// Seltener genutzte Seiten werden erst bei Bedarf geladen (kleineres Start-Bundle).
const loadPlan = () => import('./pages/Plan');
const loadModules = () => import('./pages/Modules');
const loadTeam = () => import('./pages/Team');
const loadSettings = () => import('./pages/Settings');
const Plan = lazy(() => loadPlan().then((m) => ({ default: m.Plan })));
const Modules = lazy(() => loadModules().then((m) => ({ default: m.Modules })));
const ModuleDetail = lazy(() => loadModules().then((m) => ({ default: m.ModuleDetail })));
const Team = lazy(() => loadTeam().then((m) => ({ default: m.Team })));
const MemberDetail = lazy(() => loadTeam().then((m) => ({ default: m.MemberDetail })));
const Settings = lazy(() => loadSettings().then((m) => ({ default: m.Settings })));
const Trash = lazy(() => import('./pages/Trash').then((m) => ({ default: m.Trash })));
const HelpPage = lazy(() => import('./app/HelpPage').then((m) => ({ default: m.HelpPage })));
const AiPlan = lazy(() => import('./app/AiPlan').then((m) => ({ default: m.AiPlan })));
const Activity = lazy(() => import('./pages/Activity').then((m) => ({ default: m.Activity })));
const loadFocus = () => import('./pages/Focus');
const FocusLazy = lazy(() => loadFocus().then((m) => ({ default: m.Focus })));
/** Vorab geladene Fokusansicht – wird dann direkt (ohne Suspense-Verzögerung) gezeigt */
let FocusReady: (typeof import('./pages/Focus'))['Focus'] | null = null;
function preloadFocus() {
  void loadFocus().then((m) => {
    FocusReady = m.Focus;
  });
}
function FocusView() {
  if (FocusReady) return <FocusReady />;
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-[#0b0c1c]" />}>
      <FocusLazy />
    </Suspense>
  );
}
const loadAnalytics = () => import('./pages/Analytics');
const loadMusic = () => import('./pages/Music');
const loadHomework = () => import('./pages/Homework');
const Analytics = lazy(() => loadAnalytics().then((m) => ({ default: m.Analytics })));
const Music = lazy(() => loadMusic().then((m) => ({ default: m.Music })));
const Homework = lazy(() => loadHomework().then((m) => ({ default: m.Homework })));

// Aufklappende Karten (lib/expandNav): Zielseite schon während der Bewegung laden
setRoutePreloader((to) => {
  const path = to.split('?')[0]!;
  const first = `/${path.split('/').filter(Boolean)[0] ?? ''}`;
  const map: Record<string, () => Promise<unknown>> = {
    '/lernplan': loadPlan,
    '/faecher': loadModules,
    '/team': loadTeam,
    '/einstellungen': loadSettings,
    '/analyse': loadAnalytics,
    '/musik': loadMusic,
    '/hausaufgaben': loadHomework,
  };
  void map[first]?.();
});
const HomeworkFocus = lazy(() => import('./pages/HomeworkFocus').then((m) => ({ default: m.HomeworkFocus })));
const StudyMode = lazy(() => import('./pages/StudyMode').then((m) => ({ default: m.StudyMode })));

function RedirectTo({ to }: { to: string }) {
  useEffect(() => navigate(to, { replace: true }), [to]);
  return null;
}

function Routes({ me, path }: { me: Member; path: string }) {
  const soloSpace = useAccount((s) => s.me?.groups.find((g) => g.id === s.me?.active_group_id)?.kind === 'solo');
  let p: Record<string, string> | null;
  // Allein lernen: keine Team-Seite – Statistik ist dort die passende Übersicht
  if (IS_APP && soloSpace && (path === '/team' || path.startsWith('/team/'))) return <RedirectTo to="/analyse" />;
  if (path === '/' || path === '') return <Dashboard me={me} />;
  if (path === '/lernplan') return <Plan me={me} />;
  if (path === '/faecher') return <Modules me={me} />;
  if ((p = matchPath('/faecher/:id', path))) return <ModuleDetail id={p.id} me={me} />;
  if (path === '/team') return <Team me={me} />;
  if ((p = matchPath('/team/:id', path))) return <MemberDetail id={p.id} me={me} />;
  // Prüfungen gehören seit 4.1 zu den Fächern – alte Links führen dorthin
  if (path === '/pruefungen') return <RedirectTo to="/faecher" />;
  // Die App hat keine Dateien – alte Links führen zum Dashboard
  // Materialien (Datei-Uploads) gibt es nicht mehr – alte Links führen zum Dashboard
  if (path === '/materialien') return <RedirectTo to="/" />;
  if (path === '/einstellungen') return <Settings />;
  if ((p = matchPath('/einstellungen/:section', path))) return <Settings section={p.section} />;
  if (path === '/hausaufgaben') return <Homework me={me} />;
  if (path === '/musik') return <Music />;
  if (path === '/analyse') return <Analytics me={me} />;
  if (path === '/papierkorb') return <Trash />;
  if (path === '/verlauf') return <Activity />;
  // Hilfe & Feedback gibt es nur in der App (Feedback landet im Admin-Bereich)
  if (path === '/hilfe') return IS_APP ? <HelpPage /> : <RedirectTo to="/" />;
  if (path === '/ki-lernplan') return IS_APP ? <AiPlan /> : <RedirectTo to="/lernplan" />;
  return <Dashboard me={me} />;
}

function Main() {
  const { path } = useLocation();
  const me = useCurrentMember();
  const phase = useData((s) => s.phase);
  const select = useSession((s) => s.select);
  const activeId = useSession((s) => s.activeMemberId);
  const members = useActiveMembers();

  const isFocus = path === '/fokus' || path === '/fokus/vollbild';
  // Hausaufgaben-Zähler: eigene Vollbild-Ebene wie der Fokus
  const hwFocusId = path.startsWith('/hausaufgaben/fokus/') ? path.slice('/hausaufgaben/fokus/'.length) : null;
  const overlay = isFocus || hwFocusId !== null;

  // Letzte Seite merken: „Fokus schließen“ führt dorthin zurück
  useEffect(() => rememberReturnPath(path), [path]);

  // Fokus-Ansicht vorab laden, damit sie beim Antippen ohne Wartezeit erscheint
  useEffect(() => {
    const t = setTimeout(preloadFocus, 1200);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    startSync();
    // App: Lernprofil kommt aus dem Konto – keine Profilwahl, keine Push-Anbindung an das alte Projekt
    if (!IS_APP) installResumePrompt();
    installSpotlight();
    // Ebenen und Dialoge wachsen aus dem angetippten Element (lib/origin)
    installOriginTracking();
    // Timer/Zähler pausieren, wenn StudySpace verlassen wird (Tab, App, Sperrbildschirm)
    installAutoPause();
    // Papierkorb: Einträge älter als 7 Tage endgültig entfernen (Server prüft das Alter)
    purgeTrashOnce();
    if (!IS_APP) void initPush();
  }, []);

  // Gewähltes Profil wurde deaktiviert oder existiert nicht mehr → zurück zur Auswahl
  useEffect(() => {
    if (!IS_APP && phase === 'ready' && activeId && (!me || !me.is_active)) select(null);
  }, [phase, activeId, me, select]);

  // Umzug: Die Seite leitet auf die App um (Einstellungen → Umzug in die App)
  const movedTo = useData((s) => (IS_APP ? null : movedTarget(s.app_settings.moved_to_app?.value)));
  // jedes Mal frisch lesen: wer die Umleitung gerade selbst eingeschaltet hat, bleibt
  const stay = stayOnSite();
  const settingsReady = useData((s) => s.phase === 'ready');
  // Umgezogen: sofort und ohne Zwischenfenster zur App (Ziel wird gemerkt → nächstes Mal noch vor dem Laden)
  useEffect(() => {
    if (IS_APP || !settingsReady) return;
    if (movedTo && !stay) redirectToApp(movedTo);
    else if (!movedTo) rememberMoved(null);
  }, [movedTo, stay, settingsReady]);
  if (movedTo && !stay) return <div className="fixed inset-0 bg-[var(--ss-canvas)]" data-testid="moved-redirect" />;

  return (
    <LayoutGroup>
      <AnimatePresence mode="wait">
        {!me || !me.is_active ? (
          IS_APP ? (
            <Splash key="splash" />
          ) : (
            <ProfilePicker key="picker" />
          )
        ) : path === '/lernmodus' ? (
          // Lernmodus: Vollbild ohne App-Rahmen
          <Suspense key="study" fallback={<div className="fixed inset-0 bg-[#0C1018]" />}>
            <StudyMode />
          </Suspense>
        ) : (
          <AppShell key="app" inert={overlay}>
            {IS_APP && <PlusBanner />}
            <Suspense fallback={<PageSkeleton />}>
              {/* Unter dem Fokus bleibt die vorige Seite stehen */}
              <Routes me={me} path={overlay ? returnPath() : path} />
            </Suspense>
          </AppShell>
        )}
      </AnimatePresence>
      {/* Fokus: eigene Ebene über der App – öffnet sofort im Vollbild, ohne erst die Seite zu wechseln */}
      <AnimatePresence>
        {me && me.is_active && isFocus && (
          // Der angetippte Knopf spannt sich zur Fokus-Ansicht auf (und schrumpft beim Schließen zurück)
          <ExpandLayer key="focus" testId="focus-layer">
            <FocusView />
          </ExpandLayer>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {me && me.is_active && hwFocusId && (
          <ExpandLayer key={`hwfocus-${hwFocusId}`} testId="hwfocus-layer">
            <Suspense fallback={<div className="fixed inset-0 bg-[#0b0c1c]" />}>
              <HomeworkFocus homeworkId={hwFocusId} me={me} />
            </Suspense>
          </ExpandLayer>
        )}
      </AnimatePresence>
      <MountainFlight />
      {me && <CelebrationWatcher />}
      {me && <HomeworkFinishWatcher />}
      {/* Erster Start auf diesem Gerät: Design wählen (Lila oder Graphit) */}
      {me && me.is_active && <DesignChooser />}
      {/* App: persönliche Begrüßung nach dem Einlösen eines Umzugs-Codes */}
      {IS_APP && me && me.is_active && <MoveWelcome />}
      {me && <FocusWatcher />}
      {!IS_APP && me && me.is_active && <PushOnboarding me={me} />}
      {!IS_APP && me && me.is_active && <PushMemberSwitch me={me} members={members} />}
      {me && <BadgeSync me={me} />}
      <EntryEditor />
      {me && <HomeworkEditor />}
      {me && <MiniPlayer />}
      <MoveTaskDialog />
      <SearchPalette />
      {FILES_ENABLED && <AttachmentPreview />}
    </LayoutGroup>
  );
}

export default function App() {
  const { reducedMotion } = useAppearance();
  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'never'} transition={{ ease: EASE_OUT }}>
      {config.isConfigured && !config.usesForbiddenKey ? (
        IS_APP ? (
          <AppGate>
            <Main />
          </AppGate>
        ) : (
          <Main />
        )
      ) : (
        <Setup />
      )}
      <Toasts />
    </MotionConfig>
  );
}
