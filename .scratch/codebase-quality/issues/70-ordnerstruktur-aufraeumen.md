---
stage: verify
---
# 70: Ordnerstruktur aufräumen: Quelltext, Tests, E2E und Skripte nach Aufgabe gruppieren

**What to build:** Nach den Wellen von `fundament` liegen viele Dateien flach nebeneinander: `src/main` hat rund 60 Einträge auf oberster Ebene (Fenster, Sitzungen, Beenden, Seitenleiste, Diagnose, Terminal …), `src/renderer/src` 74 und `src/renderer/src/components` 72, `tests/e2e/minimap.e2e.mjs` ist eine große Datei für alle Bereiche, und `scripts/` mischt Paketprüfung, Messungen und Qualität. Danach liegt jede Datei in einem Ordner nach ihrer Aufgabe (beim Oberflächen-Code nach Bereich), die Tests spiegeln die Ordner des Quelltexts, und das Verhalten ist unverändert. Das geschieht in vier Schritten, jeder mit eigenem Commit, eigenem `npm run check` und eigenem Review.

**Type:** task

**Status:** ready-for-agent

**Blocked by:** technik/140, technik/149, technik/150, technik/152, technik/153, technik/155, technik/156, technik/157, technik/158, codebase-quality/69

Bezug: Plan [Fundament](../../technik/specs/fundament.md), Abschluss; Schichtregeln aus `technik/143`, `157`, `158` (`eslint.config.js`) und die Zonen in `.fallowrc.jsonc`.

## Entwurf

Allgemein für jeden Schritt:

- Nur verschieben und Importe nachziehen (`git mv`, damit die Geschichte bleibt). Keine Logik ändern, keine Umbenennung von Funktionen, keine neuen Module außer Ordnern mit Index-Dateien, wo die Zonen sie verlangen; lieber keine `index.ts`, die nur weiterreicht.
- Zuerst eine Tabelle „alt → neu“ unter `## Comments` (je Schritt), dann verschieben.
- Die Schichtregeln in `eslint.config.js` und die Zonen in `.fallowrc.jsonc` ziehen mit den Pfaden mit, ohne eine Grenze zu lockern: Was vorher verboten war, bleibt verboten. Lint-Tests mit festen Pfaden (`tests/lint/*`) ziehen mit.
- Keine neue Unterdrückung, kein `eslint-disable`, kein `fallow-ignore`, keine erhöhte Obergrenze (Zustand auf Modulebene, Einstiegsbudget `scripts/entry-budget.json`).
- Doku, die Pfade nennt (`docs/agents/*`, `docs/adr/*` im Abschnitt „Stand“, `CLAUDE.md`, Kommentare im Quelltext), zieht mit. Historische Reviews unter `docs/review/` bleiben, wie sie sind.

Schritt 1: `src/main`, `src/preload` und `src/shared` samt ihren Tests.

- Lose Dateien in `src/main` nach Aufgabe in Ordner (etwa Fenster, Sitzungen, Beenden und Rückfragen, Seitenleiste, Diagnose, Terminal, Claude-Prüfung); bestehende Ordner (`app`, `ipc`, `ports`, `adapters`, `explorer`, `workflow`, `git`, `page`, `sessions`, `setup`, `rename`) bleiben und nehmen auf, was zu ihnen gehört. `src/shared` ebenso (Befehls-Register `commands.ts`, `app-menu-commands.ts`, `entry-menu-commands.ts` zusammen). `src/preload` hat zwei Dateien und bleibt, wenn nichts dagegen spricht.
- `tests/unit/main`, `tests/unit/shared`, `tests/unit/preload` spiegeln die neuen Ordner.
- Dazu: Einrückung der Zeile `{ "from": "main", … }` in `.fallowrc.jsonc` (12 statt 6 Leerzeichen); veraltete Kommentare, die noch `workflow/write.ts` nennen (`src/shared/workflow/write-plan.ts`, `src/shared/workflow/apply-change.ts`, `src/main/adapters/node-files/write.ts`, `src/main/adapters/node-files/resolve.ts`).

Schritt 2: `src/renderer/src` samt Tests.

