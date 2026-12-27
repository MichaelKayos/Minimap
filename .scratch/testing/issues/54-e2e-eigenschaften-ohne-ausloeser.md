---
stage: build
---

# 54: E2E-Prüfungen ohne Auslöser nach tests/e2e/eigenschaften/

**Früher:** `technik/218`

**What to build:** Die Fälle aus 05b, 05c, 09 und 23-app-schema werden eingeordnet. Prüfungen ohne Auslöser durch den Nutzer (Last, `app://` mit CSP, Diagnose, Startprotokoll, weniger Bewegung) ziehen nach `tests/e2e/eigenschaften/`, der Rest wird Journey im passenden Job, nach unten verschoben oder gestrichen.

**Type:** task

**Blocked by:** 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Plan: `.scratch/testing/specs/e2e-journeys.md`. Abschnitt „Was keine Journey ist“ der Strategie. Eigene Dateien: 05b-raster-anhaengen-und-last, 05c-raster-zwanzig-kacheln, 09-diagnose-und-menue, 23-app-schema.

## Abnahmekriterien

- [x] Unter `## Comments` steht die Bestandstabelle: jeder Fall der vier Dateien → Eigenschaft, 1 (Journey im Job …), 2 (nach unten) oder 3 (streichen) → Ziel.
- [x] In `tests/e2e/eigenschaften/` liegt nur, was keinen Auslöser durch den Nutzer hat. Jede Datei nennt oben in einem Satz die Eigenschaft, die sie prüft.
- [x] Fälle mit Auslöser liegen als Journey im Ordner ihres Jobs nach dem Rezept.
- [x] Bilder, die die eigenen Dateien mit `readmeShot` machen, entstehen weiter.
- [x] Die vier Dateien unter `tests/e2e/fake/` sind gelöscht, `minimumPassed.fake` ist als Untergrenze mit 10 % Puffer neu gesetzt.
- [ ] `npm run test:e2e -- --stage=fake` und `npm run check` laufen grün.

## Comments

