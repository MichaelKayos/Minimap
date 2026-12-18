# Karte: Prozesse und Zusammenbau

Stand: `main` bei 6b987b634, erfasst am 18. Dezember 2026. Beschreibt den Ist-Zustand. Die Teile, die PR #49 berührt, sind auf dem gemergten Stand 94b02eb4a nachgeführt.

## Verantwortung

Der Baustein legt fest, welche Prozesse laufen und wie der Hauptprozess entsteht, startet und endet.

Er tut:

- den Hauptprozess aus Teilen bauen (`compose`) und die echten Teile wählen (`hostParts`)
- jede Ressource in eine Liste eintragen (`own`) und daraus Abbau und Schritte beim Beenden ableiten
- nur eine Instanz je Profil zulassen, ein zweiter Start holt das Fenster nach vorn
- Fenster öffnen, merken (Größe, Lage, Layout), schließen oder in den Tray legen
- das Beenden als einen Ablauf führen: Rückfrage, Schritte mit Zeitgrenze, genau ein `app.quit()`
- das native Menü, das Protokoll, die Startzeit und die Absturzberichte
- jede Seite schützen (keine Navigation, kein neues Fenster, keine Rechte) und ihren Bereich (`ConnectionScope`) führen
- Build und Paket: Bündel für Hauptprozess, Preload und Oberfläche, Fuses, Dateilisten je System

Er tut nicht:

- Fachlogik von Sessions, Terminals, Board, Git oder Explorer (die Funktionen unter `src/main/<funktion>/`)
- den Vertrag und die Routen (`vertrag-und-ipc`)
- die Adapter selbst (`kern-und-ports`)
- die Ladeschritte in der Oberfläche (`oberflaechen-architektur`)

## Prozessmodell

| Prozess | Code | Gebaut als | Wer startet ihn |
|---|---|---|---|
| Hauptprozess (Node + Electron, ESM) | `src/main/index.ts` | `out/main/index.js` (electron-vite `main`) | das Programm |
| Preload (Sandbox, CommonJS) | `src/preload/index.ts` | `out/preload/index.cjs` (`electron.vite.config.ts:24-32`) | jedes `BrowserWindow` (`src/main/adapters/electron/windows.ts:166`) |
| Oberfläche je Fenster (Vue) | `src/renderer/` | `out/renderer/`, geladen über `app://minimap`, beim Entwickeln vom Dev-Server (`src/main/adapters/electron/windows.ts:136`, `:192`) | `windows.ts` |
| Arbeits-Threads der Oberfläche | Vorschau, Dateisuche | Worker im Bündel der Oberfläche | die Oberfläche |
| PTY-Helfer (nur Windows, `utilityProcess`) | `src/main/adapters/node-pty/win32/process.ts` | eigenes Modul über `?modulePath` (`src/main/adapters/node-pty/win32/pty.ts:23`, `:240`) | `pty.warmUp()` nach „bereit“ (`src/main/app/compose.ts:454`) |
| Erweiterungs-Host (`utilityProcess`) | `src/extension-host/index.ts` | `out/main/extension-host.js`, zweiter Einstieg (`electron.vite.config.ts:12-14`) | `extensionHostParts` nach den Routen (`src/main/app/compose.ts:311`, `:391`), Adapter `src/main/adapters/electron/extension-host-port.ts:56` |
| Gäste des Studios | `WebContentsView` | eigene Renderer | Browser-Host im Studio |
| `minimap-inbox` (MCP über stdio) | `src/main/app/inbox-stdio.ts`, Einstieg `scripts/package/inbox-entry.mjs` | eigenes Bündel und Node-SEA (`npm run build:inbox`), im Paket unter `resources/bin/` (`electron-builder.yml`, `extraResources`) | `claude` über `--mcp-config` |
| MCP-Prozesse „studio“ und „extensions“ | `src/main/app/mcp-server-mode.ts`, `src/main/adapters/mcp-server-process.ts` | Programm der App mit `--minimap-mcp-server=<art>` (`src/shared/mcp/server-switch.ts`, `src/main/adapters/studio-tool/host.ts:59-68`), ohne `ELECTRON_RUN_AS_NODE`, darum auch im Paket | `claude` über `--mcp-config` |
| Paketprobe | `src/main/app/qualify-session-storage.ts` | Teil des Hauptprozesses, Schalter `--qualify-session-storage` (`src/main/index.ts:17-24`) | CI und Skripte |
| Kindprozesse | `claude`, `codex`, Shells in der PTY; `git`, `rg`, `ps`, Vorbereitung eines Worktrees | Programme des Systems | Adapter |
| Crashpad | Absturzberichte, nur lokal | Electron | `diagnostics.startCrashReports()` vor „bereit“ (`src/main/app/compose.ts:220`) |

