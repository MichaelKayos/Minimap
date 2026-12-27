# Karte: Kern, Ports und Adapter

Stand: `main` auf `6b987b634`, erfasst am 18. Dezember 2026. Beschreibt den Ist-Zustand. Für die Teile aus PR #49, die Ports im Aufbau, „Schulden und Reibung“ und die Stellen im Text nachgeführt auf den gemergten Stand `94b02eb4a`; Kennzahlen und Größte Dateien bleiben auf `6b987b634`. Spec: [../spec.md](../spec.md).

## Verantwortung

**Tut:**

- Die Fachlogik des Hauptprozesses je Funktion: Umgebung öffnen und merken (`environment`), Dateien zeigen, suchen, speichern, Vorschau (`explorer`), Worktrees, Git-Leiste und Prüf-Diffs (`git`), Workflow-Board lesen und schreiben, Prüfen und Abnehmen (`workflow`), BPMN-Abläufe ausführen (`workflows`), Einstellungen (`settings`), Projekt einrichten (`setup`), Sessions umbenennen (`rename`), Browser-Tabs des Studios und Vorschau im Chat (`browser`), Systemmonitor (`system-monitor`), Sprache des Hauptprozesses (`i18n`).
- Die Nähte zur Außenwelt: jeder Zugang zu Dateisystem, Git, Electron, Wächter, Textsuche, Netz und Prozessen als Port unter `src/main/ports/`, umgesetzt von einem Adapter unter `src/main/adapters/`.
- Das Ergebnismuster: Ports liefern `Refused<R>` mit einem Grund aus geschlossener Menge, Aktionen `{ ok, failure }`; eine Ausnahme nur für das, was nicht vorkommen darf.

**Tut nicht:**

- Zusammenbau und Wahl der echten Teile (`src/main/app/`, Nachbar „Prozesse und Zusammenbau“).
- Prüfen von Absender und Eingabe (`src/main/ipc/router.ts`, Nachbar „Vertrag und IPC“).
- Entscheidungen als reine Funktionen (`src/shared/…`, Nachbar „Geteilte Domänenlogik“); die Funktionen hier rufen sie nur auf.
- Sessions, Terminals, Anbieter, Autopilot, Inbox (Nachbar „Agenten-Anbindung“), auch wenn deren Ports und Adapter physisch hier liegen.

## Aufbau

### Ports (`src/main/ports/`, 49 Dateien)

Nur Typen, importieren nur `src/shared`. Gruppen:

| Gruppe | Ports | Ein Satz |
|---|---|---|
| Dateien | `environment-files.ts`, `file-watcher.ts`, `text-search.ts`, `app-data.ts`, `capture-store.ts`, `session-storage.ts` | Lesen und Schreiben in der Umgebung mit `EntryPath`/`AbsolutePath` und `FileReason`; Wächter, ripgrep, App-Daten. |
| Git | `git-cli.ts`, `git-files.ts`, `git-write.ts`, `checkout-owners.ts`, `setup-shell.ts` | Benannte Git-Befehle statt freiem Aufruf (ADR 0016, 0022), Fakten über Dateien außerhalb der App, wer eine Arbeitskopie hält, Befehle der Worktree-Vorbereitung. |
| Electron und Host | `app-shell.ts`, `app-windows.ts`, `app-tray.ts`, `window-registry.ts`, `menu-host.ts`, `host-dialog.ts`, `host-shell.ts`, `host-clipboard.ts`, `host-platform.ts`, `browser-host.ts`, `image-network.ts`, `connection.ts`, `connection-ipc.ts`, `diagnostics.ts`, `logger.ts`, `disposable.ts` | Fenster, Menüs, Dialoge, Zwischenablage, Plattform, Studio-Browser, Protokoll; die Verbindung als Absender jeder Route (ADR 0024); `Disposable` einmal definiert. |
| Ereignisse | `event-sink.ts`, `event-journal.ts` | Sink der Ereignisse und sein Journal unter `userData/events/` (ADR 0027). |
| Prozesse | `process-metrics.ts`, `system-processes.ts` | Messwerte für den Systemmonitor. |
| Agenten (fachlich Nachbar) | `pty.ts`, `claude-cli.ts`, `claude-data.ts`, `agent-provider.ts`, `provider-instance.ts`, `native-*.ts` (5), `agent-session-data.ts`, `account-quota.ts`, `inbox-host.ts`, `inbox-journal.ts`, `autopilot-questions.ts`, `studio-tool.ts`, `workflow-http.ts`, `workflow-cipher.ts` | PTY, Claude CLI und Transkripte, Anbieter, Inbox, Studio-MCP, Workflow-Dienste. |

### Adapter (`src/main/adapters/`, 199 Dateien)

