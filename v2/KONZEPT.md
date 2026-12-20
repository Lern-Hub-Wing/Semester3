# StudySpace V2 – Diagnose und Konzept

V2 liegt getrennt von der bisherigen Seite im Ordner `v2/` und hat eigene Links:

| | bisher | V2 |
|---|---|---|
| Gruppen-Seite | `/Semester3/` | `/Semester3/v2/` |
| App mit Konten | `/Semester3/app/` | `/Semester3/v2/app/` |

Beide Versionen benutzen dieselben Daten (dieselben Supabase-Projekte, keine Änderung an der Datenbank).
Gefällt V2 besser, ersetzt `v2/src` einfach `src/` (siehe „Übernehmen“ unten).

---

## 1. Warum wirkt die bisherige App wie „von einer KI gemacht“?

Einzeln ist keiner dieser Punkte schlimm. Zusammen ergeben sie genau das Muster, das man von
KI-generierten Oberflächen kennt: alles ist ordentlich, nichts ist entschieden.

1. **Lila auf Dunkelblau.** Lavendel-Akzent, violette Verläufe, violetter Himmel im Panorama.
   Indigo/Violett ist die häufigste Standardfarbe von KI-Werkzeugen und UI-Baukästen – man erkennt sie sofort.
2. **Alles ist eine Karte.** Jeder Inhalt steckt in einem abgerundeten Kasten mit Rand, gleicher Rundung,
   gleichem Abstand. Auf dem Desktop drei gleich große Karten nebeneinander. Dadurch hat keine Seite einen
   Schwerpunkt – alles ist gleich wichtig.
3. **Kleine Großbuchstaben-Überschriften** („UNSER GEMEINSAMES LERNZIEL“, „ÜBERFÄLLIG“, „FOKUS · RUNDE 2 VON 4“,
   „OHNE INTERNET“). Typisches Vorlagen-Muster; echte Apps (Apple, Things, Duolingo) schreiben normal.
4. **Deko-Zahlen.** Fortschrittsringe mit Prozent auf fast jeder Seite (27 %, 25 %, 0 %, 31 %), ein Countdown mit
   Sekunden. Sie sehen nach Daten aus, beantworten aber keine Frage („Was mache ich jetzt?“).
5. **Glas, Leuchten, Aurora.** Das Designsystem hieß „Aurora Glass“: durchsichtige Flächen, Prisma-Kanten, Glanz,
   farbige Leuchtflecken im Hintergrund. Das ist ein Trend-Look, kein Produkt-Look.
6. **Zu viele gleichrangige Funktionen.** Kopfzeile mit Suche, Glocke und Profil *und* Tab-Leiste, 13 Schriftarten zur
   Auswahl, Design-Auswahl beim ersten Start, Glas-Regler, Wetter, Musik. Echte Apps entscheiden für ihre Nutzer.
7. **Klänge aus dem Synthesizer.** Sinustöne und ein C-E-G-Dreiklang beim Erledigen, dazu „Lofi (erzeugt)“,
   „Regen (erzeugt)“, „Rauschen (erzeugt)“. Das klingt nach Testton, nicht nach Gegenstand.
8. **Effekte ohne Aufgabe.** Text, der sich „entschlüsselt“, zählende Ziffern, ein Theme-Wechsel als Wisch,
   Lichtkegel, magnetische Knöpfe. Viele kleine Effekte machen eine App nervös statt hochwertig.
9. **Erklärender Text überall.** „26 von 96 gemeinsamen Erledigungen geschafft.“, „Fokuszeit ohne Pausen“.
   Gute Apps zeigen das Wichtige groß und lassen den Rest weg.

## 2. Was gute Apps anders machen (Recherche)

**Duolingo** – Eine Sache pro Bildschirm. Dicke, „drückbare“ Knöpfe mit sichtbarer Unterkante. Eine eigene,
kräftige Farbe statt Standard-Blau/Lila. Charakter und Humor. Belohnung nur bei echter Leistung (richtige
Antwort, Serie), dann aber deutlich – mit eigenem Klang und eigener Animation. Bewegungs-Regeln: Gefühl, Rhythmus,
verspieltes Timing, jede Bewegung hat einen Zweck, schnell zur Belohnung.