Kein Daemon: Der Kern bleibt im Hauptprozess ([ADR 0024](../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md)).

## Aufbau

| Modul | Pfad | Ein Satz |
|---|---|---|
| Einstieg | `src/main/index.ts` | Wählt zwischen MCP-Prozess, Paketprobe und App und ruft `compose(hostParts(), hostShell)`. |
| Zusammenbau | `src/main/app/compose.ts` | Baut alle Teile in fester Reihenfolge, meldet Routen und Ereignisse an und startet nach „bereit“ Menü, Tray und das erste Fenster. |
| Echte Teile | `src/main/app/host-parts.ts` | Der einzige Ort, der Adapter für den Zusammenbau wählt; der E2E-Einstieg ersetzt die Plattform. |
| Teile-Vertrag | `src/main/app/app-parts.ts` | `AppParts`: was der Hauptprozess von außen bekommt. |
| Teilbauten | `src/main/app/*-parts.ts`, `event-sources.ts`, `provider-registry.ts`, `native-lifecycle.ts`, `wire-reviews.ts`, `workflow-actors.ts` | Ausgelagerte Stücke des Zusammenbaus je Funktion (Autopilot, Beiträge der Erweiterungen, Erweiterungs-Host, Schemata, Ereignisquellen, Studio, Worktrees, Tray, Anbieter, Reviews, Workflows). |
| Fachlogik im Zusammenbau | `src/main/app/aggregate-sessions.ts`, `direct-aliases.ts`, `session-migration.ts`, `workflow-session-*.ts`, `workflow-prompt.ts` | Logik, die mehrere Funktionen verbindet und darum heute im Zusammenbau liegt (siehe Schulden). |
| Lebenszyklus der App | `src/main/app/lifecycle.ts` | Die eine Liste der Ressourcen; `quitSteps()` leitet die Schritte beim Beenden ab. |
| Beenden | `src/main/app/quit-flow.ts`, `quit-drain.ts` | Ablauf mit Phasen `idle`, `asking`, `allowed`, `running`, `done`; Terminals trennen und höchstens `waitMs` warten. |
| Fenster-Regeln | `src/main/app/window-lifecycle.ts` | Rein: Schließen verbirgt oder schließt, letztes Fenster beendet oder nicht, `activate` zeigt was. |
| Startfehler | `src/main/app/start-failure.ts` | Protokollieren, melden, abbauen, mit 1 enden. |
| Besitz | `src/main/lifecycle/index.ts` | `Scope` (own, disown, dispose, Kind mit `parent`) und `disposeAll`. |
| Fenster | `src/main/windows/` | Register, Öffnen und Schließen (`windows.ts`), Zustand und Layout je Umgebung, Verlassen mit Rückfrage (`leave.ts`), Aufmerksamkeit, Titel, Grenzen für Links. |
| Beenden-Fragen | `src/main/quit/` | Rückfrage beim Beenden der App und beim Stoppen einer Session (`quit-question.ts`, `stop-question.ts`, `stop.ts`). |
| Seite | `src/main/page/` | Was der Hauptprozess von einer Verbindung weiß: `publish`, `ConnectionScope`, Ereignis-Sink (`event-sink.ts`), Hinweise, Rückfragen, Schutz, Gesundheit, Bilder-Schema, `checkOutgoing`. |
| Menü | `src/main/menu/` | Das App-Menü, seine Befehle, „Über Minimap“, das Rechtsklick-Menü einer Kachel. |
| Diagnose | `src/main/diagnostics/` | Das eine Protokoll (JSON-Zeilen auf stdout und in `main.log`), Kennung je Anfrage, Startbericht, Drossel. |
| Preload | `src/preload/` | Legt `window.minimap` aus `createApi(transport)` an, mehr nicht. |
| Build | `electron.vite.config.ts`, `electron-builder.yml`, `scripts/package/` | Drei Bündel, Paket je System mit Fuses, Prüf- und Rauchskripte je Paket. |

```mermaid
flowchart TD
  idx[src/main/index.ts] --> hp[app/host-parts.ts]
  idx --> cmp[app/compose.ts]
  hp -->|wählt| ad[adapters/*]
  cmp --> lc[app/lifecycle.ts<br/>own]
  lc --> scope[lifecycle/Scope]
  cmp --> parts[app/*-parts.ts]
  parts --> fn[Funktionen<br/>sessions, terminal, workflow …]
  cmp --> win[windows/]
  cmp --> qf[app/quit-flow.ts]
  qf --> qq[quit/]
  qf -->|steps| lc
  cmp --> menu[menu/]
  cmp --> diag[diagnostics/]
  cmp --> router[ipc/router + routes/all]
  win --> page[page/<br/>ConnectionScope, publish]
  page --> scope
  win -->|BrowserWindow| pre[preload/index.ts]
  pre --> ui[Oberfläche je Fenster]
  ad -->|utilityProcess, nur Windows| ptyh[PTY-Helfer]
```