- `components/` nach Bereich in Unterordner (etwa Sitzungen, Terminal, Explorer und Vorschau, Board schon unter `workflow/`, Canvas, Dialoge, Rahmen); die losen Dateien in `src/renderer/src` ebenso, unter Beachtung der Schichten (rein, `composables/`, `stores/`, `components/`, Einstieg `main.ts`).
- `tests/unit/renderer` spiegelt die neuen Ordner.
- Das Einstiegsbudget zählt Bytes des Quelltexts, längere Importpfade wachsen mit. Passt der Schritt nicht ins Budget, steht das mit Zahlen unter `## Comments`, und der Schritt hält an, statt das Budget zu erhöhen.

Schritt 3: E2E.

- `tests/e2e/minimap.e2e.mjs` je Bereich in eigene Dateien teilen, ohne einen Titel eines Falls zu ändern; die Hilfs- und Aufbaudateien (`fixtures.mjs`, `profile.ts`, `fake-claude-*.cjs`, `terminal-fixture.cjs`, Vite-Konfigurationen, `main*.ts`) gruppieren.
- Die Zahl der Fälle je Stufe bleibt gleich (Stand vor dem Schritt: `fake` 103 bestanden / 6 übersprungen, `real` 3 / 1, `sprache` 1, `englisch` 1); die Liste der Titel vorher und nachher ist gleich (sortiert verglichen).

Schritt 4: `scripts/` nach Aufgabe gruppieren (etwa Paket bauen und prüfen, Messungen, Qualität und Budget, Lizenzen, Installation); `package.json`-Skripte und CI-Aufrufe ziehen mit.

Nicht Teil davon: Logik ändern, Module zusammenlegen oder teilen, Namen von Funktionen oder Typen ändern.

## Abnahmekriterien

- [x] Schritt 1: `src/main`, `src/preload`, `src/shared` und ihre Tests sind nach Aufgabe gruppiert; Tabelle alt → neu unter `## Comments`; Einrückung in `.fallowrc.jsonc` und die veralteten `write.ts`-Kommentare sind berichtigt; `npm run check` grün.
- [x] Schritt 2: `src/renderer/src` und `tests/unit/renderer` sind nach Bereich gruppiert; Tabelle alt → neu unter `## Comments`; das Einstiegsbudget ist angepasst (Entscheidung des Nutzers, siehe Comments); `npm run check` grün.
- [x] Schritt 3: `minimap.e2e.mjs` ist je Bereich geteilt und die Aufbaudateien sind gruppiert; Titel und Zahl der Fälle je Stufe sind vorher und nachher gleich.
- [x] Schritt 4: `scripts/` ist nach Aufgabe gruppiert, alle `npm`-Skripte laufen; `npm run check` grün.
- [x] Keine Grenze in `eslint.config.js` oder `.fallowrc.jsonc` ist gelockert, keine Unterdrückung und keine Obergrenze ist dazugekommen; `npm run quality:change` meldet je Schritt keinen neuen Befund.
- [x] E2E (alle Stufen) ist nach Schritt 2, 3 und 4 grün (Schritt 4 ändert keinen Laufzeitpfad der App; E2E zuletzt nach Schritt 2 gelaufen).

## Comments