| Ordner | Zeilen | Setzt um |
|---|---|---|
| `node-files/` | 1844 | `EnvironmentFiles` (lesen, `update` mit Sperre je Datei und Temp + Umbenennen, `write.ts`, `update.ts`), `GitFiles`/`WorktreeFiles`/`PreparationFiles` (`git-files.ts`) |
| `git-cli/` | 1282 | `GitCli`, `GitWrite`, Veröffentlichen nach GitHub (`publish-github.ts`) |
| `electron/` | 3681 | Fenster, Menüs, Tray, Dialog, Zwischenablage, `app://`-Protokoll und CSP, Studio-Gäste mit CDP (`browser-guest.ts`, `guest-*.ts`), Verbindung des Fensters (`window-connection.ts`), Erweiterungs-Host (`extension-host-port.ts`), Neustart und Systemhinweise (`relaunch.ts`, `system-notice.ts`) |
| `platform/` | 2026 | `HostPlatform` je System (`unix.ts`, `win32.ts`), Git-Start, Prozessbaum |
| `app-data/` | 1201 | `AppData` (JSON-Dateien der App, Sicherung kaputter Dateien), Inbox-Host und Journal |
| `chokidar/`, `ripgrep/`, `node-https/`, `node-hash/`, `setup-shell/` | 176, 274, 157, 17, 124 | Wächter, Textsuche, Netz, Hash, Vorbereitungsbefehle |
| `event-journal/` | 313 | `EventJournal`: JSON-Zeilen je Tag unter `userData/events/` (ADR 0027) |
| Agenten und Erweiterungen (fachlich Nachbar) | rund 12 000 | `claude-cli/`, `claude-data/`, `claude-native/`, `claude-provider/`, `codex/`, `gemini-provider/`, `node-pty/`, `quota/`, `sqlite/`, `inbox-stdio/`, `studio-tool/`, `extensions/`, `extension-tools/` und die losen Dateien `turn-stream.ts`, `provider-quota.ts`, `process-exit.ts`, `process-input.ts`, `checkout-owners.ts`, `mcp-lines.ts`, `mcp-server-process.ts` |

### Funktionen

Jede Funktion hat eine Einstiegsdatei `index.ts`; andere Ordner importieren nur sie (architecture/108).

| Ordner | Dateien / Zeilen | Ein Satz |
|---|---|---|
| `src/main/environment/` | 5 / 454 | Öffnen einer Umgebung (`open-environment.ts`, mit `realpath` als Rand der Marken), zuletzt geöffnete Umgebungen und zuletzt verwendete Elemente der Suche, Ordner auflisten. |
| `src/main/explorer/` | 29 / 2568 | Ordner beobachten (`watch.ts`), Vorschau und Markdown-Index, Speichern, Löschen, Dateisuche und Textsuche, Kontextmenü als Daten, Rahmen der HTML-Vorschau. Canvas-Dateien liegen seit PR #49 in der Kern-Erweiterung `src/main/ipc/plugins/canvas/`. |
| `src/main/git/` | 50 / 6130 | Drei Themen in einem Ordner: Worktrees (`worktree-*.ts`, `new-worktree.ts`, `prepare-worktree.ts`), Git-Leiste und ihre Aktionen (`git-bar.ts`, `git-actions.ts`, `panel-*.ts`, `visible-git.ts`), Prüfen (`review-diff.ts`, `review-head.ts`, `file-review.ts`, `commit-review.ts`). |
| `src/main/workflow/` | 34 / 4486 | Board lesen (`read.ts`, `watch.ts`, `follow.ts`), Tickets, Specs und Features schreiben (`write-*.ts`, `board.ts` mit `BoardWrite`), Vorlagen (`templates.ts`), Prüfen und Abnehmen (`quick-check.ts`, `return-sources.ts`, `review-*.ts`). |
| `src/main/workflows/` | 38 / 3969 | Die BPMN-Abläufe: Bibliothek (`library.ts`, `files.ts`), Läufe (`runs/`), Freigaben (`policy/`), Auslöser (`triggers/`), Überwachung (`monitor/`), Ausführer (`interactive/`, `services/`, `external/`, `git/`), Pakete (`packages/`). |
| `src/main/settings/` | 2 / 96 | Einziger Schreiber von `settings.json` nach der Liste `SETTINGS`. |
| `src/main/setup/` | 3 / 459 | „Projekt einrichten“: planen und ausführen (`setup.ts`), Startvorlagen (`session-templates.ts`). |
| `src/main/rename/` | 1 / 173 | Umbenennen einer Session: `/rename` im Terminal oder Titel über das Agent SDK. |
| `src/main/browser/` | 11 / 1787 | Browser-Tabs des Studios (`studio.ts`), Quellen auflösen, Vorschau im Chat mit Freigabe für den Agenten (`chat-preview.ts`, `preview-agent.ts`, `preview-guests.ts`), Prüfschritte, Dev-Server. |
| `src/main/system-monitor/` | 3 / 242 | Messen je Fenster bei sichtbarer Seite, Zeile „Claude Code (Hintergrunddienst)“. |
| `src/main/i18n/` | 1 / 55 | Sprache des Hauptprozesses aus Einstellung, System oder `MINIMAP_LANGUAGE`. |