## Schnittstellen

Bietet an:

- `compose(parts, shell): Disposable` (`src/main/app/compose.ts:75`), Aufrufer: `src/main/index.ts`, `tests/e2e/build/main.ts`, `tests/e2e/build/main-real.ts`, `tests/unit/main/app/compose.test.ts`
- `hostParts(platform?)`, `hostShell` (`src/main/app/host-parts.ts:79`, `:223`)
- `AppParts` (`src/main/app/app-parts.ts:40`): die Naht für Tests und den E2E-Einstieg
- `own()` der Liste und `Shutdown` (`src/main/app/lifecycle.ts:22`): jeder Dienst, der beim Beenden etwas abschließen muss
- `Scope`, `ParentScope`, `disposeAll` (`src/main/lifecycle/index.ts`); `ConnectionScope`, `WindowPart`, `ScopeOf` (`src/main/page/connection-scope.ts`)
- `createWindows`, `AppWindows`, `createLeave`, `createLayoutStore` (`src/main/windows/index.ts`); `createQuit`, `stopIfFree` (`src/main/quit/index.ts`); `installMenu`, `showSessionMenu` (`src/main/menu/index.ts`); `processLog`, `outsideRequests`, `rateLimit`, `createStartReport` (`src/main/diagnostics/index.ts`)

Hängt ab von:

- der Hülle `AppShell` (`src/main/ports/app-shell.ts`), umgesetzt in `src/main/adapters/electron/app-shell.ts`
- Ports `AppWindows`/`WindowHost`, `MenuHost`, `Diagnostics`, `PtyPort`, `AppData` (`src/main/ports/`)
- allen Funktionen unter `src/main/` über ihre `index.ts`
- dem Router und `routeAll` (`src/main/ipc/router.ts`, `src/main/ipc/routes/all.ts`)
- dem Katalog der Umgebungsvariablen (`src/shared/env-catalog.ts`)

## Abläufe

**Start** (`src/main/app/compose.ts`)

```
index.ts
└─ compose(hostParts(), hostShell)
   ├─ setAppUserModelId (nur Windows)                         :77
   ├─ requestSingleInstance → sonst exit(0)                    :80
   └─ build()
      ├─ createAppFiles, processLog, createLifecycle          :98-104
      ├─ composeProviders, pty (own), createConnectionScopes  :116-135
      ├─ Ereignis-Journal und Sink (createEvents)             :139-140
      ├─ Studio, Terminals, Beiträge, Board, Settings, Language :142-183
      ├─ parts.windows(...)  ← meldet app:// und minimap-extension: als privilegiert an (Adapter) :189
      ├─ Worktrees, Sessions, Autopilot, native Sessions      :224-297
      ├─ createRouter, extensionHostParts                     :306-311
      ├─ guardEveryPage, guardPreviewFrames, terminalDrain    :400-411
      ├─ quitFlow(...)                                        :413
      └─ whenReady →                                          :441
         ├─ restrictPermissions, Schemata app/Vorschau/Bilder
         ├─ pty.warmUp()
         ├─ handleRequests() → routeAll(router, …), hostProcess.start()
         ├─ followWorkflow, Menü, Tray
         ├─ showStartWindow → startReport.window
         └─ startupStatus.start() (Anbieter im Hintergrund)
```

**Beenden** (`src/main/app/quit-flow.ts`)

```
before-quit
├─ quiet() → allow(), durchlassen                    :215
└─ sonst preventDefault → question()
   └─ ask(): historyGuard.ask(quit.mayQuit(...))     compose.ts:416
      └─ ja → allow(), app.quit()
will-quit
└─ finish(): steps() = lifecycle.quitSteps()
   ├─ je Shutdown: terminals.detach, Aufzeichnung speichern, Warten auf Terminals (≤ waitMs)
   └─ dispose: Liste rückwärts (Fensterbereiche vor PTY-Port)
Windows: query-session-end → Rückfrage; session-end → sofort finish()
```

**Fenster schließen** (`src/main/windows/windows.ts`, `src/main/app/window-lifecycle.ts`)

```
close
├─ hidesOnClose() (Tray da und Einstellung „in den Tray“) → verbergen
└─ askBeforeClosing → leave (ungespeicherte Entwürfe) und mayCloseShells → schließen
window-all-closed (compose.ts:493)
└─ quitsWhenAllClosed(platform, hidesOnClose) und kein Beitrag hält die App (contributions.keepsAlive) → quitting.request
```

## Regeln und Leitplanken

