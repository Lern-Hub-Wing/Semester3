import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import { Bell, BellRing, Clock3, Search, Trash2 } from 'lucide-react';
import { IS_APP } from '../../lib/edition';
import { useAccount } from '../../app/account';
import { Link, navigate, takeRestoredScroll, useLocation } from '../../lib/router';
import { useAppName, useCurrentMember, useTaskViews } from '../../store/derived';
import { useData } from '../../store/data';
import { usePush } from '../../store/push';
import { isDone } from '../../lib/progress';
import { useToday } from '../../hooks/useToday';
import { Logo, LogoMark } from '../Logo';
import { Greeting } from './Greeting';
import { DecodeText } from '../ui/DecodeText';
import { IconButton } from '../ui/Button';
import { NAV, isActive } from './nav';
import { LiquidTabBar } from './LiquidTabBar';
import { haptic } from '../../lib/haptics';
import { prefersReducedMotion } from '../../lib/motion';
import { startStudyMode } from '../../lib/studyModeStart';
import { ProfileMenu } from './ProfileMenu';
import { OfflineBanner, StatusPill } from './StatusPill';
import { Ambient } from './Ambient';
import { WeatherLayer } from '../weather/WeatherLayer';
import { openSearchFrom } from '../SearchPalette';

export { Ambient };

/** Ebenen über der Seite (Fokus, Hausaufgaben-Zähler): die Seite darunter bleibt stehen */
const isOverlayPath = (p: string) => p === '/fokus' || p.startsWith('/fokus/') || p.startsWith('/hausaufgaben/fokus/');

/**
 * Seitenübergang: Schlüssel und Richtung.
 * Tiefer (z. B. Einstellungen → Unterseite, Fach öffnen) schiebt von rechts herein,
 * zurück von links; zwischen Hauptseiten wird weich eingeblendet.
 */
function usePageTransition(path: string): { key: string; dir: 'push' | 'pop' | null } {
  const prev = useRef<{ key: string; depth: number; dir: 'push' | 'pop' | null }>({ key: '', depth: 0, dir: null });
  if (isOverlayPath(path)) return prev.current;
  const parts = path.split('/').filter(Boolean);
  // Einstellungen am breiten Bildschirm: Liste + Detail nebeneinander – dort wechselt nur der Detailbereich
  const masterDetail = parts[0] === 'einstellungen' && typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches;
  const key = parts.slice(0, masterDetail ? 1 : 2).join('/');
  if (key === prev.current.key) return prev.current;
  const depth = Math.min(parts.length, 2);
  const sameSection = parts[0] === prev.current.key.split('/')[0] && prev.current.key !== '';
  const dir = sameSection && depth !== prev.current.depth ? (depth > prev.current.depth ? 'push' : 'pop') : null;
  prev.current = { key, depth, dir };
  return prev.current;
}