### Teile und Abhängigkeiten

Pfeile zwischen Funktionen sind die erlaubten Richtungen aus `.fallowrc.main.jsonc` (Regeln ab Zeile 86), soweit sie diesen Baustein betreffen. Grau: Nachbarn.

```mermaid
flowchart TB
  subgraph Nachbar["Nachbarn"]
    app["app/compose (Zusammenbau)"]
    ipc["ipc/routes"]
    page["page (publish, WindowPart, Verbindung)"]
    terminal["terminal"]
    providers["providers"]
    inbox["agent-inbox"]
  end
  subgraph Funktionen
    environment
    explorer
    git
    workflow
    workflows
    setup
    settings
    i18n
    browser
    sysmon["system-monitor"]
    rename
  end
  subgraph Naehte["Ports (nur Typen)"]
    pfiles["EnvironmentFiles, FileWatcher, TextSearch, AppData"]
    pgit["GitCli, GitFiles, GitWrite"]
    phost["WindowRegistry, MenuHost, HostDialog, BrowserHost"]
  end
  subgraph Adapter
    afiles["node-files, chokidar, ripgrep, app-data"]
    agit["git-cli, platform"]
    aelectron["electron"]
  end
  shared["src/shared (Entscheidungen, Schemas)"]

  app --> Funktionen
  ipc --> Funktionen
  app -. wählt .-> Adapter
  workflow --> git
  workflow --> workflows
  workflow --> inbox
  workflows --> providers
  setup --> workflow
  explorer --> environment
  i18n --> settings
  git --> terminal
  browser --> terminal
  sysmon --> terminal
  Funktionen --> page
  Funktionen --> Naehte
  Funktionen --> shared
  afiles -. setzt um .-> pfiles
  agit -. setzt um .-> pgit
  aelectron -. setzt um .-> phost
  Naehte --> shared
```

## Schnittstellen

**Bietet an** (je Einstiegsdatei):

- `src/main/environment/index.ts`: `createEnvironmentOpener`, `listFolders`, `resolveFolder`, `isFolder`, `listRecentItems`, `rememberRecentItem`.
- `src/main/explorer/index.ts`: `createExplorerWatch`, `createPreviewWatch`, `createFileSearch`, `createTextSearch`, `saveFile`, `deleteEntries`, `showEntryMenu`, Markdown-Verlauf und Entwürfe, Rahmen der HTML-Vorschau.
- `src/main/git/index.ts`: `createWorktrees` (Typ `Worktrees`), `createCheckoutWatch`, `createBranchWatch`, `createWorktreePreparation`, `createGitActions`, `createCommitSuggest`, die Leser der Git-Leiste (`readBranches`, `readHistory` …), `reviewHead`, `fileReviews`.
- `src/main/workflow/index.ts`: `createBoard`/`BoardWrite`, `followWorkflow`, `createTicket`/`updateTicket`/`writeTicket`, `createFeature`, Vorlagen, Prüfen und Abnehmen (`verifiedQuick`, `quickAcceptance`, `returnSources`, `createReviewThreads` …), `readRepoConfig`/`writeRepoConfig`.
- `src/main/workflows/index.ts`: `createWorkflowLibrary`, `createWorkflowRuns`, `createWorkflowPolicy`, `createRunMonitor`, die Ausführer.
- `src/main/settings/index.ts` (`createSettings`), `src/main/setup/index.ts` (`planSetup`, `runSetup`, `setupState`), `src/main/browser/index.ts` (`createBrowserStudio`, `createChatPreview`, `createSourceResolver`, `previewGuests`), `src/main/system-monitor/index.ts` (`createSystemMonitor`), `src/main/rename/index.ts`, `src/main/i18n/index.ts`.
- Die Ports selbst: der Zusammenbau reicht ihre Adapter als Felder von `AppParts` hinein (`src/main/app/compose.ts`, `src/main/app/host-parts.ts`).

**Hängt ab von:**

- `src/shared/` für Entscheidungen, Schemas, Marken (`src/shared/brands.ts`), Gründe (`src/shared/file-problem.ts`, `src/shared/failure.ts`), `follow`/`poll` (`src/shared/util/follow.ts`).
- `src/main/page/` für `publish`, `WindowPart` (Bereich je Verbindung, `connection-scope.ts`) und Hinweise im Fenster; der Port `Connection` (`src/main/ports/connection.ts`) ist der Empfänger.
- Nachbarfunktionen nach `.fallowrc.main.jsonc`: `terminal` (git, browser, system-monitor), `providers` (workflows), `agent-inbox` (workflow), `diagnostics`, `host`, `windows` (explorer).

## Datenfluss und Abläufe

**1. Ein Ticket ändern** (Schreibweg „update“, architecture/90):

