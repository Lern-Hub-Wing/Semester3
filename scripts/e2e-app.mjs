// Browsertests der NEUEN App (/app/) und des Admin-Bereichs (/app/admin/)
// gegen eine nachgebildete Supabase-API (scripts/mock-app-supabase.mjs).
// Vorher bauen: npm run build:e2e:app
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createAppMock } from './mock-app-supabase.mjs';

// Playwright ist global vorinstalliert (bzw. in CI per npm install --no-save)
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4183;
const BASE = `http://127.0.0.1:${PORT}/Semester3/app/`;
const API = 'https://mock-project.supabase.co';
const mock = createAppMock();
let passed = 0;
const failures = [];

async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failures.push(name);
    console.log(`  ✗ ${name}\n    ${String(err?.message ?? err).split('\n')[0]}`);
  }
}
// SHOTS=<ordner> speichert Bildschirmfotos der wichtigsten Schritte
const SHOTS = process.env.SHOTS;
const shot = async (p, name) => {
  if (SHOTS) await p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: false });
};
const assert = (c, msg) => {
  if (!c) throw new Error(msg);
};

const server = spawn(join(ROOT, 'node_modules/.bin/vite'), ['preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], {
  cwd: ROOT,
  stdio: 'pipe',
  env: { ...process.env, VITE_EDITION: 'app', VITE_BASE_PATH: '/Semester3/app/' },
});
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('preview server timeout')), 20000);
  server.stdout.on('data', (d) => String(d).includes(String(PORT)) && (clearTimeout(timer), resolve()));
});

const browser = await chromium.launch();
async function context(device = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block', ...device });
  await ctx.route(`${API}/auth/v1/**`, mock.handleAuth);
  await ctx.route(`${API}/rest/v1/**`, mock.handleRest);
  await ctx.route(`${API}/realtime/**`, (r) => r.abort());
  await ctx.route(`${API}/functions/v1/**`, mock.handleFunctions);
  // Design-Auswahl beim ersten Start überspringen (eigene Prüfung in den Seiten-Tests)
  await ctx.addInitScript(() => localStorage.setItem('studyspace.design.chosen', '1'));
  return ctx;
}
const errors = [];
const watch = (p) => {
  p.on('pageerror', (e) => errors.push(String(e)));
  return p;
};