/** Rahmen der App: Glas-Seitenleiste (Tablet/Desktop), schwebende Tab-Leiste (Smartphone). */
export function AppShell({ children, inert = false }: { children: ReactNode; inert?: boolean }) {
  const { path } = useLocation();
  const appName = useAppName();
  const me = useCurrentMember();

  const page = usePageTransition(path);

  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Neue Seite beginnt oben (Filter-/Datumswechsel innerhalb einer Seite behalten die Position).
  // Zurück: dort weitermachen, wo man war – auch wenn die Seite erst nachlädt.
  useLayoutEffect(() => {
    const y = takeRestoredScroll();
    if (y === null || y < 4) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }
    let tries = 0;
    let raf = 0;
    const go = () => {
      window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
      if (Math.abs(window.scrollY - y) > 2 && tries++ < 40) raf = requestAnimationFrame(go);
    };
    go();
    return () => cancelAnimationFrame(raf);
  }, [page.key]);

  const navRef = useRef<HTMLElement>(null);
  const soloSpace = useAccount((s) => s.me?.groups.find((g) => g.id === s.me?.active_group_id)?.kind === 'solo');
  // App, alleine lernen: kein Team-Eintrag
  const mainNav = NAV.filter((n) => n.group === 'main' && !(IS_APP && soloSpace && n.to === '/team'));
  const toolNav = NAV.filter((n) => n.group === 'tools');

  return (
    // „inert“: unter dem Fokus-Vollbild nicht bedienbar und für Screenreader ausgeblendet
    <div className="relative min-h-dvh" inert={inert}>
      <Ambient color={me?.color} />
      {/* Wetter hinter den Karten */}
      <WeatherLayer />
      <div aria-hidden className="top-fade" />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-xl focus:bg-surface focus:px-4 focus:py-2">
        Zum Inhalt springen
      </a>

      {/* Seitenleiste: flach, mit Trennlinie; kompakt auf Tablets, ausführlich auf dem Desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[92px] flex-col md:flex lg:w-[248px]">
        <div className="ss-sidebar flex h-full flex-col px-2.5 pb-4 pt-5 lg:px-4">
          <Link to="/" className="mb-7 flex items-center justify-center px-2 lg:justify-start lg:px-3" aria-label={`${appName} – Dashboard`}>
            <span className="lg:hidden">
              <LogoMark size={34} />
            </span>
            <span className="hidden lg:inline-flex">
              <Logo name={appName} size={30} />
            </span>
          </Link>
          <nav ref={navRef} aria-label="Hauptnavigation" className="scroll-thin relative flex flex-1 flex-col gap-1 overflow-y-auto">
            <NavGlide navRef={navRef} path={path} />
            {mainNav.map((item) => (
              <SideLink key={item.to} item={item} active={isActive(path, item.to)} />
            ))}
            <span className="mx-2 my-3 h-px bg-[var(--ss-edge)]" aria-hidden />
            {toolNav.map((item) => (
              <SideLink key={item.to} item={item} active={isActive(path, item.to)} />
            ))}
          </nav>
          <div className="mt-2 flex flex-col gap-0.5">
            <SideAction icon={<Clock3 className="size-[18px]" strokeWidth={1.75} />} label="Lernmodus" onClick={startStudyMode} />
            <SideAction icon={<Trash2 className="size-[18px]" strokeWidth={1.75} />} label="Papierkorb" onClick={() => navigate('/papierkorb')} />
          </div>
        </div>
      </aside>

      <div className="relative z-10 md:pl-[92px] lg:pl-[248px]">
        <header className="sticky top-0 z-20 flex items-center justify-end gap-2 px-4 pb-2 pt-[max(calc(env(safe-area-inset-top)+6px),16px)] md:px-6 md:pt-4 lg:px-8">
          {/* Weich auslaufende Glasfläche hinter den Knöpfen – nur sichtbar, sobald gescrollt wird */}
          <span aria-hidden className={`header-fade pointer-events-none absolute inset-x-0 top-0 -bottom-6 -z-10 transition-opacity duration-300 ${scrolled ? 'opacity-100' : 'opacity-0'}`} />
          {/* Links: Handy – Logo; Desktop-Dashboard – Begrüßung */}
          <div className="min-w-0 flex-1">
            <span className="md:hidden" data-testid="mobile-logo">
              <Logo name={appName} size={28} />
            </span>
            {path === '/' && <HeaderGreeting />}
          </div>
          <span className="hidden md:contents">
            <StatusPill quiet />
          </span>
          <IconButton label="Suche öffnen" variant="glass" size="sm" className="!size-10 !rounded-full" onClick={(e) => openSearchFrom(e.currentTarget)}>
            <Search className="size-[18px]" />
          </IconButton>
          {!IS_APP && <BellButton />}
          <ProfileMenu />
        </header>
        <main id="main" className="pb-tabbar mx-auto w-full max-w-[1360px] px-4 pt-2 md:px-6 lg:px-8">
          <OfflineBanner />
          {/* CSS-Übergang statt JS-Animation: läuft zuverlässig auch bei nachgeladenen Seiten */}
          <div key={page.key} className={`ss-page ${page.dir ? `ss-page--${page.dir}` : ''}`}>
            {children}
          </div>
        </main>
      </div>

      <LiquidTabBar />
    </div>
  );
}

/** Begrüßung in der Kopfzeile des Dashboards (Tablet/Desktop) */
function HeaderGreeting() {
  return (
    <div className="hidden md:block" data-testid="header-greeting">
      <Greeting className="text-[13px] font-medium text-muted" />
      <p className="title text-[22px] leading-tight lg:text-[26px]">
        <DecodeText text="Bereit für Fokus?" />
      </p>
    </div>
  );
}

/** Glocke: führt zu den Benachrichtigungen; leuchtet, wenn sie auf diesem Gerät aktiv sind */
function BellButton() {
  const on = usePush((s) => s.phase === 'on');
  return (
    <IconButton label={on ? 'Benachrichtigungen (aktiv)' : 'Benachrichtigungen'} variant="glass" size="sm" className="relative !size-10 !rounded-full" onClick={() => navigate('/einstellungen/benachrichtigungen')}>
      {on ? <BellRing className="size-[18px]" /> : <Bell className="size-[18px]" />}
      {on && <span aria-hidden className="absolute right-[9px] top-[9px] size-2 rounded-full bg-[var(--ss-accent)] shadow-[0_0_0_2px_var(--ss-bg)]" />}
    </IconButton>
  );
}

/** Offene Aufgaben heute + überfällig für das aktive Profil (Badge in der Seitenleiste) */
function useOpenBadge(): number {
  const me = useCurrentMember();
  const views = useTaskViews();
  const completions = useData((s) => s.task_completions);
  const today = useToday();
  return useMemo(() => (me ? views.filter((v) => v.date <= today && !isDone(completions, v.task.id, me.id)).length : 0), [me, views, completions, today]);
}