- 2026-12-14, übergeben von 43: „das Fenster misst wie in der CI 1024 × 684 (31)“, `tests/e2e/fake/01-erster-start.e2e.mjs:9`. Eine Prüfung ohne Auslöser durch den Nutzer (Größe des ersten Fensters), darum eine Eigenschaft. Die Datei enthält nur noch diesen Fall; er läuft als erster des Laufs mit dem ersten Fenster, was in `eigenschaften/` (nach `fake/` und `jobs/` sortiert) nicht mehr gilt: Dort vorher prüfen, ob Fenster und Maße nach den Journeys noch dieselben sind. Der Kommentar in `tests/e2e/fixtures/fixtures.mjs:122` („Der erste Fall prüft die Seite „claude fehlt““) stimmt seit 43 nicht mehr: Die Journey „Projekt aufnehmen › Claude Code nachinstallieren“ startet die App selbst ohne `claude` neu; `claude-fehlt` am Anfang räumt jetzt der erste Rahmen `nordlicht()` weg.
- 2026-12-14, übergeben von 48: `tests/e2e/fake/04-workflow-board.e2e.mjs:47`, Fall „hält Filter, Liste, Details und schmales Fenster in ihrem Platz (workflow-board/28, 46)“. Maße des Workflow-Boards im echten Fenster (Schalter „Nur offene“ springt nicht, Liste neben den Details bei 1200 px ohne seitliches Rollen, Aktionen bei 1200 × 800 in einer Zeile, 640 px ohne Überlauf). happy-dom misst kein Layout, darum kein Komponententest; einen eigenen Auslöser hat der Fall nicht. Er gehört zu den Eigenschaften; die Datei behält nur ihn und braucht `tests/e2e/support/workflow-board.mjs` (`card`, `closeDetails`, `details`, `useBoardTickets`).
- 2026-12-14, übergeben von 53: „legt nach einem Absturz des Hauptprozesses einen Bericht in der Ablage von Crashpad ab“, `tests/e2e/fake/24-absturzberichte.e2e.mjs:29`. Den Absturz löst der Treiber aus (`host.process.crashMain()`), kein Nutzer; geprüft wird, dass Crashpad den Bericht in einem Ordner ablegt, den `pruneCrashReports` kennt (`CRASH_REPORT_FOLDERS` in `src/main/adapters/electron/diagnostics-prune.ts`). Das ist eine Eigenschaft, keine Journey von Job 12. Die Datei bleibt unverändert stehen, mit ihrer Hilfe `filesUnder`; der Fall startet die App am Ende neu (`restartApp`).
- 2026-12-14, übergeben von 52: drei Fälle in `tests/e2e/fake/28-shell-oeffnen.e2e.mjs`, Last einer Shell ohne eigenen Auslöser durch den Nutzer (die Strategie nennt „5 MB Ausgabe“ unter den Eigenschaften): „misst die Ausgabe einer Shell unter Last: Fenster und andere Shell bleiben bedienbar“ (`28-shell-oeffnen.e2e.mjs:34`, vorher `:101`), „neu laden mitten in einer angehaltenen Flut: Die Shell bleibt, der Helfer hängt nicht, eine neue Shell meldet sich“ (`:119`, vorher `:186`), „hält eine Shell ohne Ende aus (wie yes): Echo, Ereignisschleifen und Speicher bleiben in Grenzen“ (`:159`, vorher `:226`). Die Datei enthält nur noch diese drei mit `screenOf` und `shellIds`; das Öffnen einer Shell prüft Job 11 (`tests/e2e/jobs/11-eine-shell-nutzen/`). Gelaufen am 14. Dezember 2026 unter Windows: 3 bestanden, 44 s.
- 2026-12-14, umgesetzt (54). `tests/e2e/fake/` ist gelöscht; zehn Dateien, 24 Fälle (`--list`: 131 Fälle in 79 Dateien, vorher 133 in 78; neu 19 Fälle in zehn Eigenschaften, drei Journeys, zwei Unit-Tests). Eingeordnet wie folgt:

  | Fall (alt) | Kategorie | Ziel |
  | --- | --- | --- |
  | 01-a „das Fenster misst wie in der CI 1024 × 684“ (`01-erster-start.e2e.mjs:9`) | Eigenschaft | `eigenschaften/erstes-fenster.e2e.mjs:11`, läuft als erste Datei des Laufs |
  | 02-b „hält den Tastaturfokus im schmalen Explorer …“ (`02-umgebung-und-sessions.e2e.mjs:11`), Schublade und Datei | 1 | Job 04, Use Case 1, Abzweig „Schublade im schmalen Fenster“, `jobs/04-…/datei-ansehen.e2e.mjs:146` |
  | 02-b, Rest: Fokus nach Zurück aus dem Archiv | 2 | Überschrift: `tests/unit/renderer/src/components/frame/EnvironmentView.keys.test.ts:333`; zurück auf „Archiv (…)“: `EnvironmentView.keys.test.ts:351` (neu) |
  | 04-a „hält Filter, Liste, Details und schmales Fenster in ihrem Platz“ (`04-workflow-board.e2e.mjs:47`) | Eigenschaft | `eigenschaften/workflow-board-masse.e2e.mjs:97` |
  | 05b-a „hängt zehn Sessions an …“ (`05b-raster-anhaengen-und-last.e2e.mjs:22`) | Eigenschaft | `eigenschaften/raster-anhaengen.e2e.mjs:45` |
  | 05b-b „bewegt mit „weniger Bewegung“ nichts …“ (`:103`) | Eigenschaft | `eigenschaften/weniger-bewegung.e2e.mjs:46` |
  | 05b-c „lässt die Suche im Fokus, wenn das Terminal dahinter fertig anhängt“ (`:158`) | 1 | Job 10, Use Case 2, Abzweig „PTY und Fokus“, `jobs/10-etwas-finden/session-suchen.e2e.mjs:85` |
  | 05b-d „rechnet beim Ziehen am Fensterrand die Kacheln erst am Ende neu“ (`:193`) | Eigenschaft | `eigenschaften/raster-anhaengen.e2e.mjs:82` |
  | 05b-e „bleibt bedienbar, wenn drei Sessions zugleich je 5 MB ausgeben“ (`:231`) | Eigenschaft | `eigenschaften/terminal-flut.e2e.mjs:28` |
  | 05c-a „behält bei zwanzig Kacheln, darunter Shells, … Bild und Spaltenzahl“ (`05c-raster-zwanzig-kacheln.e2e.mjs:33`) | Eigenschaft | `eigenschaften/raster-zwanzig-kacheln.e2e.mjs:107` |
  | 05c-b „misst das Raster mit zwanzig Sessions bei 1920 × 1080 und 1200 × 800“ (`:88`) | Eigenschaft | `eigenschaften/raster-zwanzig-kacheln.e2e.mjs:147` (Bilder weiter über `MINIMAP_E2E_ASSETS`) |
  | 05c-c „gibt unter Linux zwanzig PTYs … dieselbe Spaltenzahl“ (`:181`) | Eigenschaft | `eigenschaften/raster-zwanzig-kacheln.e2e.mjs:188`, nur Linux |
  | 05c-d „filtert das Raster über die Zähler, mit der Tastatur …“ (`:245`), Filter und Tastatur | 3 | `tests/unit/renderer/src/components/frame/EnvironmentView.test.ts:127,139,188,205`; Enter und Leertaste auf dem Zähler sind Verhalten eines `<button>` |
  | 05c-d, Rest: Kachel rückt nach vorn, Größen bleiben (U6) | Eigenschaft | `eigenschaften/raster-anhaengen.e2e.mjs:111` |
  | 05c-e „beendet eine Session über das Quadrat auf der Kachel“ (`:307`) | 3 | `jobs/12-nichts-verlieren/beendete-session-zurueckholen.e2e.mjs:29` (■ auf der Kachel, „Session beendet“), `jobs/03-mit-einer-session-arbeiten/session-beenden.e2e.mjs:62` (keine Meldung des Systems), `tests/unit/renderer/src/components/sessions/StopButton.test.ts:49` (der Klick öffnet die Kachel nicht) |
  | 09-a „speichert eine Diagnoseaufzeichnung …“ (`09-diagnose-und-menue.e2e.mjs:30`) | Eigenschaft | `eigenschaften/protokoll-und-diagnose.e2e.mjs:32` |
  | 09-b „schreibt beim Start genau eine Zeile start …“ (`:53`) | Eigenschaft | `eigenschaften/protokoll-und-diagnose.e2e.mjs:70` |
  | 09-c „protokolliert Fehler der Oberfläche und bietet nach einem Absturz „Neu laden““ (`:77`) | Eigenschaft | `eigenschaften/protokoll-und-diagnose.e2e.mjs:92` |
  | 09-d „hat ein deutsches Menü, feste Rechte und lässt nur das Kopieren zu“ (`:166`), Rechte und Zwischenablage | Eigenschaft | `eigenschaften/oberflaeche-abgeschottet.e2e.mjs:44` |
  | 09-d, Menü oben je System | 3 | `tests/unit/main/adapters/electron/menu-template.test.ts:294,309` |
  | 09-d, `webPreferences` | 3 | `tests/unit/main/windows/windows.test.ts:75` |
  | 09-e „schaltet ohne Neustart auf Englisch und zurück“ (`:208`), neues Fenster gleich englisch | 2 | `tests/unit/main/windows/windows.test.ts:87` (neu) |
  | 09-e, Rest: Menü und offenes Fenster folgen | 3 | `tests/e2e/sprache/gemerkt.e2e.mjs:22-23`, `tests/unit/main/menu/menu.test.ts:83`, `menu-template.test.ts:309` |
  | 22b-b „Tickets: Klick auf den Titel und „Ticket öffnen“ im Menü …“ (`22b-session-baum-menue.e2e.mjs:41`) | 1 | Job 07, neuer Use Case 8 „Ticket aus dem Session-Baum öffnen“, `jobs/07-backlog-steuern/ticket-aus-dem-session-baum-oeffnen.e2e.mjs:28` |
  | 23-a „lädt über app://minimap mit der CSP als Kopfzeile …“ (`23-app-schema.e2e.mjs:5`) | Eigenschaft | `eigenschaften/oberflaeche-abgeschottet.e2e.mjs:21` |
  | 24-a „legt nach einem Absturz des Hauptprozesses einen Bericht … ab“ (`24-absturzberichte.e2e.mjs:29`) | Eigenschaft | `eigenschaften/nach-einem-absturz.e2e.mjs:32` |
  | 28-c „misst die Ausgabe einer Shell unter Last …“ (`28-shell-oeffnen.e2e.mjs:34`) | Eigenschaft | `eigenschaften/shell-unter-last.e2e.mjs:51` |
  | 28-d „neu laden mitten in einer angehaltenen Flut …“ (`:119`) | Eigenschaft | `eigenschaften/shell-unter-last.e2e.mjs:133` |
  | 28-e „hält eine Shell ohne Ende aus (wie yes) …“ (`:159`) | Eigenschaft | `eigenschaften/shell-unter-last.e2e.mjs:189` |

  Mechanik: `stageSpecs` in `scripts/lib/e2e-plan.mjs` liest `eigenschaften/` und `jobs/`. `--files` nimmt den Anfang eines Job-Ordners oder einer Eigenschaft (`07`, `raster`) oder einen Pfad ab `tests/e2e/` (`jobs/07-backlog-steuern/ticket`). `KERN` und `AREAS` (`--affected`) nennen Pfade unter `jobs/` und `eigenschaften/`. Playwright sortiert nach Pfad, also laufen die Eigenschaften zuerst und `erstes-fenster` als erste Datei (`--list`: 131 Fälle in 79 Dateien, vorher 133 in 78). `tests/e2e/timings.json` trägt noch die alten Namen; `parallel.mjs` teilt dann nach dem Median (geprüft, vier gleiche Teile). Neu messen mit `node scripts/measure/e2e-timings.mjs <lauf> --write` nach einem seriellen Lauf. `minimumPassed` ist unverändert (55).

  Rot gesehen (Wirkung in `src/` zurückgenommen, `npm run build:e2e`, Lauf, dann `git checkout -- src`, `git status src` leer):

  | Prüfung | Rücknahme | rot an |
  | --- | --- | --- |
  | `erstes-fenster.e2e.mjs:11` | `frameOptions` in `title-bar.ts` ohne verborgene Titelleiste | „Inhalt: so groß wie das Fenster …“ (`:19`) |
  | `nach-einem-absturz.e2e.mjs:32` | `crashReporter.start` in `diagnostics.ts` entfernt | „Der Hauptprozess stürzt ab: ein fertiger Bericht …“ |
  | `oberflaeche-abgeschottet.e2e.mjs:21` | `object-src 'none'` aus der CSP in `app-protocol.ts` | „index.html kommt mit der CSP als Kopfzeile“ (`:29`) |
  | `oberflaeche-abgeschottet.e2e.mjs:44` | `restrictPermissions` in `app-shell.ts` erlaubt alles | „Benachrichtigungen sind abgelehnt“ (`:46`) |
  | `protokoll-und-diagnose.e2e.mjs:32` | Messpunkt `sample` in `diagnostics.ts` umbenannt | „operations.jsonl: Prozesswerte …“ (`:59`) |
  | `protokoll-und-diagnose.e2e.mjs:70` | `usable` aus der Zeile `start` (`start-report.ts`) | „Die Abschnitte … sind gemessen“ (`:85`) |
  | `protokoll-und-diagnose.e2e.mjs:92` | Zuhörer `unhandledrejection` in `report-error.ts` entfernt | „Ein Fehler und eine Ablehnung …“ |
  | `raster-anhaengen.e2e.mjs:82` | `ResizeObserver` in `use-xterm.ts` rechnet bei jedem Schritt | „30 Schritte …“ (`:107`, 30 statt höchstens 2) |
  | `raster-zwanzig-kacheln.e2e.mjs:147` | Mindestbreite der Kachel 260 statt 428 px (`SessionOverview.vue`) | „1200 × 800: zwei Spalten …“ (`:182`, 3 Spalten) |
  | `shell-unter-last.e2e.mjs:133` | Shell endet auch beim Neuladen (`terminals.ts`) | „2 s ohne Zeichnen, dann neu laden …“ |
  | `terminal-flut.e2e.mjs:28` | Fehler eingebaut: `TerminalPane.vue` schreibt je Ausgabe nur 4096 Zeichen | „Jede Flut zeigt ihr Ende“ |
  | `weniger-bewegung.e2e.mjs:46` | Regeln für `prefers-reduced-motion` in `SessionTile.vue` und `utilities.css` | „„Weniger Bewegung“ an: nichts bewegt sich“ (`:65`); die globale Regel allein: grün |
  | `workflow-board-masse.e2e.mjs:97` | Kopf der schmalen Liste `static` (`BoardTicketList.vue`) | „Liste mit den Details von #02 …“ (`:123`) |
  | `jobs/04-…/datei-ansehen.e2e.mjs:146` | `focusCurrent` beim Öffnen der Schublade (`use-sidebar-drawer.ts`) | „Seitenleiste öffnen: der Fokus steht im Explorer“ (`:157`) |
  | `jobs/07-…/ticket-aus-dem-session-baum-oeffnen.e2e.mjs:28` | `open-ticket` in `SessionTreeRow.vue` entfernt | „Titel der Überschrift anklicken …“ (`:39`) |
  | `jobs/10-…/session-suchen.e2e.mjs:85` | `ModalDialog.vue` mit `show()` statt `showModal()` und `terminal.focus()` ohne Bedingung (`TerminalPane.vue`) | „Die Tastatur bleibt im Feld der Suche“ (`:116`). Grün blieben: `app-search` aus `holdsKeys` allein, `terminal.focus()` ohne Bedingung allein; die Journey wird erst rot, wenn das modale `<dialog>` fehlt. `show()` allein nicht gelaufen |
  | `tests/unit/main/windows/windows.test.ts:87` (neu) | Sprache in `windows.ts` fest auf `de` | rot |
  | `EnvironmentView.keys.test.ts:351` (neu) | `restoreFocus` nach `backToGrid` (`EnvironmentView.vue`) entfernt | rot |

  Nicht eigens rot gesehen: `raster-anhaengen.e2e.mjs:45` und `:111`, `raster-zwanzig-kacheln.e2e.mjs:107` (`:188` nur unter Linux), `shell-unter-last.e2e.mjs:51` und `:189`; sie sind übernommen, wie sie in `fake/` liefen.

  Läufe am 14. Dezember 2026 unter Windows, Bildschirm gesperrt (`LogonUI`), darum scheitern die Fälle mit der Zwischenablage:

  | Lauf | bestanden | übersprungen | gescheitert | Dauer |
  | --- | --- | --- | --- | --- |
  | `--files=eigenschaften/,` die drei Journeys, Ende | 23 | 1 (Linux) | 1: `datei-ansehen.e2e.mjs:61`, Zwischenablage | 2,9 min |
  | `--kern` (33 Fälle) | 31 | 0 | 2: `datei-ansehen.e2e.mjs:61`, `session-oeffnen-und-tippen.e2e.mjs:117`, beide Zwischenablage | 3,2 min, mit Bau 3,5 min |
  | `--files=eigenschaften/raster-anhaengen` nach den Korrekturen | 3 | 0 | 0 | 0,5 min |