| Regel | Werkzeug |
|---|---|
| `compose` importiert keinen Adapter; nur `host-parts.ts` wählt sie (architecture/92) | kein Lint für `compose.ts` allein (`src/main/app/**` darf Adapter, `eslint.config.js:72`, `:126`); indirekt `tests/unit/main/app/compose.test.ts`, der ohne `vi.mock` läuft und an einem Electron-Import scheitern würde |
| Nur der Einstieg kennt `app`; `app` darf alles (Zone `app`, `.fallowrc.jsonc:171`; Zone `assembly`, `.fallowrc.main.jsonc:84`) | fallow, `tests/lint/richtungen.test.ts` |
| `windows`, `quit`, `menu`, `diagnostics`, `lifecycle` sind Funktionen mit `index.ts` und fester Ordnung (`.fallowrc.main.jsonc:86-128`) | fallow (`.fallowrc.main.jsonc`), `tests/lint/ordner-des-hauptprozesses.test.ts` |
| `page` darf nur `diagnostics` und `lifecycle` (`.fallowrc.main.jsonc:97`) | fallow |
| `electron` nur in `src/main/app/`, `src/main/adapters/electron/`, `src/preload/` | ESLint (`allowedModules.electron`), `tests/lint/grenzen.test.ts` |
| `ipcMain`, `app.getPath` nur im Zusammenbau; `process.platform` nur in der Plattformwahl | ESLint (`allowedCalls`), `tests/lint/grenzen.test.ts` |
| Kein Zustand auf Modulebene im Hauptprozess; zwei Aufrufe von `compose` teilen nichts | ESLint (`allowedCalls.moduleState`), `tests/lint/kein-zustand-auf-modulebene.test.ts`, `tests/unit/main/app/compose.test.ts` |
| Genau ein `app.quit()` (`src/main/app/quit-flow.ts:156`) | `tests/lint/grenzen.test.ts` |
| Reihenfolge des Starts und vollständiger Abbau | `tests/unit/main/app/compose.test.ts` („startet in fester Reihenfolge“, „baut alles wieder ab“) |
| Höchstens 400 Codezeilen je Datei | ESLint `max-lines` |
| Fuses im Paket wie in `electron-builder.yml:35-41` | `tests/unit/scripts/fuses.test.ts`, `scripts/lib/fuses.mjs`, `scripts/package/check-*-package.mjs` |
| Was der Hauptprozess schickt, passt zum Vertrag | `checkOutgoing` (`src/main/page/outgoing.ts`), im E2E-Bau über `MINIMAP_CHECK_OUTGOING` (`tests/e2e/build/electron.vite.config.ts:7`) |
| Budget des Einstiegs der Oberfläche | `npm run budget` (`scripts/quality/entry-budget.mjs`) |
| Jede Seite: Sandbox, Kontextisolation, keine Node-Integration | `src/main/adapters/electron/windows.ts:169-171`, `src/main/page/page-guards.ts`, `tests/unit/main/page/page-guards.test.ts` |

## Erweiterungspunkte

- **Neuer Dienst mit Abbau oder Abschluss beim Beenden:** in einer Funktion `createX` bauen, in `compose` aufrufen und mit `own()` eintragen; braucht er beim Beenden Zeit, liefert er `{ name, shutdown }` (`src/main/app/lifecycle.ts:22`).
- **Neuer Port mit Adapter:** Port unter `src/main/ports/`, Adapter unter `src/main/adapters/<bibliothek>/`, Feld in `AppParts`, Wahl in `host-parts.ts`, Ersatz in `tests/fakes/` ([Rezept](../../../docs/howto/port-mit-adapter.md)).
- **Menübefehl:** [Rezept Menübefehl mit Kürzel](../../../docs/howto/menuebefehl-mit-kuerzel.md).
- **Etwas je Fenster:** an den `ConnectionScope` der Seite hängen (`scopeOf(page).own(...)`), nicht an die App-Liste.
- **Neue Datei im Paket:** in alle drei Listen unter `mac`, `win`, `linux` in `electron-builder.yml` (die allgemeine Liste gilt nicht, siehe Schulden).
- **Neuer Hilfsprozess:** als `utilityProcess` hinter einem Port (Muster `src/main/adapters/node-pty/win32/pty.ts`), Ende über `own()`.

## Kennzahlen

| Ordner | Dateien | Zeilen (`wc -l`) | Unit-Tests (Dateien, Zeilen) |
|---|---|---|---|
| `src/main/index.ts` | 1 | 25 | über `compose.test.ts` und E2E |
| `src/main/app/` | 34 | 3 826 | 42 Dateien, 6 855 Zeilen (davon 12 Dateien für andere Ordner, siehe Schulden) |
| `src/main/lifecycle/` | 1 | 72 | 2, 123 |
| `src/main/windows/` | 13 | 1 267 | 13, 2 081 |
| `src/main/quit/` | 8 | 726 | 6, 1 242 |
| `src/main/page/` | 9 | 873 | 7, 1 094 |
| `src/main/menu/` | 5 | 353 | 4, 441 |
| `src/main/diagnostics/` | 5 | 386 | 5, 470 |
| `src/preload/` | 2 | 72 | 1, 64 |
| Build | `electron.vite.config.ts` 44, `electron-builder.yml` 141 | | `tests/unit/scripts/` |