/**
 * Markierung der aktiven Seite, die zwischen den Einträgen gleitet: Die vordere
 * Kante läuft voraus, die hintere zieht etwas später nach – die Pille streckt
 * sich kurz und zieht sich am Ziel wieder zusammen.
 */
const LEAD = { type: 'spring', stiffness: 520, damping: 38, mass: 0.7 } as const;
const TRAIL = { type: 'spring', stiffness: 330, damping: 32, mass: 0.85 } as const;
function NavGlide({ navRef, path }: { navRef: RefObject<HTMLElement | null>; path: string }) {
  const top = useMotionValue(0);
  const bottom = useMotionValue(0);
  const height = useTransform(() => bottom.get() - top.get());
  const [shown, setShown] = useState(false);
  const placed = useRef(false);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const measure = (glide: boolean) => {
      const el = nav.querySelector<HTMLElement>('a[aria-current="page"]');
      setShown(!!el);
      if (!el) return;
      const t = el.offsetTop;
      const b = t + el.offsetHeight;
      if (!glide || !placed.current || prefersReducedMotion()) {
        top.jump(t);
        bottom.jump(b);
        placed.current = true;
        return;
      }
      const down = t > top.get();
      animate(top, t, down ? TRAIL : LEAD);
      animate(bottom, b, down ? LEAD : TRAIL);
    };
    measure(true);
    // Größenwechsel (Tablet ↔ Desktop): ohne Gleiten neu anlegen. Der Beobachter meldet sich
    // gleich beim Anmelden einmal – das darf das laufende Gleiten nicht abbrechen.
    let size = `${nav.clientWidth}x${nav.clientHeight}`;
    const ro = new ResizeObserver(() => {
      const next = `${nav.clientWidth}x${nav.clientHeight}`;
      if (next === size) return;
      size = next;
      measure(false);
    });
    ro.observe(nav);
    return () => ro.disconnect();
  }, [navRef, path, top, bottom]);

  if (!shown) return null;
  return <motion.span aria-hidden className="side-lens pointer-events-none absolute inset-x-0 rounded-[12px]" style={{ top, height }} />;
}

function SideLink({ item, active }: { item: (typeof NAV)[number]; active: boolean }) {
  const open = useOpenBadge();
  const badge = item.to === '/lernplan' && open > 0 ? open : null;
  return (
    <Link
      to={item.to}
      aria-current={active ? 'page' : undefined}
      onClick={() => haptic('tap')}
      title={item.label}
      data-tour={`nav-${item.to.replace(/^\//, '') || 'home'}`}
      className={`nav-item group relative flex flex-col items-center gap-1 rounded-[12px] px-1 py-2.5 text-[10.5px] font-medium lg:flex-row lg:gap-3 lg:px-3 lg:py-[9px] lg:text-[14.5px] ${
        active ? 'text-ink' : 'text-muted hover:text-ink'
      }`}
    >
      <item.icon className={`nav-item-icon relative size-[21px] lg:size-[19px] ${active ? 'text-accent' : ''}`} strokeWidth={active ? 2.1 : 1.75} aria-hidden />
      <span className="relative max-w-full truncate lg:hidden">{item.short ?? item.label}</span>
      <span className="relative hidden lg:inline">{item.label}</span>
      {badge !== null && (
        <span className="num relative ml-auto hidden min-w-[22px] rounded-full bg-[color-mix(in_srgb,var(--ss-accent)_18%,transparent)] px-1.5 py-0.5 text-center text-[11px] font-semibold text-accent lg:inline-block" aria-label={`${badge} offen`}>
          {badge}
        </span>
      )}
    </Link>
  );
}

function SideAction({ icon, label, hint, onClick }: { icon: ReactNode; label: string; hint?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="nav-item flex flex-col items-center gap-1 rounded-[12px] px-1 py-2 text-[10.5px] font-medium text-muted hover:text-ink lg:flex-row lg:gap-3 lg:px-3 lg:text-[13.5px]"
    >
      <span className="nav-item-icon">{icon}</span>
      <span>{label}</span>
      {hint && <kbd className="ml-auto hidden rounded-md border border-line px-1.5 text-[10px] lg:inline">{hint}</kbd>}
    </button>
  );
}

export function QuickAction({ icon, tint, label, hint, onClick, testId }: { icon: ReactNode; tint: string; label: string; hint: string; onClick: () => void; testId?: string }) {
  return (
    <motion.button
      type="button"
      data-testid={testId}
      whileTap={{ scale: 0.97 }}
      onClick={() => {
        haptic('tap');
        onClick();
      }}
      className="quick-action"
    >
      <span className="list-row-icon" style={{ '--row-tint': tint } as React.CSSProperties} aria-hidden>
        {icon}
      </span>
      <span>
        <span className="block leading-tight">{label}</span>
        <span className="block text-[12px] font-normal text-muted">{hint}</span>
      </span>
    </motion.button>
  );
}

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 md:mb-8">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
        <h1 className="display text-[32px] md:text-[44px]">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-[15px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