```text
ipc/routes/workflow.ts:344  updateTicket(boardWriteOf(…), path, hash, change)
└─ workflow/write-ticket.ts:85  updateTicket
   └─ workflow/write-ticket.ts:110  writeTicket
      ├─ files.update(env, entry, change, { expect })        Port ports/environment-files.ts
      │  └─ adapters/node-files/text-files.ts:41  update → locked(…) → updateText (update.ts:99)
      │     lesen, gegen expect prüfen, rechnen, Temp-Datei, umbenennen (write.ts)
      └─ workflow/entries.ts:31  writeOutcome(result) → changed | exists | refused | failed mit FileProblem
```

**2. Worktrees eines Fensters beobachten** (ADR 0016, 0017):

```text
git/worktree-watch.ts:388  createWorktrees(…).show(env, contents, scopeOf)   contents: Connection
└─ poll (shared/util/follow.ts), alle 5 s, ruhiger ohne Änderung
   └─ readWorktrees
      ├─ files.kind(env)                                  Port WorktreeFiles
      ├─ git/worktree-list.ts:44  cli.listWorktrees(env)  Port GitCli → adapters/git-cli
      │  └─ parseWorktreeList (shared/git/worktree-output.ts)
      ├─ je Worktree: cli.status, cli.countCommits (höchstens 4 zugleich, map-limited.ts)
      └─ publish(contents, git.worktrees, views)          git/worktree-watch.ts:402
```

**3. Einen Ordner im Explorer zeigen** (Rezept „Neues beobachtetes Ding“):

```text
explorer/watch.ts:204  createExplorerWatch
└─ fileWatcher.watch(target, { depth: 0 })               Port FileWatcher → adapters/chokidar
   └─ read() (watch.ts:153)
      ├─ resolveFolder(files, env, folder)                environment/folders.ts:53
      ├─ readEntries → listWithLinks                      explorer/entries.ts:25
      │  wirft bei einem Grund (entries.ts:31), watch.ts:161 fängt und protokolliert
      └─ publish(contents, explorer.listing, { …, revision }) watch.ts:74
```

## Regeln und Leitplanken

| Invariante | Werkzeug | Prüfung |
|---|---|---|
| Ports importieren nur `src/shared`; Adapter nur Ports und `src/shared` | fallow (`.fallowrc.jsonc`) | `tests/lint/richtungen.test.ts` |
| Funktionen nur über `index.ts`; Ordner ohne Kreis in fester Ordnung; ein neuer Ordner braucht eine Zone | fallow (`.fallowrc.main.jsonc`) | `tests/lint/ordner-des-hauptprozesses.test.ts` |
| Funktionen importieren Adapter nur als Typ | ESLint `allowedModules.adapters`, Ratsche `eslint-suppressions.json` | `tests/lint/grenzen.test.ts`, `tests/lint/unterdrueckungen.test.ts` |
| `node:fs`, `node:child_process` nur in Adaptern und `app`; Board und Einrichtung nur über `EnvironmentFiles` | ESLint `allowedModules.fs`, `childProcess` | `tests/lint/grenzen.test.ts`, `tests/lint/luecken-der-regeln.test.ts` |
| `electron`, `node-pty`, `chokidar`, `@vscode/ripgrep`, Agent SDK nur in ihrem Adapter | ESLint `allowedModules` | `tests/lint/grenzen.test.ts` |
| Kein Zustand auf Modulebene in Funktionen (Adapter ausgenommen) | ESLint `allowedCalls.moduleState`, `moduleSetter` | `tests/lint/kein-zustand-auf-modulebene.test.ts`, `tests/unit/main/app/compose.test.ts` |
| `entryPath()`/`absolutePath()` aus Text nur in Adaptern, `open-environment.ts`, `host/app-files.ts` | ESLint `allowedCalls.brandFromString` (`eslint.config.js:455`) | `tests/lint/marken-an-raendern.test.ts` |
| Neue `*Result`-Typen folgen `Refused<…>` oder `{ ok, failure }`; die Liste alter Formen darf nur schrumpfen | Lint-Test | `tests/lint/ergebnisformen.test.ts` (`OLD_FORMS`, Zeilen 11–33) |
| Ein Adapter und sein Ersatzteil verhalten sich gleich | Konformitätssuiten | `tests/files/conformance.ts`, `tests/file-watcher/conformance.ts`, `tests/unit/main/adapters/node-pty/conformance.*.test.ts`, `tests/unit/main/providers/conformance.test.ts` |
| Textdateien der Umgebung nur über `files.update` schreiben (`writeText` ruft nur der Adapter) | Review, `docs/architecture.md` „Was wohin gehört“ | keine eigene Regel |
| Ein neuer Git-Befehl braucht ein ADR | Kommentar am Port `src/main/ports/git-cli.ts:10` | Review |
| Höchstens 400 Codezeilen je Datei; keine Funktion über den Schwellen für Komplexität und CRAP | ESLint `max-lines`, fallow `health` | `npm run quality`, `npm run quality:change` |