Größte Dateien: `src/main/app/compose.ts` 498 Zeilen (398 Codezeilen, Grenze 400), `src/main/windows/windows.ts` 366, `src/main/menu/menu.ts` 271, `src/main/app/quit-flow.ts` 250, `src/main/diagnostics/logger.ts` 236, `src/main/app/provider-registry.ts` 230, `src/main/app/native-lifecycle.ts` 215.

Abdeckung grob: Jeder Ordner hat einen Spiegel unter `tests/unit/main/`. Ohne eigene Testdatei, aber über `compose.test.ts` oder Nachbartests erreicht: `app/start-failure.ts`, `app/scheme-parts.ts`, `app/studio-parts.ts`, `app/studio-tool-parts.ts`, `app/worktree-parts.ts`, `app/browser-sources.ts`, `app/workflow-session-consent.ts`, `app/workflow-interactive.ts`, `windows/close-hides.ts`, `windows/workspace-changes.ts`, `quit/create-quit.ts`.

## Schulden und Reibung

1. `src/main/app/compose.ts` hat 398 Codezeilen bei einer Grenze von 400. Folge: Jede neue Funktion braucht vorher einen Umbau; sechs Dateien nennen das schon als Grund ihrer Existenz (`src/main/app/autopilot-parts.ts:5`, `src/main/app/unattended-start-parts.ts:3`, `src/main/app/worktree-parts.ts:5`, dazu aus PR #49 `src/main/app/extension-host-parts.ts:4`, `src/main/app/scheme-parts.ts:3-4`, `src/main/app/event-sources.ts:5`).
2. `handleRequests` baut ein Objekt `RouteDependencies` mit rund 65 Feldern mitten im Zusammenbau (`src/main/app/compose.ts:318-389`). Folge: Fast ein Siebtel der Datei ist Weiterreichen, und jede neue Route verlängert `compose.ts`.
3. Der Zusammenbau greift über Pfeilfunktionen auf Konstanten zu, die erst weiter unten entstehen: `settings`, `claudeStatus` (`:123-124`, entstehen `:182`, `:301`), `later` (`:142`), `worktrees.rootsOf` (`:153`), `windows`, `quitting`, `autopilot`, `hostProcess` (`:162`), `broadcast` (`:163`, entsteht `:210`), `worktrees.viewsOf` (`:172`), `sessions` (`:174`), `registry`, `nativeSessions`, `historyGuard` (`:186-187`, entstehen `:208`, `:271`, `:296`), `quitting` (`:204`, `:310`, entsteht `:413`), dazu `let appMenu` (`:314`). Folge: Ruft ein Teil den Rückruf schon beim Bauen, scheitert der Start mit einem `ReferenceError`; kein Typ und kein Lint zeigt das, nur die Reihenfolge im Text.
4. `src/main/app/` mischt Zusammenbau mit Fachlogik: `aggregate-sessions.ts` (32 Zeilen mit `if`, `for` oder `case`), `workflow-session-delivery.ts`, `workflow-session-consent.ts`, `direct-aliases.ts`, `session-migration.ts` (mit `node:fs` und dem Adapter `../adapters/sqlite/profile`, `src/main/app/session-migration.ts:3-4`). Folge: Die Zone `app` darf alles, auch `node:fs` und Adapter (`eslint.config.js:72`), also schützt keine Grenze diese Logik; [ADR 0015](../../../docs/adr/0015-hauptprozess-als-duenne-schicht.md) und `docs/architecture.md` beschreiben `app/` als reinen Zusammenbau. `inbox-resume.ts` und `inbox-autopilot.ts` hat PR #49 nach `src/main/ipc/plugins/inbox/` (`resume.ts`, `autopilot.ts`) verschoben, also in die Zone `assembly` (`.fallowrc.main.jsonc:84`).
5. `src/main/app/inbox-stdio.ts` ist ein zweiter Zusammenbau für einen eigenen Prozess (`minimap-inbox`) und importiert Adapter direkt (`src/main/app/inbox-stdio.ts:1-18`). Folge: Zwei Wurzeln im selben Ordner, nur eine heißt so. PR #49 hat die Datei behalten; nur die übrigen `inbox-*.ts` des Zusammenbaus sind nach `src/main/ipc/plugins/inbox/` gezogen.
6. Unter `tests/unit/main/app/` liegen 12 Testdateien, die nichts aus `src/main/app/` prüfen: `git-checkout-root`, `git-commit-protection`, `git-discard-protection`, `git-panel-acceptance`, `git-panel-native`, `git-panel-removal`, `git-start-guard`, `git-writer`, `stash-identity` (alle `src/main/git/`), `codex-ownership` (`src/main/sessions`), `page` (`src/main/adapters/electron/window-connection`), `extension-tools-gateway` (`src/main/ipc/plugins/extension-tools`, aus PR #49). Folge: Der Spiegel `tests/unit/` stimmt hier nicht; wer Tests zu `git` sucht, findet sie nicht.
7. Die Schemata `app://` und `minimap-extension:` werden als Nebenwirkung der Fabrik des Fenster-Adapters als privilegiert angemeldet (`src/main/adapters/electron/windows.ts:140-145`), aufgerufen über `parts.windows(...)` (`src/main/app/host-parts.ts:140-144`, `src/main/app/compose.ts:189`). Folge: Wer das Bauen der Fenster hinter „bereit“ verschiebt, bricht das Laden der Oberfläche und der Nutzer-Erweiterungen im Paket, ohne dass ein Test im Zusammenbau es bemerkt.
8. `electron-builder.yml` pflegt dieselbe Dateiliste viermal: allgemein (`:7-18`), `mac` (`:57-67`), `win` (`:78-90`), `linux` (`:126-136`). Die allgemeine gilt laut Kommentar (`:45-47`) für kein System. Folge: Eine neue Datei muss an drei Stellen stehen; PR #49 hat `packages/extension-api/**` deshalb an vier Stellen ergänzt (`:12-13`, `:60-61`, `:81-82`, `:129-130`).
9. `src/main/index.ts:7-25` unterscheidet drei Startarten über `process.argv` direkt im Einstieg: MCP-Prozess (aus PR #49), Paketprobe, App. Der MCP-Prozess (`src/main/app/mcp-server-mode.ts:7-8`) importiert `electron` und den Adapter `../adapters/mcp-server-process` direkt. Folge: Der Einstieg wächst je Startart; jede Art baut ihre Teile selbst und umgeht `hostParts`.
10. Das Beenden ist auf zwei Orte verteilt: Ablauf und Schritte in `src/main/app/quit-flow.ts`, `quit-drain.ts`, die Rückfragen in `src/main/quit/`; dazu stoppt `src/main/quit/stop.ts` Sessions mit `claude stop`. Folge: Der Name `quit` steht für Beenden der App und Stoppen einer Session; wer eines sucht, findet beides.

## Was PR #49 gebracht hat (gemergt in 94b02eb4a)

- `src/main/index.ts`: dritte Startart `--minimap-mcp-server=<art>` (`src/main/app/mcp-server-mode.ts`, `src/shared/mcp/server-switch.ts`); damit laufen die MCP-Prozesse „studio“ und „extensions“ auch im Paket.
- `electron.vite.config.ts`: zweiter Einstieg `out/main/extension-host.js` aus `src/extension-host/`, der Erweiterungs-Host als `utilityProcess` (`src/main/adapters/electron/extension-host-port.ts`).
- `src/main/app/`: neu `extension-host-parts.ts`, `contribution-parts.ts`, `scheme-parts.ts`, `event-sources.ts`; `inbox-parts.ts`, `inbox-lifecycle.ts`, `inbox-resume.ts`, `inbox-autopilot.ts`, `inbox-turn-context.ts` sind nach `src/main/ipc/plugins/inbox/` gezogen; `inbox-stdio.ts` bleibt. `compose.ts` steht bei 398 Codezeilen.
- `src/main/page/`: `connection-scope.ts` ersetzt `window-scope.ts` (Bereich je `ConnectionId`, architecture/112), neu `event-sink.ts` (Sink und Abos des Ereigniskatalogs); `quit/`, `windows/`, `menu/` folgen dem.
- `electron-builder.yml`: `packages/extension-api/**` in allen vier Dateilisten.
- Offene Pläne: [.scratch/architecture/specs/tauri-readiness.md](../../architecture/specs/tauri-readiness.md) (Hülle austauschbar), [twelve-factor.md](../../architecture/specs/twelve-factor.md) (Budget für Start und Beenden, architecture/121).

Die Tickets 02 und 03 dieses Bereichs fassen `compose.ts` an; sie können jetzt beginnen.

## Bestehende Tickets zu diesem Baustein

Stand 18. Dezember 2026, nach der Konsolidierung ins Epic „Software Design“ (Zuordnung in [software-design.tsv](../../../docs/agents/scratch-migration/software-design.tsv)). Offen heißt: Status nicht `resolved`, `archived` oder `wontfix`; die Prüfspalte ist `stage: verify`. Der Status hinter jedem Ticket ist der Stand beim Erfassen der Karte.

### Umgezogen

Offene Tickets, die jetzt in diesem Baustein stehen.

- prozesse-und-zusammenbau/07 — Entscheidung: Funktionen, die es nur in Electron gibt — ready-for-human — passt, weil es die Bindung des Prozessmodells an Electron betrifft. (früher `architecture/50`)
- prozesse-und-zusammenbau/08 — Paket schlanker und vollständig — ready-for-human — passt, weil `electron-builder.yml`. (früher `infrastructure/05`)
- prozesse-und-zusammenbau/09 — macOS: Inhalt des Pakets, Entwicklung neben der installierten App — ready-for-human — passt, weil Paket und Einzelinstanz je Profil. (früher `infrastructure/06`)
- prozesse-und-zusammenbau/10 — Linux-Paket prüfen und in den Desktop einbinden — ready-for-agent — passt, weil Paket unter Linux. (früher `infrastructure/09`)
- prozesse-und-zusammenbau/11 — Hauptprozess robuster — ready-for-human — passt, weil Verhalten des Hauptprozesses über die Zeit und abgestürzte Seiten (`page-health.ts`). (früher `reliability/02`)
- prozesse-und-zusammenbau/12 — Menüs und Fenster nach architecture/93 von Hand prüfen — ready-for-human — passt, weil Menü- und Fenster-Adapter an der echten App. (früher `app-rahmen/47`)

### Bei Nachbarbausteinen

Berühren diesen Baustein, stehen aber in einem Nachbarbaustein.

- testarchitektur/48 — Fenster und App-Rahmen im Hauptprozess mit Vitest prüfen — needs-triage, ein Kriterium offen — passt, weil Tests von `windows/` und `app/`.
- testarchitektur/34 — CRAP: Tests für den übrigen Hauptprozess — ready-for-agent — passt teilweise (`menu`, `windows`); nennt Pfade wie `src/main/menu.ts`, die es nicht mehr gibt, ist also vermutlich überholt.

### In der Prüfspalte (bleibt)

Umgesetzt, warten auf die Abnahme; sie bleiben in ihrem Bereich, bis sie geschlossen sind.

- architecture/120 — Logs als Strom — ready-for-agent, Prüfspalte, ein Kriterium offen (Windows-Paket ohne Konsole) — passt, weil `src/main/diagnostics/logger.ts`.
- architecture/89 — Ein Abbau: Beenden und `dispose` aus einer Liste — ready-for-agent, Prüfspalte — passt, weil `src/main/app/lifecycle.ts`.
- architecture/92 — `compose` importiert keinen Adapter — ready-for-agent, Prüfspalte — passt, weil `compose.ts`/`host-parts.ts`.
- architecture/93 — Electron aus der Hülle in die Adapter; Kontextmenüs über einen Port — ready-for-agent, Prüfspalte — passt, weil Hülle und Menü.
- architecture/99 — Ein Besitz-Primitiv `createScope`; `WindowPart` im Zusammenbau — ready-for-agent, Prüfspalte — passt, weil `src/main/lifecycle/`, `src/main/page/connection-scope.ts` (früher `window-scope.ts`).
- architecture/108 — Die Ordner des Hauptprozesses als Funktionen mit Einstiegsdatei — ready-for-agent, Prüfspalte — passt, weil die Ordnung der Funktionen um den Zusammenbau.
- architecture/38 — Eine Quit-Pipeline — ready-for-agent, Prüfspalte — passt, weil `quit-flow.ts`.
- architecture/41 — Fenster-Register nach `Page`, Routen auf `Page` — ready-for-agent, Prüfspalte — passt, weil `src/main/windows/`, `src/main/page/`.
- architecture/47 — Dialog-, Shell- und Zwischenablage-Host — ready-for-agent, Prüfspalte — passt, weil `SystemHost` im Zusammenbau.
- architecture/31 — Lint-Ratsche: `electron` nur in `app/` und `adapters/electron/` — ready-for-agent, Prüfspalte — passt, weil Leitplanke dieses Bausteins.
- architecture/119 — Katalog der Umgebungsvariablen — ready-for-agent, Prüfspalte — passt, weil `hostParts` und `processLog` ihn lesen.
- architecture/16 — Links über `app.openExternal` statt `window.open` — ready-for-agent, Prüfspalte — passt, weil `src/main/windows/window-guards.ts`.
- architecture/33 — `leave.ts` auf `windowQuestions` — ready-for-agent, Prüfspalte — passt, weil `src/main/windows/leave.ts`.
- architecture/91 — Wächter über den Zusammenbau; ein Helfer fürs Folgen — ready-for-agent, Prüfspalte — passt, weil der eine Wächter in `AppParts`.
- architecture/76 — Entscheidung: Ordnerumzug nach `features/` — ready-for-agent, Prüfspalte (entschieden: kein Umzug) — passt, weil Ordnung von `src/main/`.
- app-rahmen/27 — Rückfrage beim Beenden der App in der Oberfläche — ready-for-agent, Prüfspalte — passt, weil `src/main/quit/quit-question.ts`.
- app-rahmen/32 — Start ohne Warten auf Claude Code — ready-for-agent, Prüfspalte — passt, weil Reihenfolge des Starts in `compose.ts`.
- app-rahmen/53 — Eigenes Menü „Diagnose“ — ready-for-agent, Prüfspalte — passt, weil `src/main/menu/menu.ts`.
- reliability/11 — Absturzberichte, nur lokal — ready-for-agent, Prüfspalte — passt, weil Crashpad im Start.
- reliability/12 — Absturzberichte unter Windows und macOS in der CI prüfen — ready-for-agent, Prüfspalte — passt, weil Crashpad.
- reliability/14 — Abschluss des Diagnoseexports prüfen — ready-for-agent, Prüfspalte — passt, weil `diagnostics.stop` als Schritt beim Beenden.
- security/06 — Die Oberfläche über `app://` statt `file://` — ready-for-agent, Prüfspalte — passt, weil Laden der Fenster.
- security/08 — Regel für Electron-Upgrades; Fuses auch im macOS-Paket prüfen — ready-for-agent, Prüfspalte — passt, weil Fuses und Paket.
- infrastructure/10 — `check:full` prüft das Linux-Paket — ready-for-agent, Prüfspalte — passt, weil Paketprüfung.
- infrastructure/11 — `check:full` prüft das macOS-Paket — ready-for-agent, Prüfspalte — passt, weil Paketprüfung.
- infrastructure/17 — Windows-Pakettest auf seine eigene Instanz begrenzen — ready-for-agent, Prüfspalte — passt, weil Einzelinstanz im Paket.
- release-workflow/02 — Test-Build für drei Plattformen — ready-for-agent, Prüfspalte, zwei Kriterien offen — passt, weil Bau der Pakete.
- compliance/01 — Lizenz von @xyflow/vue fehlt in der Lizenzliste — ready-for-agent, Prüfspalte — passt, weil `scripts/package/licenses.mjs` und `extraResources`.

### Bleibt im Fachbereich

Produktfunktionen bleiben in ihrem Fachbereich. Technische Tickets bleiben, wenn sie zu einem Plan oder PR #49 gehören, gerade gebaut werden oder nicht eindeutig zu einem Baustein gehören; der Grund steht dahinter.

- architecture/121 — Budget für Start und Beenden — ready-for-agent — passt, weil es Start- und Beendenzeit des Zusammenbaus als Vertrag misst. Bleibt: gehört zum Plan „12-Factor“ in `.scratch/architecture/`; PR #49 ist gemergt, das Ticket kann beginnen.
- app-rahmen/37 — Beenden: Weg ohne Rückfrage, Abmelden vom System, keine Fenster während der Schritte — ready-for-agent, zwei Kriterien offen für Windows und macOS — passt, weil `quit-flow.ts`. Bleibt: Verhalten des Produkts beim Beenden.
- app-rahmen/54 — Nativen Session-Menürückruf an seinen Fensterbereich binden — ready-for-agent, Spalte „Bauen“ — passt, weil `src/main/menu/session-menu.ts` und `ConnectionScope`. Bleibt: steht in der Spalte „Bauen“.
- performance/05 — Startzeit seit 74df3844 suchen — ready-for-human, Spalte „Bauen“ — passt, weil Startzeit des Hauptprozesses. Bleibt: steht in der Spalte „Bauen“.
- performance/06 — Start eines Renderer-Prozesses unter Windows untersuchen — ready-for-human, Spalte „Bauen“ — passt, weil Prozessmodell der Fenster. Bleibt: steht in der Spalte „Bauen“.

### Hinweise

Verwandt, aber Produktfunktionen im Bereich `app-rahmen` und nicht Architektur: app-rahmen/78 (Tray), app-rahmen/79 (Schließen verbirgt das Fenster), app-rahmen/81 (Linux ohne Tray).
## Offene Fragen

- Wohin gehört Logik, die mehrere Funktionen verbindet, wenn die Ordnung in `.fallowrc.main.jsonc` sie in keine Funktion lässt? Heute landet sie in `app/` (Ticket 04).
- Soll jede Startart (App, Paketprobe, MCP-Prozess) einen eigenen kleinen Zusammenbau mit `hostParts` bekommen, statt Adapter direkt zu importieren?
- Gehört `src/main/quit/stop.ts` (Session stoppen) zu `quit` oder zu `sessions`?
- `minimap-inbox` bleibt nach PR #49 ein eigener Hilfsprozess (`src/main/app/inbox-stdio.ts`, `scripts/package/inbox-entry.mjs`, `extraResources` in `electron-builder.yml`); offen ist, ob er als dritte Art von `--minimap-mcp-server` im Programm der App aufgehen soll statt als eigenes Node-SEA.