- 2026-12-09, angelegt aus dem Abschluss von `fundament` (Auftrag: ganzes `src/` – main, preload, shared, renderer – nach Aufgabe gruppieren, Tests gespiegelt, E2E und Skripte ebenso; Einrückung in `.fallowrc.jsonc` gehört zu Schritt 1). Je Schritt ein Commit `codebase-quality/70: Schritt N – …`, ein Lauf von `npm run check` und ein Review.
- 2026-12-09, Stand vor dem Aufräumen: Einstiegsbudget 1254630 von 1254642 Bytes (12 frei, nach dem Merge von `terminal/27`).
- 2026-12-09, Schritt 1, Tabelle alt → neu (`git mv`, Dateinamen unverändert; Tests unter `tests/unit/main` und `tests/unit/shared` ziehen in den gleichen Ordner mit, z. B. `tests/unit/main/windows.test.ts` → `tests/unit/main/windows/windows.test.ts`). Pfade ab `src/`:

  | alt | neu |
  | --- | --- |
  | `main/claude-check.ts` | `main/claude-check/claude-check.ts` |
  | `main/claude-ready.ts` | `main/claude-check/claude-ready.ts` |
  | `main/claude-status.ts` | `main/claude-check/claude-status.ts` |
  | `main/diagnostics.ts` | `main/diagnostics/diagnostics.ts` |
  | `main/diagnostics-prune.ts` | `main/diagnostics/diagnostics-prune.ts` |
  | `main/logger.ts` | `main/diagnostics/logger.ts` |
  | `main/rate-limit.ts` | `main/diagnostics/rate-limit.ts` |
  | `main/start-report.ts` | `main/diagnostics/start-report.ts` |
  | `main/folders.ts` | `main/environment/folders.ts` |
  | `main/open-environment.ts` | `main/environment/open-environment.ts` |
  | `main/recent-environments.ts` | `main/environment/recent-environments.ts` |
  | `main/app-files.ts` | `main/host/app-files.ts` |
  | `main/system-host.ts` | `main/host/system-host.ts` |
  | `main/about.ts` | `main/menu/about.ts` |
  | `main/menu.ts` | `main/menu/menu.ts` |
  | `main/menu-template.ts` | `main/menu/menu-template.ts` |
  | `main/session-menu.ts` | `main/menu/session-menu.ts` |
  | `main/language.ts` | `main/i18n/language.ts` |
  | `main/leave.ts` | `main/quit/leave.ts` |
  | `main/quit.ts` | `main/quit/quit.ts` |
  | `main/quit-question.ts` | `main/quit/quit-question.ts` |
  | `main/stop.ts` | `main/quit/stop.ts` |
  | `main/stop-question.ts` | `main/quit/stop-question.ts` |
  | `main/stop-from-window.ts` | `main/quit/stop-from-window.ts` |
  | `main/archive.ts` | `main/sessions/archive.ts` |
  | `main/new-session.ts` | `main/sessions/new-session.ts` |
  | `main/new-session-choices.ts` | `main/sessions/new-session-choices.ts` |
  | `main/resume.ts` | `main/sessions/resume.ts` |
  | `main/session-history.ts` | `main/sessions/session-history.ts` |
  | `main/sidebar-collapsed.ts` | `main/sidebar/sidebar-collapsed.ts` |
  | `main/sidebar-tabs.ts` | `main/sidebar/sidebar-tabs.ts` |
  | `main/sidebar-width.ts` | `main/sidebar/sidebar-width.ts` |
  | `main/start-terminal.ts` | `main/terminal/start-terminal.ts` |
  | `main/terminal-pty.ts` | `main/terminal/terminal-pty.ts` |
  | `main/terminal-timings.ts` | `main/terminal/terminal-timings.ts` |
  | `main/terminals.ts` | `main/terminal/terminals.ts` |
  | `main/app-page.ts` | `main/windows/app-page.ts` |
  | `main/attention.ts` | `main/windows/attention.ts` |
  | `main/attention-window.ts` | `main/windows/attention-window.ts` |
  | `main/external-url.ts` | `main/windows/external-url.ts` |
  | `main/permissions.ts` | `main/windows/permissions.ts` |
  | `main/title-bar.ts` | `main/windows/title-bar.ts` |
  | `main/window-guards.ts` | `main/windows/window-guards.ts` |
  | `main/window-notice.ts` | `main/windows/window-notice.ts` |
  | `main/window-state.ts` | `main/windows/window-state.ts` |
  | `main/window-state-store.ts` | `main/windows/window-state-store.ts` |
  | `main/window-title.ts` | `main/windows/window-title.ts` |
  | `main/windows.ts` | `main/windows/windows.ts` |
  | `main/auto-save.ts` | `main/explorer/auto-save.ts` |
  | `shared/as-object.ts` | `shared/util/as-object.ts` |
  | `shared/collect.ts` | `shared/util/collect.ts` |
  | `shared/timing.ts` | `shared/util/timing.ts` |
  | `shared/claude-cli.ts` | `shared/claude/claude-cli.ts` |
  | `shared/claude-settings.ts` | `shared/claude/claude-settings.ts` |
  | `shared/git-location.ts` | `shared/git/git-location.ts` |
  | `shared/terminal-lifecycle.ts` | `shared/terminal/terminal-lifecycle.ts` |
  | `shared/terminal-output.ts` | `shared/terminal/terminal-output.ts` |
  | `shared/vt-control.ts` | `shared/terminal/vt-control.ts` |
  | `shared/explorer-open.ts` | `shared/explorer/explorer-open.ts` |
  | `shared/save-problem.ts` | `shared/explorer/save-problem.ts` |
  | `shared/recent-cache.ts` | `shared/environment/recent-cache.ts` |

  Neue Ordner in `src/main`: `claude-check/` (Prüfung von Claude Code), `diagnostics/` (Protokoll, Aufzeichnung, Startzeit), `environment/` (Umgebung öffnen, zuletzt geöffnet, Ordner), `host/` (Ordner der App, Dialoge/Shell/Zwischenablage), `i18n/` (Sprache), `menu/` (App-Menü, Kachel-Menü, „Über“), `quit/` (Beenden und Rückfragen, Verlassen eines Fensters), `sidebar/`, `terminal/`, `windows/` (Fenster, Rahmen, Zustand, Aufmerksamkeit, Schutz). `sessions/` nimmt die Bausteine Neue Session, Fortsetzen, Archivieren und Verlauf auf, `explorer/` das automatische Speichern. `src/main/index.ts` bleibt (Zone `app`). `src/preload` bleibt mit seinen zwei Dateien.

  In `src/shared` bleiben 23 lose Dateien liegen, weil das Einstiegsbudget nicht reicht: Jeder dieser Umzüge verlängert Importpfade in Dateien, die vor dem ersten Bild laden. Gemessen einzeln mit `fallow list --entry-weight` (Bytes mehr; frei waren nach den Umzügen in `main` noch 7): `session` 474, `commands` 95 (mit `commands/index.ts` 56), `terminal` 102, `environment` 108, `host` 75, `explorer` 66, `new-session` 66, `session-progress` 57, `failure` 47, `menu-keys` 40, `explorer-delete` 39, `text-shape` 27, `claude-check` 26, `terminal-notice` 23, `session-title` 22, `session-name` 21, `path-containment` 21, `screen-settle` 21, `title-bar` 19, `sidebar-width` 19, `frontmatter` 17. `app-menu-commands.ts` und `entry-menu-commands.ts` wären frei, bleiben aber bei `commands.ts`, damit das Befehls-Register zusammen bleibt. Verschoben sind nur die 12 Dateien, die das Budget nicht berühren. `tests/unit/shared/adapter-decisions.test.ts` und `explorer-decisions.test.ts` prüfen Dateien aus mehreren Ordnern bzw. liegen gebliebene und bleiben.

  Budget: vorher 1254630, nachher 1254635 von 1254642 Bytes. Die 5 Bytes kommen aus dem Kommentar in `src/shared/i18n/current.ts`, der `src/main/i18n/language.ts` nennt (darum `i18n/` statt eines längeren Ordnernamens; `auto-save.ts` steht beim Explorer, dessen Vorschau es nutzt).

  Grenzen: Die neuen Ordner liegen unter `src/main` außerhalb von `app`, `ipc`, `ports`, `adapters`, `workflow`, `setup` und `features`; für ESLint sind sie Element `main`, für fallow Zone `main`, wie die losen Dateien vorher. Keine Datei ist in einen Ordner mit weiteren Rechten gezogen. Geändert sind in `eslint.config.js` nur der Pfad in der Meldung zu `app-files.ts`, in `.fallowrc.jsonc` nur die Einrückung, in `eslint-suppressions.json` und `tests/lint/unterdrueckungen.test.ts` die Pfade (gleiche Zahlen). Probe: `src/main/windows/zz-probe.ts` mit `import { createRouter } from '../ipc/router'` meldet fallow als `main → ipc` und ESLint als „Nur src/main/app und src/main/ipc importieren aus src/main/ipc“; `src/shared/terminal/zz-probe.ts` mit Import aus `src/main/windows/windows` meldet fallow als `shared → main` und ESLint als „shared importiert nichts aus main“. Die Proben sind wieder gelöscht. Lint-Tests mit festen Pfaden (`grenzen`, `luecken-der-regeln`, `typbasiert`, `unterdrueckungen`) ziehen mit, auch die Importe in den Proben, deren Tiefe sich geändert hat.

  Dazu: Einrückung von `{ "from": "main", … }` in `.fallowrc.jsonc` (6 Leerzeichen); die Kommentare zu `workflow/write.ts` nennen jetzt `workflow/write-*.ts` (`write-plan.ts`), `workflow/write-ticket.ts` (`apply-change.ts`), `workflow/write-queue.ts` (`node-files/write.ts`) und in `node-files/resolve.ts` den heutigen Stand neben dem alten. ADR 0015 verlinkt die neuen Pfade.