## Erweiterungspunkte

- **Neuer Zugang zum System:** Port unter `src/main/ports/`, Adapter unter `src/main/adapters/<bibliothek>/`, Ersatzteil unter `tests/fakes/`, Feld in `AppParts`. Rezept [Port mit Adapter](../../../docs/howto/port-mit-adapter.md).
- **Neues beobachtetes Ding:** `follow` oder `poll` aus `src/shared/util/follow.ts`, `WindowPart` je Fenster. Rezept [Neues beobachtetes Ding](../../../docs/howto/beobachtetes-ding.md).
- **Neue Einstellung:** Eintrag in `SETTINGS` (`src/shared/settings.ts`); `src/main/settings/` bleibt unverändert. Rezept [Gespeicherte Einstellung](../../../docs/howto/gespeicherte-einstellung.md).
- **Neues Feld am Ticket:** Leser und Schreiber in `src/shared/workflow/`, hier nur Datei-Weg. Rezept [Feld am Ticket](../../../docs/howto/feld-am-ticket.md).
- **Neue Funktion (Ordner):** Zone und Richtung in `.fallowrc.main.jsonc`, Einstiegsdatei `index.ts`, Fabrik `create…`, die `compose` einmal aufruft.
- **Neuer Git-Befehl:** benannte Methode an `GitCli`/`GitWrite`, Auswertung in `src/shared/git/`, ADR.

## Kennzahlen

| Teil | Dateien | Zeilen (`wc -l`) | Testdateien unter `tests/unit/main/<teil>/` |
|---|---|---|---|
| `ports` | 46 | 2927 | 2 (Ports sind Typen; geprüft über Adapter und Suiten) |
| `adapters` | 184 | 22452 | 159 (109 der 173 Dateien ohne `index.ts` haben einen gleichnamigen Test) |
| `environment` | 5 | 454 | 4 |
| `explorer` | 31 | 2903 | 29 |
| `git` | 50 | 6130 | 45 |
| `workflow` | 34 | 4486 | 25 (Schreiber und Board über `workflow.test.ts` und Verwandte) |
| `workflows` | 38 | 3969 | 18 (nach Unterordnern, nicht je Datei) |
| `settings`, `setup`, `rename`, `i18n` | 7 | 783 | 4 |
| `browser` | 11 | 1787 | 5 (dazu `tests/unit/main/ipc/routes/browser.test.ts`, `chat-preview.test.ts`) |
| `system-monitor` | 3 | 242 | 3 |
| **Summe** | **409** | **rund 46 100** | |

Größte Dateien (Zeilen gesamt, in Klammern Codezeilen ohne Leer- und Kommentarzeilen):

- `src/main/git/worktree-watch.ts` 546 (392, Grenze 400)
- `src/main/adapters/electron/browser-guest.ts` 431 (365)
- `src/main/browser/studio.ts` 431 (368)
- `src/main/adapters/node-pty/win32/host.ts` 427
- `src/main/setup/setup.ts` 413 (328)
- `src/main/workflow/watch.ts` 404 (328)
- `src/main/adapters/node-files/entries.ts` 366
- `src/main/ports/environment-files.ts` 364 (128)

## Schulden und Reibung