**Things 3** (Apple-Preis, Mac-App des Jahres 2026) – Zurückhaltung: Inhalt zuerst, ein Akzent, viel Weißraum.
Animationen erklären, wo etwas herkommt („klappt auf“ statt „springt“). Der Test des Teams: Wird eine Animation
nach ein paar Tagen lästig, fliegt sie raus. „Simple is hard.“

**Linear** – Hierarchie und Dichte statt Deko. Rahmen und Trenner nur, wo sie Orientierung geben; Navigation tritt
zurück, damit der Inhalt vorne steht.

**Apple (iOS)** – Systemschrift, große Seitentitel, gruppierte Listen, Blätter von unten, klare Druck-Zustände,
Haptik. Wer sich an diese Muster hält, fühlt sich sofort „wie eine echte App“ an.

**Bewegung (Emil Kowalski u. a.)** – Bedienungs-Animationen unter 300 ms, eigene Kurven statt „ease“,
häufige Aktionen gar nicht animieren, Rundungen und Abstände in einem festen Raster.

**Klang (Material Design, Microsoft)** – Sparsam: im Zweifel Stille. Je häufiger ein Klang, desto kürzer, wärmer,
leiser. Klänge, die an echte Gegenstände erinnern, wirken besser als Piepser. Immer abschaltbar.

**Forest** – Eine einzige Metapher (der Baum wächst, während du lernst) verbindet alles; die Belohnung ist sichtbar.

## 3. Konzept V2: „Bergluft“

Leitsatz: **Die App entscheidet für dich, was jetzt dran ist – und sieht dabei aus wie ein Gegenstand, nicht wie
eine Vorlage.**

### Farbe
- Neutrale, leicht warme Flächen (hell `#F4F3F0`, dunkel `#111315`) statt Lila/Navy.
- **Ein Akzent: „Alpenglühen“** (hell `#C8501F`, dunkel `#FF7A45`) – das Licht auf dem Gipfel. Nur für die
  wichtigste Aktion und Fortschritt.
- Grün nur für „erledigt“, Rot nur für „überfällig“.
- Das Panorama ist neu gerendert: Morgenlicht statt violetter Dämmerung.

### Schrift
- Systemschrift (auf dem iPhone SF Pro), große Seitentitel wie in iOS.
- Zahlen in der runden Systemschrift (SF Pro Rounded) – freundlich wie Duolingo, aber ohne Comic-Look.
- Keine Großbuchstaben-Labels. Die App hat eine Schrift; nur die Uhr im Lernmodus behält ihre Schriftauswahl.

### Formen
- Gruppierte Listen statt Karten-Stapel. Karten nur, wo etwas wirklich ein Ding ist (Prüfung, Fokus).
- Knöpfe als abgerundete Rechtecke mit sichtbarer Unterkante, die beim Drücken einsinken.
- Keine Ränder um alles; Trennlinien nur innerhalb einer Gruppe.

### Bewegung
- Start: Logo steigt auf, wandert in die Kopfzeile, das Panorama kommt dazu (siehe Startanimation).
- Bedienung: höchstens 250 ms, ohne Überschwingen. Tabs wechseln sofort (wie in iOS).
- Kein Entschlüsseln, kein Zählwerk, kein Theme-Wisch, kein Glas.

### Klang
- Nur noch zwei Klänge: **„Erledigt“** (Holz, zwei Töne) und **„Fokus fertig“** (kleine Glocke).
- Beide aus derselben Tonart, physikalisch nachgebaut (Anschlag + abklingende Obertöne) statt Sinus-Piepser.
- Antippen, Auswählen, Umschalten: still (zu häufig für Klang). Haptik bleibt.

### Inhalt
- Startseite beginnt mit dem, was heute dran ist, und einem Knopf: „Fokus starten“.
- Prüfung als ruhige Karte mit Tagen statt Sekunden.
- Fortschritt als „3 von 5 erledigt“ statt Ring mit Prozent.