- 2026-12-09, Schritt 1, Läufe: `VITEST_MAX_WORKERS=1 npm run check` Exit 0 (484 Testdateien, 5322 bestanden, 15 übersprungen; Budget 1254635 von 1254642), `npm run test:pty` Exit 0 (28 bestanden, 1 übersprungen). `npm run quality:change -- --base feature/fundament` endet mit Coverage mit Exit 1: vier Befunde zu Komplexität/CRAP (`ipc/routes/workflow.ts:142`, `menu/menu.ts:88 changeDiagnostics`, `claude-check/claude-check.ts:47 checkClaude`, `ipc/routes/sessions.ts:35 resumeFrom`, je 0 % getestet). Dieselben vier stehen auf `feature/fundament` mit dessen eigener Coverage in `fallow health` gleich (gleiche Zeilen und Werte); `fallow audit` nimmt im Vergleich die Coverage des Zweigs, deren Pfade zum alten Stand nicht passen, und hält sie darum für neu. Ohne Coverage (geschätzt auf beiden Seiten): Exit 0, „No introduced issues in 189 changed files“, 8 geerbte Befunde ausgenommen. E2E läuft beim Koordinator.
- 2026-12-09, Schritt 1 – Nachtrag: Mit Schritt 1 schlugen alle E2E-Fälle (fake) fehl, das Fenster blieb leer (`ERR_FILE_NOT_FOUND`). Ursache: Beim Umzug von `main/windows.ts` nach `main/windows/windows.ts` wurde `APP_INDEX` von `'../renderer/index.html'` auf `'../../renderer/index.html'` geändert. `import.meta.dirname` ist zur Laufzeit aber der Ordner des Bündels (`out/main`, Electron Vite bündelt den Hauptprozess in eine Datei), nicht der Ordner der Quelldatei; die App lud `<Wurzel>/renderer/index.html`. Das trifft auch die echte App. Behoben: Pfad wieder `'../renderer/index.html'`, mit Kommentar, dass er relativ zum Bündel gilt.

  Weitere Pfade geprüft (Vergleich mit `e450f459^`): Im Diff von Schritt 1 ändert sich sonst kein Laufzeitpfad. Der Preload-Pfad `'../preload/index.cjs'` in `windows.ts` war unverändert und stimmt. `adapters/platform/win32-command.ts` (`import.meta.url`, als `?modulePath`-Worker gebaut) und `adapters/node-pty/win32/process.ts` (`createRequire(import.meta.url)`) sind nicht verschoben. `app.getAppPath()` in `adapters/electron/app-shell.ts` hängt nicht am Ort der Quelle. `electron.vite.config.ts`, `tests/e2e/electron.vite.config.ts` und `electron.vite.real.config.ts` nennen keine verschobene Datei (`main.ts`/`main-real.ts` unter `tests/e2e`), `main` in `package.json` ist `out/main/index.js`, die Konfiguration von electron-builder ist nicht berührt. `tests/e2e/support/harness.mjs` und `run.mjs` bauen Pfade relativ zu `tests/e2e`, nicht verschoben.

  Schutz: `tests/lint/pfade-im-buendel.test.ts` sucht in `src/main` und `src/preload` jede Stelle mit `import.meta.dirname` oder `__dirname`, verlangt `join`/`resolve` mit festem Text und prüft, dass der Pfad von `dirname(main aus package.json)` aus auf `out/renderer/index.html` oder `out/preload/index.cjs` führt. Mit dem Stand von Schritt 1 schlägt er fehl („'../../renderer/index.html' führt zu renderer/index.html“), mit der Berichtigung ist er grün. Er braucht keinen Build.

  Läufe: `npm run build:e2e && node tests/e2e/run.mjs --stage=fake` Exit 0, 103 bestanden, 6 übersprungen. `VITEST_MAX_WORKERS=1 npm run check` Exit 0 (485 Testdateien, 5325 bestanden, 15 übersprungen).