- 2026-12-14, Orchestrator: gebaut in Welle 4, Prüfung am Ende. Commits 300decb12 bis fc5c5811d. tests/e2e/fake/ gelöscht; 10 Eigenschaften mit 19 Fällen, 3 Journeys (Job 04, 07, 10), 2 Unit-Tests; --affected, --files und KERN auf jobs/ und eigenschaften/ umgestellt. Gezielt 23 bestanden, 1 übersprungen (Linux), 1 gescheitert (Zwischenablage, gesperrter Bildschirm). --list: 131 Fälle.

- 2026-12-14, Orchestrator, Gesamtprüfung: `npm run check` auf da3a35991 grün (885 Testdateien, 9766 Tests bestanden, 36 übersprungen; Build, Budget und fallow ohne Befund). `npm run quality:change -- --base 5c84227d1` ohne neuen Befund.
  - Voller Fake-Lauf (Windows, Bildschirm gesperrt): 123 bestanden, 1 übersprungen, 8 gescheitert, 16,9 min, Untergrenze 117 erfüllt. 7 Fehler sind die Journeys mit Zwischenablage (01 nachinstallieren, 02 beendete-nachlesen, 03 ausgabe-lesen und Strg+V, 04 datei-ansehen, 05 Zwischenablage, 11 ausgabe-der-shell): bei gesperrtem Bildschirm ist die Zwischenablage für alle Prozesse unerreichbar. 1 Fehler `04/dateien-loeschen:76` (Entf erreichte den Explorer nicht), im Lauf von Job 04 allein grün (12 bestanden, nur datei-ansehen an der Zwischenablage gescheitert): wackelig, beobachten.
  - Fehlt: ein voller Lauf bei entsperrtem Bildschirm, am besten `npm run test:e2e:parallel`; deshalb bleiben die Kriterien mit grünem `test:e2e`/GREP-Lauf offen.