### Entfernt
- **Musik komplett** (Seite, Mini-Player, erzeugte Klänge, Musik im Fokus-Modus).
- Design-Auswahl beim ersten Start und in den Einstellungen, Glas-Regler, Aurora-Hintergrund, Wetter im Hintergrund.
- Kreise/Balken-Umschalter (Fortschritt ist immer ein Balken mit Zahl), Kreis-Wisch beim Theme-Wechsel,
  magnetische Knöpfe, gestaffelte Listen, Farbscheine auf Karten, glänzende Avatare.

## 4. Was in V2 umgesetzt ist

| Bereich | Datei(en) |
| --- | --- |
| Farben, Schrift, Flächen, Knöpfe mit Unterkante, Tab-Leiste | `src/styles/v2.css` (liegt über `index.css`) |
| Logo (Alpenglühen + Fels), App-Icons, iOS-Startbilder (nur Grund, hell/dunkel) | `src/components/Logo.tsx`, `scripts/generate-icons.mjs`, `public/icons`, `public/splash` |
| Startanimation: Gipfel steigen auf, Schriftzug aus der Maske, Logo gleitet an seinen Platz | `src/components/StartAnimation.tsx` |
| Startseite: Begrüßung, Prüfung in Tagen, Fokus-Knopf, Heute, Noch offen, Hausaufgaben | `src/pages/Dashboard.tsx`, `src/components/dashboard/*` |
| Klänge: Holz-Doppelton „Erledigt“, Glocke „Fokus fertig“, sonst still | `src/lib/sound.ts`, `src/lib/chime.ts` |
| Panorama im Morgenlicht | `scripts/render-mountains.mjs`, `public/scenery` |
| Fokus-Farben (Fokus Orange, lange Pause Blau, kurze Pause Grün) | `src/components/FocusPanel.tsx` |
| Musik entfernt | `pages/Music.tsx`, `components/music/`, `store/music.ts`, `store/player.ts`, `lib/ambience.ts` gelöscht |

Daten: V2 nutzt **dieselben Supabase-Projekte** wie die bisherige Seite und App – keine Migration, keine
eigene Datenbank. Gerätebezogene Einstellungen (Hell/Dunkel, Klänge) teilen sich beide Versionen im Browser.

Bekannte Grenzen:
- Anmeldung mit Apple/Google in `/v2/app/` braucht die Adresse `…/v2/app/` als erlaubte Weiterleitung im
  App-Supabase-Projekt (Authentication → URL Configuration). E-Mail + Passwort funktioniert ohne.
- Push-Benachrichtigungen nur in einer Version einschalten, sonst kommen sie doppelt.
- Der Admin-Bereich bleibt unter `/app/admin/`; V2 verlinkt dorthin.

## 5. Übernehmen

Wenn V2 die bisherige Version ersetzen soll:

1. `src/` durch `v2/src/` ersetzen, `public/` durch `v2/public/`, `index.html` durch `v2/index.html`,
   `scripts/render-mountains.mjs` und `scripts/generate-icons.mjs` durch die V2-Fassungen.
2. In `src` die Pfade `../../../supabase` wieder zu `../../supabase` machen (`lib/push.ts`,
   `pages/NotificationSettings.tsx`, drei Tests).
3. In `src/components/layout/MovedScreen.tsx` und beim Admin-Link in `src/pages/Settings.tsx` die
   V2-Sonderfälle (`/v2/app/`) entfernen.
4. Den Ordner `v2/`, die `*:v2`-Skripte in `package.json` und die V2-Schritte in
   `.github/workflows/deploy.yml` entfernen; in `src/sw.ts` darf `/v2/` in der Sperrliste bleiben.
5. Den Namen auf dem Home-Bildschirm („StudySpace 2“ in `index.html` und `vite.config.ts`) wieder auf
   „StudySpace“ setzen.
6. Die Browsertests (`scripts/e2e.mjs`, `scripts/e2e-app.mjs`) an die neue Startseite anpassen
   (z. B. gibt es kein Prüfungs-Karussell und keine Design-Auswahl mehr).