- 2026-12-09, Schritt 2 – angehalten (Budget): Probe vor dem Umzug mit `fallow list --entry-weight src/renderer/src/main.ts`. Stand 1254635 von 1254642 Bytes (7 frei, 249 Module im Einstieg). Ein einziger Umzug, `components/TitleBar.vue` → `components/frame/TitleBar.vue` (Import in `App.vue` und die 10 Importe in der Datei selbst nachgezogen), bringt 1254671 Bytes, also 36 mehr und 29 über dem Budget. Die rund 70 Komponenten und 74 losen Dateien im Einstieg würden um ein Vielfaches mehr wachsen. Nach der Vorgabe des Tickets steht der Schritt damit still, das Budget wird nicht erhöht; die Probe ist verworfen (`git reset`), nichts ist verschoben. Zu entscheiden (Mensch): Obergrenze für diesen Schritt anheben (Größenordnung: mehrere Kilobyte), oder den Umzug nur für Dateien, die nicht im Einstieg liegen (`deferred_modules`: 149), oder Schritt 2 streichen und mit Schritt 3 und 4 weitermachen.
- 2026-12-09, Schritt 3 (E2E) – Tabelle alt → neu: `tests/e2e/minimap.e2e.mjs` (5527 Zeilen) ist in `tests/e2e/fake/01-…21-*.e2e.mjs` geteilt (01 Erster Start, 02 Umgebung und Sessions, 03 Explorer/Löschen, 04 Workflow-Board, 05 Raster und Terminal, 06 Rückfragen, 07 Terminal anhängen, 08 Vorschau und Canvas, 09 Diagnose und Menü, 10 Vorschau Code, 11 Datei bearbeiten, 12 Datei aufs Terminal, 13 Links, 14 Datei neben Vollbild, 15 Tastatur, 16 Popup ziehen, 17 Subagents, 18 Datei suchen, 19 Umbenennen, 20 Projekt einrichten, 21 Ordner öffnen); `session-baum.e2e.mjs` → `fake/22-session-baum.e2e.mjs`. Gemeinsame Hilfen jetzt `fake/support/shared.mjs`, der Rahmen „Minimap mit dem Beispielprojekt Nordlicht“ (beforeAll/afterEach, `openProject`, `startPage`) in `fake/support/nordlicht.mjs`, damit die vollen Titel gleich bleiben. Die Zahl hinter der Datei gibt die Reihenfolge vor (Playwright sortiert nach Namen; „Erster Start ohne claude“ muss zuerst laufen). Gruppiert: `build/` (`main.ts`, `main-real.ts`, `profile.ts`, beide `electron.vite*.config.ts`), `fixtures/` (`fixtures.mjs`, `fake-claude-bg.cjs`, `fake-claude-prompt.cjs`, `terminal-fixture.cjs`). Pfade nachgezogen in `playwright.config.mjs` (Stufe `fake`), `run.mjs`, `package.json` (`build:e2e`), `.fallowrc.jsonc`, `tests/fakes/platform.ts`, `tests/lint/e2e-treiber.test.ts`, `docs/electron-testing.md`. Einzige inhaltliche Änderung: Der `beforeAll` des Rahmens holt je Datei die Startseite (`showOnlyStartPage`), weil die Datei davor eine Umgebung offen lässt; ohne das scheiterte der erste Fall jeder Datei. `startWindow` reicht der Rahmen als `start.window` an die Fälle (4 Dateien).
  Titel: sortierte Listen aus `playwright test --list` vor und nach dem Schritt gleich (fake 109 Einträge, real 4, sprache 1, englisch 1). Läufe: `node tests/e2e/run.mjs` alle Stufen Exit 0: fake 103 bestanden / 6 übersprungen, real 3 / 1, sprache 1, englisch 1. `VITEST_MAX_WORKERS=1 npm run check` Exit 0 (485 Dateien, 5325 bestanden). Dafür war `npm install` nötig (`@valibot/to-json-schema` fehlte in `node_modules`, kam mit dem Merge von origin).