- 2026-12-14, Orchestrator, Lauf bei entsperrtem Bildschirm auf 2ea36d91e: `npm run test:e2e:parallel` grün (fake in 4 Teilen: 130 bestanden, 1 übersprungen; real 4, sprache 1, englisch 1 grün; 267 s). Unter Last einmal gescheitert, einzeln grün: `jobs/03-…/session-oeffnen-und-tippen.e2e.mjs:48` „Getipptes kommt in der Session an …“ (wackelt, beobachten). Alle Journeys mit Zwischenablage grün; rot gesehen mit zurückgenommenem `api.clipboard.writeText` (TerminalPane.vue, ShellTerminal.vue) und `readPaste` (TerminalPane.vue): 03 Ausgabe kopieren (:82), 03 Strg+V (:154), 11 Ausgabe der Shell (:118) scheitern am erwarteten Schritt. `npm run check` grün (s. o.).

- 2026-12-14, Orchestrator: Nach dem Merge von origin/main (5791be685) ist der Job im vollen Lauf rot (Rückfrage zu parallelen Schreibern, Strg+Umschalt+R, Markdown-Vorschau u. a. aus main). Zurück in die Bauspalte, Kriterium „E2E grün“ wieder offen; Nachzug in 58.

- 2026-12-15, Orchestrator, Stand 24ac7fdac (main gemergt, testing/56–58 gemergt): `npm run test:e2e:parallel` grün ohne Wiederholung (fake 139 bestanden, 1 übersprungen; real 31, sprache 1, englisch 1; 466 s). `quality:change -- --base origin/main` ohne Befund. `npm run check`: Tests grün (13423), scheitert nur in `fallow health` an `src/renderer/src/components/frame/EnvironmentView.vue:224` (Template, kognitiv 16), Datei gegenüber origin/main unverändert, also aus main. Darum bleibt das Kriterium mit `npm run check` offen.