1. **Optionale Methoden am Port `GitFiles`.** `src/main/ports/git-files.ts:10-29` macht zehn Methoden optional (`fileStamp?`, `recoveryFolder?`, `secureFile?`, `bareHead?`, `acquireIndex?`, `realPath?`, `directoryId?`, `mtime?`, `readTextLimited?`, `readTextInside?`), obwohl der einzige Adapter sie alle hat (`src/main/adapters/node-files/git-files.ts:90`). Folge: Jeder Aufrufer verzweigt (`src/main/git/panel-commit.ts:61`, `panel-discard.ts:47`, `:84`, `:92`, `panel-delete.ts:29`, `git-bar.ts:213`, `src/main/ipc/routes/git-bar-routes.ts:27`), und `src/main/git/action-resources.ts:23` wählt ohne `realPath`/`directoryId` still einen anderen Schlüssel für die Sperre; ein Ersatzteil kann so ein anderes Verhalten testen als die App hat. Ticket 02.
2. **Explorer wirft beim Lesen eines Ordners.** `src/main/explorer/entries.ts:31` macht aus einem `Refused` ein `throw new Error(\`${found.reason}: ${folder}\`)`; `src/main/explorer/watch.ts:161-166` fängt und protokolliert nur Text. Folge: Der geschlossene Grund geht verloren, und ein Test hält die Ausnahme als Verhalten fest (`tests/unit/main/explorer/entries.test.ts:96-99`). Ticket 03.
3. **Öffnen der Umgebung mit `node:fs` und Ausnahme.** `src/main/environment/open-environment.ts:5-6` importiert `node:fs`, gezählt in der Ratsche `eslint-suppressions.json:12-16` (zwei Ausnahmen); `:44-50` und `:186-189` prüfen den Ordner direkt, `:187` wirft einen übersetzten Text als `Error`. Folge: Die einzige Funktion mit Dateisystem am Port vorbei; im Unit-Test nur mit echtem Dateisystem prüfbar. Ticket 04.
4. **Einrichtung steuert mit Ausnahmen.** `src/main/setup/setup.ts:77-92` definiert `StepFailure` und `FileFailure`, die Schritte werfen sie (`:272`, `:277`, `:293`, `:294`, `:371`, `:385`, `:402`), `runSetup` fängt sie (`:337-341`) und gibt bei allem anderen einen freien Text als `message` zurück (`:341`). Folge: Der Ablauf ist nur über die `catch`-Zweige lesbar, und `SetupResult` steht weiter in `OLD_FORMS` (`tests/lint/ergebnisformen.test.ts:26`). Ticket 05.
5. **Git-Naht ohne Marken.** Die Ports nehmen Pfade als `string` (`src/main/ports/git-cli.ts:34`, 55 Parameter `repo`/`folder: string`; `src/main/ports/git-files.ts:10-91`); in `src/main/git/` stehen 222 Stellen mit `environmentPath|folder|root|cwd|path: string` gegen 26 mit `AbsolutePath`. Folge: Die Regel „Pfade als Marken“ (architecture/101, 103) endet an der Git-Grenze; ein Eintrag statt eines vollen Pfads fällt dort nicht beim Übersetzen auf. Ticket 06.
6. **`workflows` ist nicht beschrieben.** Die BPMN-Abläufe (`src/main/workflows/`, 38 Dateien, 3969 Zeilen) kommen in `docs/architecture.md` nur als `review-journal.ts` vor (Zeile 109), `GLOSSARY.md` kennt nur das „Workflow-Board“ (Zeile 172), und `src/main/workflows/index.ts:1` hat als einzige Einstiegsdatei des Bausteins keinen Kopfkommentar. Folge: `workflow` (Board) und `workflows` (Abläufe) sind leicht zu verwechseln, zumal `workflow` aus `workflows` importiert (`src/main/workflow/return-sources.ts:14`, `quick-check.ts:19`). Ticket [geteilte-domaene/07](../../geteilte-domaene/issues/07-workflows-beschreiben.md) (das eigene Ticket 07 war doppelt und ist `wontfix`).
7. **`git` ist drei Funktionen in einem Ordner.** 50 Dateien, 6134 Zeilen, eine fallow-Zone (`.fallowrc.main.jsonc:55`); die Einstiegsdatei `src/main/git/index.ts:2-27` bedient Worktrees, Git-Leiste und Prüfen. `createWorktrees` gibt rund 36 Glieder zurück (`src/main/git/worktree-watch.ts:486-543`, dazu die Teile aus `worktree-reads.ts` und `worktree-removal.ts`), und `worktree-watch.ts` steht mit 392 Codezeilen knapp unter der Grenze von 400. Folge: Jede neue Worktree-Funktion wächst in dieselbe Datei; die Richtungen zwischen den drei Themen prüft kein Werkzeug. Ticket 08.
8. **Adapter importieren einander ohne Regel.** Zehn Adapterordner importieren aus anderen Adapterordnern, drei weitere nur aus losen Dateien darüber (etwa `src/main/adapters/electron/codex-provider.ts:3-8` aus `codex/`, `src/main/adapters/inbox-stdio/launch.ts:8` aus `git-cli/`, `src/main/adapters/quota/` aus `claude-native/` und `codex/`; neu mit PR #49 `src/main/adapters/extension-tools/host.ts:10` aus `studio-tool/`), und sieben Dateien liegen lose in `src/main/adapters/` (`turn-stream.ts`, `provider-quota.ts`, `process-exit.ts`, `process-input.ts`, `checkout-owners.ts`, `mcp-lines.ts`, `mcp-server-process.ts`; die letzten drei aus PR #49). Folge: „Ein Ordner je Bibliothek“ gilt nur nach Absicht; `codex-provider.ts` ist Zusammenbau im Adapter. Kein Ticket, siehe Offene Fragen.
9. **Rest des BOM-Fehlers.** `src/main/workflow/runbook.ts:23` ruft `JSON.parse(current.text)` ohne `stripBom`; die übrigen Stellen aus daten-und-persistenz/10 haben es inzwischen (`src/main/setup/setup.ts:103`, `src/shared/canvas/parse.ts:75`). Folge: Ein Runbook mit BOM gilt als ungültig. Gehört zu daten-und-persistenz/10, kein neues Ticket.

## Bestehende Tickets zu diesem Baustein

Stand 18. Dezember 2026, nach der Konsolidierung ins Epic „Software Design“ (Zuordnung in [software-design.tsv](../../../docs/agents/scratch-migration/software-design.tsv)). Offen heißt: Status nicht `resolved`, `archived` oder `wontfix`; die Prüfspalte ist `stage: verify`. Der Status hinter jedem Ticket ist der Stand beim Erfassen der Karte.

### Umgezogen

Offene Tickets, die jetzt in diesem Baustein stehen.

- kern-und-ports/09 — `claimReplace` im Datei-Port schließt das Fenster zwischen Prüfen und Ersetzen — needs-triage — passt, weil es `update` am Port `EnvironmentFiles` und den Adapter `node-files` ändert. (früher `reliability/13`)

### Bei Nachbarbausteinen

Berühren diesen Baustein, stehen aber in einem Nachbarbaustein.

- testarchitektur/27 — CRAP: Tests für das Workflow-Board im Hauptprozess — ready-for-agent — passt, weil es Tests für `src/main/workflow/` sind.

### In der Prüfspalte (bleibt)

Umgesetzt, warten auf die Abnahme; sie bleiben in ihrem Bereich, bis sie geschlossen sind.

- architecture/25 — Ein Textschreiber für Umgebungsdateien — ready-for-agent, Prüfspalte — passt, weil es den Schreibweg des Ports `EnvironmentFiles` festlegt.
- architecture/37 — Auflösen und Lesen über den Datei-Port — ready-for-agent, Prüfspalte — passt, weil es Board und Einrichtung auf den Datei-Port bringt.
- architecture/46 — `FileWatcher`-Port — ready-for-agent, Prüfspalte — passt, weil es Port und Adapter `chokidar` anlegt.
- architecture/47 — Dialog-, Shell- und Zwischenablage-Host — ready-for-agent, Prüfspalte — passt, weil es drei Ports mit Adaptern unter `electron/` einführt.
- architecture/90 — `update` als der eine Schreibweg — ready-for-agent, Prüfspalte — passt, weil es die Schreibregel des Datei-Ports ist.
- architecture/91 — Wächter über den Zusammenbau; ein Helfer fürs Folgen — ready-for-agent, Prüfspalte — passt, weil `follow`/`poll` das Muster aller beobachtenden Funktionen hier ist.
- architecture/93 — Electron aus der Hülle in die Adapter; Kontextmenüs über einen Port — ready-for-agent, Prüfspalte — passt, weil es `MenuHost`, `WindowHost`, `AppShell` als Ports schafft.
- architecture/96 — Gespeicherte Dateien mit Schemas lesen; ein Muster für Ergebnisse — ready-for-agent, Prüfspalte — passt, weil es das Ergebnismuster dieses Bausteins festlegt.
- architecture/98 — `BoardWrite` für alle Schreiber des Boards und die Route — ready-for-agent, Prüfspalte — passt, weil es den Schreibweg in `src/main/workflow/` ist.
- architecture/101 — Marken für IDs und Pfade — ready-for-agent, Prüfspalte — passt, weil der Datei-Port seitdem nur Marken nimmt (Ticket 06 setzt das an der Git-Naht fort).
- architecture/103 — Marken für Pfade nur an den Rändern — ready-for-agent, Prüfspalte — passt, weil die Ränder die Adapter und `open-environment.ts` sind.
- architecture/108 — Die Ordner des Hauptprozesses als Funktionen mit Einstiegsdatei — ready-for-agent, Prüfspalte — passt, weil es die Form jeder Funktion hier ist.
- architecture/110 — Sperrliste für alte Ergebnisformen; `remoteFailure` über Valibot — ready-for-agent, Prüfspalte — passt, weil `OLD_FORMS` die alten Formen dieses Bausteins zählt.
- dateien/32 — Konformitätsfall „schreibgeschützt“ auch unter Windows — ready-for-agent, Prüfspalte — passt, weil es die Konformitätssuite des Datei-Ports ergänzt.
- worktree-management/03 — Zugang zu `git` als Port — ready-for-agent, Prüfspalte — passt, weil es den Port `GitCli` anlegt.
- workflow-board/54 — Das Board liest gezielt; Schreiber bekommen den Stand — ready-for-agent, Prüfspalte — passt, weil es Lesen und Schreiben in `src/main/workflow/` umbaut.
- integrationsreview/22 — Konkurrierende Git-Aktionen je physischer Ressource ausschließen — claimed — passt, weil es `src/main/git/action-resources.ts` betrifft; läuft gerade, nicht verschieben.
- integrationsreview/25 — Komplexität und Duplikat aus der Git-Integration beheben — claimed — passt, weil es Code in `src/main/git/` betrifft; läuft gerade, nicht verschieben.
- testing/89 — Workflow-Board im Hauptprozess mit Vitest prüfen — needs-triage, Prüfspalte — passt, weil es Tests für `src/main/workflow/` sind.
- testing/97 — Projekt einrichten ohne E2E prüfen — needs-triage, Prüfspalte — passt, weil es Tests für `src/main/setup/` sind.

### Bleibt im Fachbereich

Produktfunktionen bleiben in ihrem Fachbereich. Technische Tickets bleiben, wenn sie zu einem Plan oder PR #49 gehören, gerade gebaut werden oder nicht eindeutig zu einem Baustein gehören; der Grund steht dahinter.

- architecture/122 — Ersatzteile bestehen die Suite ihres Adapters — ready-for-agent — passt, weil es die Gleichheit von Adapter und Ersatzteil je Port erzwingt. Bleibt: gehört zum Plan „12-Factor“ in `architecture/` (der Plan „Kern und Client“ wartete auf PR #49, der ist gemergt in `94b02eb4a`).
- integrationsreview/14 — Unvollständige Browserantworten am Adapter abweisen — needs-triage — passt, weil es Fremddaten im Adapter `electron/` (`browser-guest.ts`, `guest-cdp.ts`) mit Valibot prüft. Bleibt: Befund IR-14 im Plan der Integrationsreview.

### Hinweise

Grenzfälle, die eher zu Nachbarn gehören: daten-und-persistenz/09 und daten-und-persistenz/10 (Formate und Lesen gespeicherter Dateien, „Daten und Persistenz“; daten-und-persistenz/09 scheint durch die Sicherung in `src/main/adapters/app-data/index.ts:46-51` erledigt, daten-und-persistenz/10 hat den Rest aus Befund 9), architecture/39 (App-Daten-Speicher), testarchitektur/30 und testarchitektur/41 (Explorer, Hauptprozess und Store gemischt), quality/21 (Komplexität in Explorer und Canvas, überwiegend Oberfläche).

## Was PR #49 gebracht hat (gemergt in `94b02eb4a`)

- Port `src/main/ports/page.ts` ist weg; dafür `connection.ts` und `connection-ipc.ts` (Verbindung statt Seite, ADR 0024, architecture/112), `event-sink.ts` und `event-journal.ts` mit Adapter `src/main/adapters/event-journal/` (ADR 0027). Den Bereich je Verbindung hält `src/main/page/connection-scope.ts` (`WindowPart`).
- Canvas ist aus dem Explorer ausgezogen: `src/main/ipc/plugins/canvas/file.ts` und `watch.ts` statt `src/main/explorer/canvas-file.ts` und `canvas-watch.ts`.
- Adapter für den Erweiterungs-Host: `src/main/adapters/extension-tools/`, `src/main/adapters/electron/extension-host-port.ts`, `window-connection.ts`, `relaunch.ts`, `system-notice.ts`; lose `mcp-lines.ts`, `mcp-server-process.ts`, `process-input.ts` (Befund 8).
- Die Beobachter (`explorer/watch.ts`, `git/*-watch.ts`, `workflow/watch.ts`, `workflows/monitor/`) veröffentlichen an eine `Connection` statt an eine Seite.
- `worktreeDetails` bleibt im Kern `src/main/git/` (`worktree-details.ts`); die Kern-Erweiterung „Worktrees“ (`src/main/ipc/plugins/worktrees/index.ts`) meldet nur die Routen der Verwaltung an, weil Sessions, Autopilot und die Ticket-Prüfung die Worktrees auch ohne sie brauchen.
- architecture/112 bis 115 (Nachbar „Vertrag und IPC“) sind damit gebaut und stehen in der Prüfspalte.

## Laufende Änderungen

- **Lauf `integrationsreview`**: Tickets 19 bis 27 ändern `src/main/git/` (Stashes, Sperren, Commit, Abbruch, Remote-Schutz); 19 bis 25 stehen in der Prüfspalte, 26 und 27 laufen noch. Vor Arbeit in `git` deren Stand prüfen.

## Offene Fragen

- Sollen Adapter einander importieren dürfen, und wenn ja, nach welcher Regel (Befund 8)? Heute prüft das kein Werkzeug; eine fallow-Zone je Adapterordner wäre möglich.
- Gehören die Ports und Adapter der Agenten (`pty`, `claude-*`, `codex`, `gemini-provider`, Inbox) zu diesem Baustein oder zu „Agenten-Anbindung“? Diese Karte beschreibt sie dort fachlich und hier nur als Ort.
- Wie verhält sich der Schnitt von `git` (Ticket 08) zur Kern-Erweiterung „Worktrees“? Seit PR #49 meldet sie nur Routen an (`src/main/ipc/plugins/worktrees/index.ts`), die Worktrees selbst sind ein Dienst des Kerns; das spricht für eine eigene Kernfunktion „Worktrees“.
- `Worktrees` und `ChatPreview` sind als `ReturnType<typeof create…>` typisiert (`src/main/git/worktree-watch.ts:546`, `src/main/browser/chat-preview.ts:231`): Soll eine Funktion ihre Schnittstelle als benannten Typ führen, damit ein Umbau im Innern sie nicht still verändert?