try {
  console.log('App: Konto und Lerngruppe');
  const ctxA = await context();
  const a = watch(await ctxA.newPage());

  await check('Startseite zeigt die Anmeldung (ohne Profilwahl)', async () => {
    await a.goto(BASE);
    await a.getByTestId('auth-signin').waitFor({ timeout: 10000 });
    await a.waitForTimeout(900);
    await shot(a, '01-anmeldung');
    assert((await a.getByText('Wer lernt heute?').count()) === 0, 'Profilwahl sichtbar');
  });
  await check('Google/Apple erscheinen nur, wenn im Projekt eingeschaltet', async () => {
    assert((await a.getByRole('button', { name: /Mit Google/ }).count()) === 0, 'Google-Knopf ohne Konfiguration');
    assert((await a.getByRole('button', { name: /Mit Apple/ }).count()) === 0, 'Apple-Knopf ohne Konfiguration');
  });
  await check('Registrierung: klarer Wechsel, Name nicht abgeschnitten, Passwort prüfbar', async () => {
    await a.getByRole('radio', { name: 'Neues Konto' }).click();
    await a.getByTestId('auth-signup').waitFor();
    await a.waitForTimeout(500);
    // Rahmen des Namensfelds liegt vollständig im sichtbaren Bereich
    const clip = await a.getByLabel('Wie heißt du?').evaluate((el) => {
      const r = el.getBoundingClientRect();
      const box = el.closest('.overflow-hidden')?.getBoundingClientRect();
      return box ? { left: r.left - box.left, right: box.right - r.right } : { left: 9, right: 9 };
    });
    assert(clip.left >= 2 && clip.right >= 2, `Namensfeld abgeschnitten: ${JSON.stringify(clip)}`);
    await a.getByLabel('Wie heißt du?').fill('Anna');
    // Tippfehler im Anbieter → Vorschlag zum Antippen
    await a.getByLabel('E-Mail').fill('anna@gmial.com');
    await a.getByTestId('email-suggestion').click();
    assert((await a.getByLabel('E-Mail').inputValue()) === 'anna@gmail.com', 'Vorschlag übernommen');
    await a.getByLabel('E-Mail').fill('anna@example.com');
    assert((await a.getByTestId('email-suggestion').count()) === 0, 'kein Vorschlag bei richtiger Adresse');
    await a.getByLabel('Passwort', { exact: true }).fill('kurz');
    await a.getByRole('button', { name: 'Passwort anzeigen' }).click();
    assert((await a.getByLabel('Passwort', { exact: true }).getAttribute('type')) === 'text', 'Passwort sichtbar');
    await a.getByRole('button', { name: 'Konto erstellen' }).click();
    await a.getByText('Mindestens 10 Zeichen.').first().waitFor();
    await shot(a, '02-registrierung');
  });
  await check('Erster Start: „Wie möchtest du lernen?“ mit drei Wegen', async () => {
    await a.getByLabel('Passwort', { exact: true }).fill('sicheresPasswort1');
    await a.getByRole('button', { name: 'Konto erstellen' }).click();
    await a.getByTestId('welcome-screen').waitFor();
    for (const id of ['join', 'solo', 'group']) await a.getByTestId(`welcome-${id}`).waitFor();
    assert((await a.getByText('Wie möchtest du lernen?').count()) > 0, 'Frage sichtbar');
    await a.waitForTimeout(900);
    await shot(a, '03-willkommen');
  });
  await check('Eigene Gruppe: Gruppenpass wählen → Kauf simulieren → Gruppe erstellen', async () => {
    await a.getByTestId('welcome-group').click();
    await a.getByTestId('checkout-group').waitFor();
    for (const t of ['4,99 €', '24,99 €']) assert((await a.getByTestId('checkout-group').getByText(t, { exact: true }).count()) > 0, `Preis ${t}`);
    await a.getByTestId('offer-group_monthly').click();
    await shot(a, '04-gruppenpass');
    await a.getByTestId('checkout-buy').click();
    await a.getByTestId('group-panel').waitFor();
    assert(mock.state.betaPurchases.some((b) => b.plan === 'group_monthly'), 'Beta-Kauf erfasst');
    await a.getByTestId('group-name').fill('Gruppe A');
    await a.getByTestId('group-create').click();
    await a.waitForFunction(() => !document.querySelector('[data-testid="welcome-screen"]'), null, { timeout: 10000 });
  });
  await check('Einführung startet, hebt echte Elemente hervor, Überspringen oben links', async () => {
    await a.getByTestId('tour').waitFor({ timeout: 8000 });
    await a.getByTestId('tour-step-welcome').waitFor();
    const skip = await a.getByTestId('tour-skip').boundingBox();
    assert(skip && skip.x < 40 && skip.y < 60, `Überspringen nicht oben links: ${JSON.stringify(skip)}`);
    await shot(a, '05-einfuehrung-start');
    await a.getByTestId('tour-next').click();
    await a.getByTestId('tour-step-subjects').waitFor();
    await a.waitForTimeout(700);
    await shot(a, '06-einfuehrung-faecher');
    // bis zum Ende: Info-Schritte mit „Weiter“, Mitmach-Schritte durch Tippen auf das echte Element im Lichtkegel
    const tapped = [];
    for (let i = 0; i < 30 && !(await a.getByTestId('tour-step-done').count()); i++) {
      if (await a.getByTestId('tour-tap-hint').count()) {
        const id = (await a.locator('[data-testid^="tour-step-"]').getAttribute('data-testid')).replace('tour-step-', '');
        await a.waitForTimeout(700); // Lichtkegel steht
        // daneben tippen bewirkt nichts (nur das Ziel ist bedienbar)
        if (id === 'homework-tab') {
          await a.mouse.click(640, 430);
          await a.waitForTimeout(300);
          assert((await a.getByTestId('tour-step-homework-tab').count()) === 1, 'Klick neben das Ziel hat weitergeschaltet');
        }
        const b = await a.getByTestId('tour-spot').boundingBox();
        await a.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
        await a.locator(`[data-testid="tour-step-${id}"]`).waitFor({ state: 'detached', timeout: 5000 });
        tapped.push(id);
      } else {
        await a.getByTestId('tour-next').click();
        await a.waitForTimeout(300);
      }
    }
    assert(['homework-tab', 'homework-new', 'back-home', 'focus', 'focus-settings', 'focus-close-panel', 'focus-leave'].every((x) => tapped.includes(x)), `Mitmach-Schritte: ${tapped.join(', ')}`);
    await a.getByTestId('tour-step-done').waitFor();
    assert(await a.evaluate(() => location.hash === '#/' || location.hash === ''), 'Einführung endet auf dem Start');
    await shot(a, '07-einfuehrung-ende');
    await a.getByTestId('tour-done').click();
    await a.getByTestId('tour').waitFor({ state: 'detached' });
    assert(mock.state.users.find((u) => u.email === 'anna@example.com').tutorial_done, 'Einführung gespeichert');
    await a.reload();
    await a.waitForTimeout(2500);
    assert((await a.getByTestId('tour').count()) === 0, 'Einführung erscheint nicht erneut');
  });
  await check('Keine Materialien / Uploads in der Navigation', async () => {
    assert((await a.getByRole('link', { name: 'Materialien' }).count()) === 0, 'Materialien-Link vorhanden');
    await a.goto(`${BASE}#/materialien`);
    await a.waitForFunction(() => location.hash === '#/' || location.hash === '');
    assert((await a.locator('input[type=file]').count()) === 0, 'Datei-Eingabe vorhanden');
  });
  await check('Lerngruppe: Einladungscode für Inhaber sichtbar', async () => {
    await a.goto(`${BASE}#/einstellungen/gruppe`);
    await a.getByTestId('invite-code').waitFor();
    const code = (await a.getByTestId('invite-code').innerText()).replace('-', '');
    assert(/^[A-HJ-NP-Z2-9]{8}$/.test(code), `Code-Format: ${code}`);
    assert((await a.getByTestId('group-members').locator('li').count()) === 1, 'ein Mitglied');
    await shot(a, '04-einstellungen-gruppe');
  });
  await check('Konto zeigt E-Mail, kein Admin-Werkzeug; StudySpace Plus mit Tarifwahl, Kündigen, Code; Einführung unter Hilfe', async () => {
    await a.goto(`${BASE}#/einstellungen/konto`);
    assert((await a.getByTestId('account-email').innerText()) === 'anna@example.com', 'E-Mail');
    assert((await a.getByTestId('mail-test-send').count()) === 0, '„E-Mail testen“ für normale Nutzer sichtbar');
    await a.goto(`${BASE}#/einstellungen/plus`);
    await a.getByTestId('plus-section').waitFor();
    assert((await a.getByTestId('own-plan').innerText()).includes('Gruppe monatlich'), 'eigener Tarif');
    assert((await a.getByText('Mitglieder je Gruppe').count()) === 0 && (await a.getByTestId('replay-tour').count()) === 0, 'Limit-Tabelle oder Einführung noch auf der Abo-Seite');
    await a.getByTestId('plan-change').click();
    await a.getByTestId('tier-solo').click();
    for (const t of ['2,49 €', '11,99 €']) assert((await a.getByTestId('checkout-solo').getByText(t, { exact: true }).count()) > 0, `Preis ${t}`);
    await shot(a, '08-tarif');
    await a.keyboard.press('Escape');
    await a.getByTestId('tier-solo').waitFor({ state: 'detached' });
    await a.getByTestId('plan-cancel').click();
    // Kündigen ist gedrückt zu halten; ein kurzer Tipp löst nichts aus
    await a.getByRole('button', { name: 'Zum Kündigen halten' }).click({ delay: 150 });
    await a.waitForTimeout(500);
    assert((await a.getByTestId('plan-cancel').count()) > 0, 'Kurzer Tipp kündigt nicht');
    await a.getByRole('button', { name: 'Zum Kündigen halten' }).click({ delay: 1300 });
    await a.waitForFunction(() => !document.querySelector('[data-testid="plan-cancel"]'));
    await a.getByTestId('settings-code').click();
    await a.waitForFunction(() => location.hash === '#/einstellungen/code');
    await a.getByTestId('redeem-form').waitFor();
    await a.goto(`${BASE}#/hilfe`);
    await a.getByTestId('help-tour').click();
    await a.getByTestId('tour').waitFor();
    await a.keyboard.press('Escape');
    await a.getByTestId('tour').waitFor({ state: 'detached' });
  });
  await check('Mitteilungen: Unterseite der Einstellungen, schlicht, ohne Technik- und Entwicklerhinweise', async () => {
    await a.goto(`${BASE}#/einstellungen`);
    await a.getByTestId('settings-push').first().click();
    await a.waitForFunction(() => location.hash === '#/einstellungen/benachrichtigungen');
    await a.getByRole('heading', { name: 'Benachrichtigungen', exact: true }).waitFor();
    await a.getByTestId('notifications-section').waitFor();
    await a.getByTestId('push-main').waitFor();
    assert((await a.getByTestId('settings-nav').count()) === 1, 'Liste links fehlt (Desktop)');
    for (const t of ['Luk hat', 'Morgendliche Lernübersicht', 'Für wen?', 'Gut zu wissen', 'VAPID', 'Adresse und Schlüssel']) assert((await a.getByText(t).count()) === 0, `„${t}“ sichtbar`);
    await shot(a, '09-mitteilungen');
  });

  await check('KI-Lernplan: Fragebogen → KI-Vorschau → in den Lernplan übernehmen', async () => {
    const g = mock.state.groups.find((x) => x.kind === 'team');
    const t = new Date().toISOString();
    const v = { version: 1, created_at: t, updated_at: t, changed_by: null, group_id: g.id };
    const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
    mock.state.tables.modules.push({ ...v, id: 'm-mathe', name: 'Mathe', color: '#6F7BF7', description: null, sort_order: 1, archived_at: null });
    mock.state.tables.modules.push({ ...v, id: 'm-bio', name: 'Biologie', color: '#2FA58B', description: null, sort_order: 2, archived_at: null });
    mock.state.tables.exams.push({ ...v, id: 'e-mathe', module_id: 'm-mathe', starts_at: `${day(24)}T08:00:00.000Z`, ends_at: `${day(24)}T10:00:00.000Z`, timezone: 'Europe/Berlin', location: null, notes: null, deleted_at: null });
    await a.goto(`${BASE}#/lernplan`);
    await a.reload();
    await a.getByTestId('plan-ai').click();
    await a.getByTestId('aiplan-start').click();
    await a.getByRole('radio', { name: 'Abitur' }).click();
    await a.getByRole('radio', { name: 'Bestnote' }).click();
    await a.getByTestId('aiplan-next').click();
    // Mathe hat schon einen Termin (aus den Prüfungen), Biologie braucht einen
    await a.getByTestId('aiplan-step-subjects').waitFor();
    await a.getByLabel('Biologie').check();
    assert(await a.getByTestId('aiplan-next').isDisabled(), 'Weiter ohne Termin möglich');
    await a.getByLabel('Prüfungstermin Biologie').fill(day(17));
    await a.getByTestId('aiplan-next').click();
    await a.getByLabel('Thema für Mathe').fill('Integrale, Vektoren');
    await a.getByLabel('Thema für Mathe').press('Enter');
    await a.getByRole('button', { name: /Integrale: mittel/ }).click();
    assert((await a.getByRole('button', { name: /Integrale: schwer/ }).count()) === 1, 'Schwierigkeit umschaltbar');
    await a.getByTestId('aiplan-next').click();
    await a.getByTestId('aiplan-step-time').waitFor();
    await a.getByTestId('aiplan-next').click();
    await a.getByRole('button', { name: 'Altklausuren' }).click();
    await shot(a, '10-ki-fragebogen');
    await a.getByTestId('aiplan-generate').click();
    await a.getByTestId('aiplan-step-preview').waitFor({ timeout: 10000 });
    assert((await a.getByTestId('aiplan-source').innerText()).includes('Mit KI'), 'Quelle KI');
    assert(mock.state.lastAiInput.input.subjects.length === 2 && mock.state.lastAiInput.input.status === 'abitur', 'Fragebogen an die KI übergeben');
    assert(mock.state.lastAiInput.budgets['m-mathe'] > mock.state.lastAiInput.budgets['m-bio'], 'mehr Zeit für das schwerere/spätere Fach');
    assert((await a.getByText('Integrale: Kernbegriffe erklären').count()) > 0, 'Einheiten der KI in der Vorschau');
    await shot(a, '11-ki-vorschau');
    const before = mock.state.tables.study_entries.filter((e) => e.group_id === g.id).length;
    await a.getByTestId('aiplan-apply').click();
    await a.waitForFunction(() => location.hash.startsWith('#/lernplan'), null, { timeout: 15000 });
    // Erst weiter, wenn der Lernplan wirklich angezeigt wird (unter Last lädt die Seite etwas nach;
    // sonst landet der nächste Schritt noch im alten Assistenten)
    await a.getByTestId('aiplan').waitFor({ state: 'detached', timeout: 15000 });
    await a.getByTestId('plan-ai').waitFor({ timeout: 15000 });
    const entries = mock.state.tables.study_entries.filter((e) => e.group_id === g.id);
    assert(entries.length > before + 5, `Lerntage übernommen: ${entries.length - before}`);
    assert(entries.every((e) => e.study_date < day(24)), 'nichts am/nach dem Prüfungstag');
    assert(mock.state.tables.tasks.some((x) => /Probeklausur Mathe/.test(x.title)), 'Probeklausur als Aufgabe');
  });
  await check('KI-Lernplan ohne Server-KI: Plan nach Lernregeln, ehrlich gekennzeichnet', async () => {
    mock.state.aiMode = 'not_configured';
    await a.goto(`${BASE}#/ki-lernplan`);
    await a.getByTestId('aiplan-start').click();
    for (let i = 0; i < 4; i++) await a.getByTestId('aiplan-next').click();
    await a.getByTestId('aiplan-generate').click();
    await a.getByTestId('aiplan-step-preview').waitFor({ timeout: 10000 });
    assert((await a.getByTestId('aiplan-source').innerText()).includes('Lernregeln'), 'nicht als KI ausgegeben');
    mock.state.aiMode = undefined;
  });

  console.log('App: Einladung per Link');
  const group = mock.state.groups.find((g) => g.kind === 'team');
  const ctxB = await context({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const b = watch(await ctxB.newPage());
  await check('Einladungslink → Anmeldung mit Hinweis', async () => {
    await b.goto(`${BASE}#/beitreten/${group.code}`);
    await b.getByText('um der Lerngruppe beizutreten', { exact: false }).waitFor();
  });
  await check('Kostenlos registrieren → Einladung mit Vorschau → beitreten', async () => {
    await b.getByRole('radio', { name: 'Neues Konto' }).click();
    await b.getByLabel('Wie heißt du?').fill('Ben');
    await b.getByLabel('E-Mail').fill('ben@example.com');
    await b.getByLabel('Passwort', { exact: true }).fill('nochSicherer22');
    await b.getByRole('button', { name: 'Konto erstellen' }).click();
    await b.getByTestId('invite-preview').waitFor();
    assert((await b.getByTestId('invite-preview').innerText()).includes('Gruppe A'), 'Vorschau zeigt Gruppe');
    await b.waitForTimeout(1200);
    await shot(b, '06-einladung-handy');
    await b.getByTestId('join-submit').click();
    await b.waitForFunction(() => !document.querySelector('[data-testid="welcome-screen"]'), null, { timeout: 10000 });
    assert(mock.state.memberships.filter((m) => m.group_id === group.id).length === 2, 'zwei Mitglieder');
    // Einführung auf dem Handy: Tab-Leiste wird hervorgehoben, Überspringen oben links
    await b.getByTestId('tour').waitFor({ timeout: 8000 });
    await b.getByTestId('tour-next').click();
    await b.waitForTimeout(700);
    await shot(b, '09-einfuehrung-handy');
    await b.getByTestId('tour-skip').click();
    await b.getByTestId('tour').waitFor({ state: 'detached' });
  });
  await check('Mitglied sieht keinen Einladungscode, kann austreten', async () => {
    await b.goto(`${BASE}#/einstellungen/gruppe`);
    await b.getByTestId('group-members').waitFor();
    assert((await b.getByTestId('invite-code').count()) === 0, 'Code für Mitglied sichtbar');
    await b.getByTestId('leave-group').waitFor();
  });
  await check('Kein seitliches Überlaufen auf dem Handy', async () => {
    for (const path of ['#/', '#/einstellungen', '#/einstellungen/gruppe', '#/einstellungen/plus']) {
      await b.goto(`${BASE}${path}`);
      await b.waitForTimeout(400);
      const over = await b.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert(over <= 1, `${path}: ${over}px zu breit`);
    }
  });
  await check('Daten anderer Gruppen werden nie angefragt (alle Anfragen mit Konto)', async () => {
    assert(mock.state.requests.filter((r) => r.kind === 'rest' && !r.user).length === 0, 'Anfrage ohne Anmeldung');
  });
  await check('Abmelden entfernt Sitzung und Zwischenspeicher', async () => {
    await b.goto(`${BASE}#/einstellungen`);
    await b.getByTestId('sign-out').click();
    // Abmelden lädt die Seite neu – erst danach den Speicher prüfen (sonst wechselt der Kontext mitten im Prüfen)
    await Promise.all([b.waitForEvent('load'), b.getByTestId('sign-out-confirm').click()]);
    await b.getByTestId('auth-signin').waitFor();
    /** @type {string[]} */
    let left = [];
    for (let i = 0; i < 5; i++) {
      try {
        left = await b.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('studyspace.app.cache.') || k.includes('auth-token') || k === 'studyspace-app-auth'));
        break;
      } catch {
        await b.waitForLoadState('load');
      }
    }
    assert(left.length === 0, `übrig: ${left.join(', ')}`);
  });
  await check('Anmelden mit falschem Passwort → verständliche Meldung', async () => {
    await b.getByLabel('E-Mail').fill('ben@example.com');
    await b.getByLabel('Passwort', { exact: true }).fill('falsch12345');
    await b.getByRole('button', { name: 'Anmelden' }).click();
    await b.getByText('E-Mail oder Passwort ist falsch.').waitFor();
  });
  await check('„Angemeldet bleiben“ aus → Sitzung nur im Tab', async () => {
    await b.getByLabel('Passwort', { exact: true }).fill('nochSicherer22');
    await b.getByRole('switch', { name: 'Angemeldet bleiben' }).click();
    await b.getByRole('button', { name: 'Anmelden' }).click();
    await b.waitForFunction(() => !document.querySelector('[data-testid="auth-signin"]'), null, { timeout: 10000 });
    const where = await b.evaluate(() => ({ local: !!localStorage.getItem('studyspace-app-auth'), session: !!sessionStorage.getItem('studyspace-app-auth') }));
    assert(!where.local && where.session, JSON.stringify(where));
  });

  console.log('App: Alleine lernen (Testphase → nur lesen)');
  const ctxS = await context();
  const so = watch(await ctxS.newPage());
  await check('Alleine lernen: 14 Tage kostenlos ohne Zahlungsdaten', async () => {
    await so.goto(BASE);
    await so.getByRole('radio', { name: 'Neues Konto' }).click();
    await so.getByLabel('Wie heißt du?').fill('Sam');
    await so.getByLabel('E-Mail').fill('sam@example.com');
    await so.getByLabel('Passwort', { exact: true }).fill('sicheresPasswort3');
    await so.getByRole('button', { name: 'Konto erstellen' }).click();
    await so.getByTestId('welcome-solo').click();
    await so.getByTestId('trial-start').click();
    await so.waitForFunction(() => !document.querySelector('[data-testid="welcome-screen"]'), null, { timeout: 10000 });
    await so.getByTestId('tour').waitFor({ timeout: 8000 });
    await so.getByTestId('tour-skip').click();
    assert((await so.getByTestId('plus-banner').count()) === 0, 'kein Hinweis während der Testphase');
    // Alleine lernen: kein Team-Eintrag, dafür Statistik
    assert((await so.getByRole('link', { name: 'Team' }).count()) === 0, 'Team bei alleine lernen');
    assert((await so.getByRole('link', { name: 'Statistiken' }).count()) === 1, 'Statistik vorhanden');
  });
  await check('Nach Ablauf: ruhiger Nur-Lesen-Hinweis, ausblendbar', async () => {
    const u = mock.state.users.find((x) => x.email === 'sam@example.com');
    u.ents.find((e) => e.plan === 'trial').ends_at = new Date(Date.now() - 864e5).toISOString();
    await so.reload();
    await so.getByTestId('plus-banner').waitFor({ timeout: 10000 });
    assert((await so.getByTestId('plus-banner').innerText()).includes('Testphase ist beendet'), 'Text');
    await shot(so, '10-nur-lesen');
    await so.getByRole('button', { name: 'Für heute ausblenden' }).click();
    await so.getByTestId('plus-banner').waitFor({ state: 'detached' });
  });

  console.log('App: Navigation, Rollen, Texte (Handy)');
  const ctxM = await context({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const mo = watch(await ctxM.newPage());
  const anna = mock.state.users.find((u) => u.email === 'anna@example.com');
  const teamGroup = mock.state.groups.find((g) => g.kind === 'team');
  await check('Tab-Leiste: Home, Lernplan, Aufgaben, Team, Einstellungen', async () => {
    await mo.goto(BASE);
    await mo.getByLabel('E-Mail').fill('anna@example.com');
    await mo.getByLabel('Passwort', { exact: true }).fill('sicheresPasswort1');
    await mo.getByRole('button', { name: 'Anmelden' }).click();
    await mo.locator('.tabbar [data-tour="nav-team"]').waitFor({ timeout: 10000 });
    for (const t of ['nav-home', 'nav-lernplan', 'nav-hausaufgaben', 'nav-team', 'nav-einstellungen']) assert((await mo.locator(`.tabbar [data-tour="${t}"]`).count()) === 1, `${t} fehlt`);
    assert((await mo.locator('.tabbar [data-tour="nav-fokus"]').count()) === 0, 'Fokus doppelt in der Tab-Leiste');
    await shot(mo, '11b-tableiste');
  });
  await check('Einstellungen-Tab: führt direkt in die Einstellungen, jedes Ziel öffnet eine funktionierende Seite', async () => {
    const targets = [
      ['settings-account', '#/einstellungen/konto'], ['settings-subjects', '#/einstellungen/faecher'], ['settings-music', '#/musik'], ['settings-group', '#/einstellungen/gruppe'],
      ['settings-plus', '#/einstellungen/plus'], ['settings-push', '#/einstellungen/benachrichtigungen'], ['settings-appearance', '#/einstellungen/darstellung'], ['settings-help', '#/hilfe'], ['settings-trash', '#/papierkorb'],
    ];
    for (const [id, hash] of targets) {
      await mo.goto(`${BASE}#/`);
      await mo.locator('.tabbar [data-tour="nav-einstellungen"]').click();
      await mo.getByTestId('settings-nav').waitFor();
      assert((await mo.getByTestId('settings-areas').count()) === 0 && (await mo.getByTestId('profile-card').count()) === 0, 'Schnellstart/Profilkarte noch in den Einstellungen');
      assert((await mo.getByRole('dialog').count()) === 0, 'Einstellungen-Tab öffnet ein Blatt statt der Seite');
      await mo.getByTestId(id).click();
      await mo.waitForFunction((h) => location.hash === h, hash, { timeout: 5000 });
      await mo.locator('h1').first().waitFor({ timeout: 5000 });
      assert((await mo.getByText('nicht gefunden').count()) === 0, `${id}: nicht gefunden`);
    }
    await mo.goto(`${BASE}#/`);
    await mo.locator('.tabbar [data-tour="nav-einstellungen"]').click();
    await mo.waitForTimeout(500);
    await shot(mo, '12-einstellungen');
  });
  await check('Team: Inhaber lädt ein, Rollen sichtbar, fremdes Profil nicht bearbeitbar', async () => {
    await mo.goto(`${BASE}#/team`);
    await mo.getByTestId('team-invite').waitFor();
    assert((await mo.getByRole('button', { name: 'Person', exact: true }).count()) === 0, '„Person hinzufügen“ in der App');
    assert((await mo.getByText('Inhaber', { exact: true }).count()) >= 1, 'Inhaber-Kennzeichnung');
    const ben = mock.state.memberships.find((m) => m.group_id === teamGroup.id && m.user_id !== anna.id && !m.left_at);
    await mo.goto(`${BASE}#/team/${ben.member_id}`);
    await mo.getByTestId('member-role').waitFor();
    assert((await mo.getByRole('button', { name: /Farbe ändern/ }).count()) === 0, 'fremde Farbe änderbar');
    assert((await mo.getByRole('button', { name: /Deaktivieren/ }).count()) === 0, 'Deaktivieren in der App');
    assert((await mo.getByLabel('Name bearbeiten').getAttribute('readonly')) !== null, 'fremder Name änderbar');
    await mo.getByTestId('member-remove').waitFor();
    await shot(mo, '13-mitglied');
  });
  await check('Keine falschen Hinweise „keine Anmeldung“', async () => {
    for (const path of ['#/einstellungen/info', '#/verlauf']) {
      await mo.goto(`${BASE}${path}`);
      await mo.locator('h1').first().waitFor();
      await mo.waitForTimeout(300);
      const text = await mo.locator('body').innerText();
      assert(!/keine Anmeldung|Öffentlicher Zugriff|Lernprofil/.test(text), `${path}: veralteter Hinweis`);
    }
    await mo.goto(`${BASE}#/einstellungen/info`);
    await mo.getByTestId('privacy-note').waitFor();
  });
  await check('Papierkorb-Zähler stimmt mit der Seite überein', async () => {
    const t = mock.state.tables;
    const at = new Date().toISOString();
    t.study_entries.push({ id: 'e1000000-0000-4000-8000-000000000001', group_id: teamGroup.id, module_id: 'x', study_date: '2026-12-01', title: 'Gelöschter Lerntag', description: null, topic_id: null, sort_order: 1, deleted_at: at, version: 1, created_at: at, updated_at: at });
    for (const n of [1, 2]) t.tasks.push({ id: `e2000000-0000-4000-8000-00000000000${n}`, group_id: teamGroup.id, study_entry_id: 'e1000000-0000-4000-8000-000000000001', title: `Aufgabe ${n}`, description: null, sort_order: n, deleted_at: at, version: 1, created_at: at, updated_at: at });
    t.study_entries.push({ id: 'e1000000-0000-4000-8000-000000000002', group_id: teamGroup.id, module_id: 'x', study_date: '2026-12-02', title: 'Aktiver Lerntag', description: null, topic_id: null, sort_order: 2, deleted_at: null, version: 1, created_at: at, updated_at: at });
    t.tasks.push({ id: 'e2000000-0000-4000-8000-000000000003', group_id: teamGroup.id, study_entry_id: 'e1000000-0000-4000-8000-000000000002', title: 'Einzeln gelöscht', description: null, sort_order: 1, deleted_at: at, version: 1, created_at: at, updated_at: at });
    await mo.goto(`${BASE}#/`);
    await mo.reload();
    await mo.locator('.tabbar [data-tour="nav-einstellungen"]').click();
    const count = (await mo.getByTestId('settings-trash').innerText()).replace(/\D/g, '');
    await mo.getByTestId('settings-trash').click();
    await mo.waitForFunction(() => location.hash === '#/papierkorb');
    await mo.getByText('Gelöschter Lerntag').waitFor();
    const items = await mo.getByRole('button', { name: 'Wiederherstellen' }).count();
    assert(count === '2' && items === 2, `Zähler ${count}, Seite ${items} (erwartet 2/2)`);
  });
  await check('Hilfe & Feedback: Fragen und Feedback senden', async () => {
    await mo.goto(`${BASE}#/hilfe`);
    await mo.getByTestId('help-page').waitFor();
    await mo.getByTestId('feedback-message').fill('Die Tab-Leiste gefällt mir sehr gut.');
    await mo.getByTestId('feedback-send').click();
    await mo.getByTestId('feedback-sent').waitFor();
    assert(mock.state.feedback.length === 1, 'Feedback gespeichert');
    await shot(mo, '14-hilfe');
  });
  await check('Umzug: persönliche Begrüßung nach dem Einlösen (Lifetime, Fortschritt)', async () => {
    await mo.goto(`${BASE}#/`);
    await mo.evaluate(() => sessionStorage.setItem('studyspace.move.welcome', JSON.stringify({ kind: 'move', plan: 'plus_grant', ends_at: null, group_id: 'x', group_name: 'Semester 3', member_name: 'Diana', welcome: 'Danke fürs Testen!', tasks_done: 12 })));
    await mo.reload();
    const w = mo.getByTestId('move-welcome');
    await w.waitFor({ timeout: 8000 });
    const text = await w.innerText();
    assert(/Hallo Diana!/.test(text) && /Lifetime Access/.test(text) && /12 erledigte Aufgaben/.test(text) && /Danke fürs Testen!/.test(text), text);
    await shot(mo, '17-umzug-willkommen');
    await mo.getByTestId('move-welcome-done').click();
    await w.waitFor({ state: 'detached' });
    assert((await mo.evaluate(() => sessionStorage.getItem('studyspace.move.welcome'))) === null, 'Begrüßung kommt nur einmal');
  });
  await check('E-Mail testen (nur Admins): Beispiel-Anmeldecode an die eigene Adresse', async () => {
    anna.admin = true;
    try {
      await mo.goto(`${BASE}#/einstellungen/konto`);
      await mo.reload();
      await mo.getByTestId('mail-test-send').click();
      await mo.waitForFunction(() => document.body.innerText.includes('Test-E-Mail an'), null, { timeout: 5000 });
      assert(mock.state.mails?.at(-1) === 'anna@example.com', `an ${mock.state.mails?.at(-1)} statt an die eigene Adresse`);
    } finally {
      anna.admin = false;
      await mo.reload();
    }
  });
  await check('Daten exportieren lädt eine Datei herunter', async () => {
    await mo.goto(`${BASE}#/einstellungen/daten`);
    const [download] = await Promise.all([mo.waitForEvent('download', { timeout: 8000 }), mo.getByTestId('export-run').click()]);
    assert(/studyspace-.*\.json$/.test(download.suggestedFilename()), download.suggestedFilename());
  });
  await check('Kleine Smartphones (320 px) und Tablets: kein seitliches Überlaufen', async () => {
    const pages = ['#/', '#/team', '#/hilfe', '#/einstellungen', '#/einstellungen/plus', '#/einstellungen/gruppe', '#/papierkorb', '#/faecher', '#/lernplan', '#/hausaufgaben'];
    for (const [w, h] of [[320, 568], [768, 1024], [1024, 768]]) {
      await mo.setViewportSize({ width: w, height: h });
      for (const path of pages) {
        await mo.goto(`${BASE}${path}`);
        await mo.waitForTimeout(350);
        const over = await mo.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert(over <= 1, `${w}px ${path}: ${over}px zu breit`);
      }
    }
    await mo.setViewportSize({ width: 320, height: 568 });
    await mo.goto(`${BASE}#/`);
    await mo.locator('.tabbar [data-tour="nav-einstellungen"]').click();
    await mo.waitForTimeout(400);
    const over = await mo.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(over <= 1, `Einstellungen auf 320 px: ${over}px`);
    await shot(mo, '15-einstellungen-320');
  });
  await check('Inhaber entfernt ein Mitglied (mit Bestätigung)', async () => {
    await mo.setViewportSize({ width: 390, height: 844 });
    const ben = mock.state.memberships.find((m) => m.group_id === teamGroup.id && m.user_id !== anna.id && !m.left_at);
    await mo.goto(`${BASE}#/team/${ben.member_id}`);
    await mo.getByTestId('member-remove').click();
    await mo.waitForTimeout(600);
    await shot(mo, '16-entfernen');
    await mo.getByTestId('member-remove-confirm').click({ timeout: 5000, delay: 1300 });
    await mo.waitForFunction(() => location.hash === '#/team');
    assert(ben.left_at, 'Mitglied entfernt');
  });

  console.log('Admin-Bereich');
  const ctxC = await context();
  const c = watch(await ctxC.newPage());
  await check('Ohne Einrichtungsschlüssel: Einrichtung gesperrt', async () => {
    mock.state.adminSetupPossible = false;
    await c.goto(`${BASE}admin/`);
    await c.getByTestId('admin-setup-locked').waitFor();
  });
  await check('Ersteinrichtung verlangt Schlüssel und starkes Passwort', async () => {
    mock.state.adminSetupPossible = true;
    await c.reload();
    await c.getByTestId('admin-setup').waitFor();
    await c.getByLabel('Einrichtungsschlüssel (ADMIN_SETUP_TOKEN)').fill('falsch');
    await c.getByLabel('Neues Passwort').fill('KurzesPW1');
    await c.getByLabel('Passwort wiederholen').fill('KurzesPW1');
    await c.getByRole('button', { name: 'Admin einrichten' }).click();
    await c.getByText('Mindestens 14 Zeichen.').waitFor();
    await c.getByLabel('Neues Passwort').fill('LangesAdminPasswort2026');
    await c.getByLabel('Passwort wiederholen').fill('LangesAdminPasswort2026');
    await c.getByRole('button', { name: 'Admin einrichten' }).click();
    await c.getByText('Einrichtungsschlüssel falsch.').waitFor();
    await c.getByLabel('Einrichtungsschlüssel (ADMIN_SETUP_TOKEN)').fill('test-setup-token-0123456789abcdef');
    await c.getByRole('button', { name: 'Admin einrichten' }).click();
    await c.getByTestId('admin-login').waitFor();
  });
  await check('Anmeldung „Luke“ → Zwei-Faktor einrichten (QR) → Dashboard', async () => {
    await c.getByLabel('Benutzername').fill('Luke');
    await c.getByLabel('Passwort').fill('LangesAdminPasswort2026');
    await c.getByRole('button', { name: 'Weiter' }).click();
    await c.getByTestId('admin-mfa').waitFor();
    await c.getByAltText('QR-Code für die Authenticator-App').waitFor();
    await shot(c, '07-admin-2fa');
    await c.getByLabel('Code').fill('000000');
    await c.getByRole('button', { name: 'Bestätigen' }).click();
    await c.getByText('Der Code stimmt nicht', { exact: false }).waitFor();
    await c.getByLabel('Code').fill('123456');
    await c.getByRole('button', { name: 'Bestätigen' }).click();
    await c.getByTestId('admin-overview').waitFor();
  });
  await check('Keine erfundenen Umsätze ohne Zahlungssystem', async () => {
    await c.getByTestId('revenue-none').waitFor();
    await shot(c, '08-admin-uebersicht');
    assert((await c.getByText('MRR', { exact: true }).count()) === 0, 'MRR angezeigt');
    assert((await c.getByTestId('stat-users').innerText()).includes('3'), 'drei Benutzer');
  });
  await check('Beta-Käufe getrennt sichtbar und abschaltbar', async () => {
    await c.getByText('Kauf simulieren in der App').waitFor();
    await c.getByRole('switch', { name: 'Beta-Käufe erlauben' }).click();
    await c.waitForFunction(() => true);
    await c.waitForTimeout(500);
    assert(mock.state.betaEnabled === false, 'Beta aus');
    await c.getByRole('switch', { name: 'Beta-Käufe erlauben' }).click();
    await c.waitForTimeout(500);
    assert(mock.state.betaEnabled === true, 'Beta an');
  });
  await check('Finanzen: Gewinn-Simulator mit Diagramm, Skalierung und aktuellen Zahlen', async () => {
    await c.getByRole('radio', { name: 'Finanzen' }).or(c.getByRole('button', { name: 'Finanzen' })).first().click();
    await c.getByTestId('admin-finance').waitFor();
    await c.getByRole('img', { name: 'Brutto, Netto und Gewinn je Monat' }).waitFor();
    const before = await c.getByTestId('sim-profit').innerText();
    await c.getByTestId('sim-from-current').click();
    await c.getByLabel('Neue zahlende Abos pro Monat').fill('200');
    await c.waitForTimeout(300);
    assert((await c.getByTestId('sim-profit').innerText()) !== before, 'Simulation reagiert');
    await c.getByRole('img', { name: 'Brutto, Netto und Gewinn je Monat' }).hover({ position: { x: 300, y: 120 } });
    await c.waitForTimeout(200);
    await shot(c, '11-admin-finanzen');
    await c.getByTestId('sim-table-toggle').click();
    assert((await c.locator('table tbody tr').count()) >= 12, 'Monatstabelle');
  });
  await check('Feedback kommt im Admin-Bereich an', async () => {
    await c.getByRole('radio', { name: 'Feedback' }).or(c.getByRole('button', { name: 'Feedback' })).first().click();
    await c.getByTestId('admin-feedback').getByText('Die Tab-Leiste gefällt mir sehr gut.').waitFor();
  });
  await check('Benutzerliste', async () => {
    await c.getByRole('radio', { name: 'Benutzer' }).or(c.getByRole('button', { name: 'Benutzer' })).first().click();
    await c.getByTestId('admin-users').getByText('anna@example.com').waitFor();
  });

  let promo = '';
  await check('Admin: Codes erstellen und senden', async () => {
    await c.getByRole('radio', { name: 'Codes' }).or(c.getByRole('button', { name: 'Codes' })).first().click();
    await c.getByTestId('admin-codes').waitFor();
    await c.getByLabel('Laufzeit (Tage)').fill('60');
    await c.getByTestId('codes-create').click();
    await c.getByTestId('codes-fresh').waitFor();
    promo = (await c.getByTestId('codes-fresh').locator('.font-mono').first().innerText()).trim();
    assert(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(promo), `Code im Format XXXX-XXXX (${promo})`);
    assert((await c.getByTestId('codes-fresh').getByRole('button', { name: 'Senden' }).count()) === 1, 'Senden-Knopf');
    await shot(c, '12-admin-codes');
  });
  await check('Admin: Impressum eintragen (Pflichtfelder)', async () => {
    await c.getByRole('radio', { name: 'Impressum' }).or(c.getByRole('button', { name: 'Impressum' })).first().click();
    await c.getByTestId('admin-legal').waitFor();
    assert(await c.getByTestId('legal-save').isDisabled(), 'ohne Pflichtfelder nicht speicherbar');
    await c.getByLabel('Name / Firma *').fill('Test Betreiber');
    await c.getByLabel('E-Mail *').fill('kontakt@example.com');
    await c.getByLabel('Straße und Hausnummer *').fill('Musterweg 1');
    await c.getByLabel('PLZ und Ort *').fill('12345 Musterstadt');
    await c.getByTestId('legal-save').click();
    await c.waitForTimeout(400);
    assert(mock.state.imprint?.name === 'Test Betreiber', 'Impressum gespeichert');
  });
  await check('Admin: Umzug-Bereich mit Datei-Vorschau', async () => {
    await c.getByRole('radio', { name: 'Umzug' }).or(c.getByRole('button', { name: 'Umzug' })).first().click();
    await c.getByTestId('admin-move').waitFor();
    await c.getByTestId('move-file').setInputFiles({ name: 'studyspace-umzug.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ format: 'studyspace-umzug', tables: { members: [{ id: 'm1', name: 'Luk' }, { id: 'm2', name: 'Mathis' }], modules: [{ id: 'x' }], homework: [] } })) });
    await c.getByTestId('move-preview').waitFor();
    assert((await c.getByLabel('Wer bist du auf der Seite?').locator('option').count()) === 3, 'Personen aus der Datei wählbar');
    assert(await c.getByTestId('move-run').isDisabled(), 'erst mit E-Mail und Person');
  });
  await check('Nutzungsbedingungen: Zustimmung vor dem Weiterlernen', async () => {
    mock.state.users.find((u) => u.email === 'anna@example.com').terms = null;
    await a.goto(`${BASE}#/`);
    await a.reload();
    await a.getByTestId('consent-screen').waitFor();
    assert(await a.getByTestId('consent-accept').isDisabled(), 'erst nach dem Haken');
    await a.getByRole('button', { name: 'Impressum' }).click();
    await a.getByTestId('imprint').getByText('Test Betreiber').first().waitFor();
    await a.keyboard.press('Escape');
    await a.getByTestId('consent-check').check();
    await a.getByTestId('consent-accept').click();
    await a.getByTestId('consent-screen').waitFor({ state: 'detached' });
    assert(mock.state.users.find((u) => u.email === 'anna@example.com').terms === '2026-11-25', 'Fassung gespeichert');
  });
  await check('Code einlösen in den Einstellungen', async () => {
    await a.goto(`${BASE}#/einstellungen/code`);
    await a.getByTestId('redeem-form').waitFor();
    await a.getByTestId('redeem-code').fill('zzzz zzzz');
    await a.getByTestId('redeem-submit').click();
    await a.getByText('Code ungültig, abgelaufen oder schon aufgebraucht.').waitFor();
    await a.getByTestId('redeem-code').fill(promo.toLowerCase());
    await a.getByTestId('redeem-submit').click();
    await a.getByTestId('redeem-success').waitFor();
    await shot(a, '13-code-eingeloest');
  });
  await check('Rechtliches in den Einstellungen', async () => {
    await a.goto(`${BASE}#/einstellungen/rechtliches`);
    await a.getByTestId('legal-open-datenschutz').click();
    await a.getByTestId('legal-datenschutz').getByText('Deine Rechte', { exact: false }).waitFor();
  });

  // TEASER=<ordner>: scharfe Handy-Aufnahmen (3x) für Social-Media-Bilder
  if (process.env.TEASER) {
    const tg = mock.state.groups.find((g) => g.kind === 'team');
    if (tg) tg.name = 'Semester 3';
    for (const r of mock.state.tables.app_settings ?? []) if (r.key === 'app_name' && (!tg || r.group_id === tg.id)) r.value = 'Semester 3';
    for (const scheme of ['dark', 'light']) {
      const ctxT = await context({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, colorScheme: scheme, reducedMotion: 'reduce' });
      const t = await ctxT.newPage();
      await t.goto(BASE);
      await t.getByLabel('E-Mail').fill('anna@example.com');
      await t.getByLabel('Passwort', { exact: true }).fill('sicheresPasswort1');
      await t.getByRole('button', { name: 'Anmelden' }).click();
      await t.locator('.tabbar [data-tour="nav-team"]').waitFor({ timeout: 10000 });
      for (const r of ['', 'lernplan', 'fokus']) {
        await t.goto(`${BASE}#/${r}`);
        await t.waitForTimeout(1800);
        await t.screenshot({ path: join(process.env.TEASER, `${scheme}-${r || 'home'}.png`) });
      }
      await ctxT.close();
    }
  }

  // REVIEW=<ordner>: Rundgang über alle Seiten (Handy hell/dunkel, Desktop) für die Design-Durchsicht
  if (process.env.REVIEW) {
    const routes = ['', 'lernplan', 'hausaufgaben', 'faecher', 'team', 'analyse', 'musik', 'ki-lernplan', 'hilfe', 'papierkorb', 'einstellungen', 'einstellungen/konto', 'einstellungen/gruppe', 'einstellungen/plus', 'einstellungen/darstellung', 'einstellungen/fokus', 'einstellungen/code', 'fokus'];
    await mo.setViewportSize({ width: 390, height: 844 });
    for (const [page, tag, full] of [[mo, 'm', true], [a, 'd', false]]) {
      for (const scheme of tag === 'm' ? ['light', 'dark'] : ['light']) {
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
        for (const r of routes) {
          await page.goto(`${BASE}#/${r}`);
          await page.waitForTimeout(1300);
          if (full) await page.evaluate(() => { const t = document.querySelector('.tabbar'); if (t) t.style.visibility = 'hidden'; });
          await page.screenshot({ path: join(process.env.REVIEW, `${tag}-${scheme}-${r.replace(/\//g, '_') || 'home'}.png`), fullPage: full && r !== 'fokus' });
          if (full) await page.evaluate(() => { const t = document.querySelector('.tabbar'); if (t) t.style.visibility = ''; });
        }
      }
    }
  }

  await check('Keine Skriptfehler', async () => assert(errors.length === 0, errors.join(' | ')));
} finally {
  await browser.close();
  server.kill();
}

console.log(`\n${passed} bestanden, ${failures.length} fehlgeschlagen`);
if (failures.length) process.exit(1);