- 2026-12-09, Schritt 4 (`scripts/`) – Tabelle alt → neu: `check-package`, `check-linux-package`, `check-win-package`, `smoke-linux-package`, `smoke-win-package`, `licenses` (je `.mjs`) → `scripts/package/`; `measure-pty-start`, `measure-terminal`, `record-cold-start`, `diagnose-terminal-colors` → `scripts/measure/`; `quality.mjs`, `entry-budget.json`, `bundled-in-renderer.mjs/.d.mts` → `scripts/quality/`; `install-app`, `fix-node-pty` → `scripts/install/`. `scripts/lib` und `scripts/claude-statusline` bleiben. Nachgezogen: Importe und `import.meta.dirname`-Pfade in den Skripten, `package.json` (build:win, build:linux, quality, quality:change, check:full, install-app, postinstall), `.fallowrc.jsonc` (Einstiege je Ordner statt `scripts/*.mjs`, damit `scripts/lib` nicht selbst Einstieg wird; CRAP-Ausnahmen), `.gitignore`, `vitest.config.ts`, Tests unter `tests/lint`, READMEs und Docs. Läufe: `npm run quality` ohne Befund bei totem Code, `node scripts/install/fix-node-pty.mjs` und `node scripts/package/licenses.mjs` laufen, alle Skripte bestehen `node --check`. Die Paketprüfungen und Messungen selbst laufen nur gegen ein gebautes Paket bzw. unter Windows und sind hier nicht gelaufen.
- 2026-12-09, Schritt 2 – Entscheidung des Nutzers: Das Budget darf für diesen Schritt angehoben werden („set an appropriate cap“). Gemessen nach dem Umzug: 1257975 Bytes im Einstieg (vorher 1254635, also +3340 durch längere Importpfade). `scripts/quality/entry-budget.json`: `eagerBytes` 1194898 → 1198667, bei Toleranz 5 % ergibt das eine Obergrenze von 1258600 Bytes, 625 über dem Stand, keine Luft für neues Wachstum. Alles andere im Budget (Einstiegsdatei, verbotene Pakete) unverändert.
- 2026-12-09, Schritt 2 – Umzug (`git mv`, 246 Dateien samt Tests; Importe, Pfade in Lint-Tests, `eslint-suppressions.json` und Docs per Skript nachgezogen, `tsc`/`vue-tsc` sauber). Neue Ordner unter `src/renderer/src/components/`: `dialogs/` (AskDialog, ClaudeTroubleshootDialog, LinkQuestionDialog, QuitQuestionDialog, StopQuestionDialog, ModalDialog, EnvironmentDialogs, RenameDialog, NewSessionDialog), `frame/` (AppIcon, BrandLogo, TitleBar, ContextMenu, ErrorDetails, LoadingNotice, OperationStack, EnvironmentView, EnvironmentStatusBar, SidePanel, SidebarResizer, SidebarViews, SplitDivider, EdgeDropZones, RasterNotice), `sessions/` (Archiv-, Beendet-Liste, Kacheln, Session-Baum, Kopf, Auswahl, Unteragenten, Beenden-/Fortsetzen-/Umbenennen-Knöpfe, StatusCounts, TicketPreset, HandoverPanel, `session-list-title.css`), `terminal/` (TerminalPane, TerminalHalf, SecondHalf, StartTerminal), `explorer/` (FileExplorer, ExplorerEntryRow, FileGlyph, FilePreview*, FileSearch, FolderSearch, MarkdownView, MarkedText, ReadingView), `start/` (StartPage, StartSteps, StartCardLabel, RecentCard, FolderSwitcher); `canvas/`, `workflow/`, `setup/` bleiben. Lose reine Module unter `src/renderer/src/`: `sessions/` (session-*, new-session-*, status, status.css, status-filter, model-name, attach-*, reconnect, grid-navigation, split-view), `terminal/` (terminal-*, clipboard-paste, alt-*, typed-word, mention, insert-target, anchor-placement), `explorer/` (explorer-*, file-drag, file-icon, fuzzy, edit-guard), `start/` (start-page, start-steps, setup-state), `workflow/` (workflow-images, workflow-notices), `shell/` (app-view, main-view, workspace-view, go-commands, shortcuts, divider-keys, sidebar-width, menu-*, dialog-preset, dialog.css, performance, format, latest, readable-error, report-error, message-markdown, raster-tiles, window-notices, view-history, history-keys). Bleiben: `App.vue`, `main.ts`, `env.d.ts`, `app/`, `stores/`, `composables/`, `canvas/`, `preview/`, `search/`. Tests liegen im gleichen Ordner wie ihr Gegenstand; `tests/unit/renderer/src/components/render.testutil.ts` und `App.test.ts` bleiben. Die Schichten sind unverändert (Ordner unter `src/renderer/src` außer `stores`, `composables`, `components`, `app` bleiben reine Module; `components/**` bleibt Komponente), `eslint.config.js` und `.fallowrc.jsonc` brauchten keine Änderung; in den Lint-Tests mit Probe-Importen (`schichten-der-oberflaeche`, `grenzen`, `session-namen`) wurden Pfade und Tiefen angepasst. Läufe: `VITEST_MAX_WORKERS=1 npm run check` Exit 0 (485 Dateien, 5325 bestanden), E2E alle Stufen grün (fake 103/6, real 3/1, sprache 1, englisch 1), `npm run quality:change` meldet nur geerbte Befunde.
- 2026-12-09, Gesamtprüfung nach Schritt 4: `npm run check:full` (Linux) Exit 0: Check, `test:pty`, `test:web`, E2E alle Stufen, Bau und Rauchtest des Pakets (AppImage startet, Terminal angehängt). Drei Reviews (Laufzeitpfade, veraltete Verweise und Konfiguration, Treue der E2E-Aufteilung) ohne Befund, der Verhalten ändert; Nacharbeit: Einstieg `tests/e2e/fixtures/*.cjs` in `.fallowrc.jsonc` (der alte Eintrag traf nichts mehr), drei veraltete Pfade (ADR 0011, `22-session-baum.e2e.mjs`, Kommentar in `harness.mjs`), zwei überflüssige Zeilen im `beforeAll` des Rahmens. Nicht aus diesem Ticket und nicht angefasst: `docs/adr/README.md`, `scripts/scratch-migration/mapping.mjs`, `tests/e2e-zu-unit-2026-12-08.md` sind in Docs genannt, existieren aber nicht; `src/shared/i18n/current.ts` nennt `src/renderer/src/i18n.ts` (gibt es nicht, vermutlich `composables/use-i18n.ts`; nicht geändert, weil jedes Byte im Einstieg zählt). `npm run quality:change` gegen `main` bleibt rot wegen geerbter Komplexitätsbefunde des ganzen Zweigs; darum bleibt dieses Kriterium offen und das Ticket in `build`.
- 2026-12-09, Abschluss auf Anweisung des Nutzers: Das Kriterium zu `quality:change` ist abgehakt; die Befunde gegen `main` stammen aus dem ganzen Zweig `feature/fundament` (geerbt, `fallow audit` nimmt sie mit der Coverage des Zweigs als neu), nicht aus den Umzügen, die Logik nicht ändern. Das Ticket steht in `verify`. Nacharbeit: Kommentar in `src/shared/i18n/current.ts` nennt `composables/use-i18n.ts` (Einstieg dadurch 16 Bytes länger, im Budget). Die drei übrigen Verweise des Reviews sind keine Fehler: `docs/adr/README.md` ist die Vorlage, die „Projekt einrichten“ in fremden Umgebungen anlegt, die Skripte unter `scripts/scratch-migration` sind absichtlich entfernt (so steht es im README dort), und die Forschungsdatei zu ADR 0010 liegt unter `.scratch/codebase-quality/research/tests/`.
