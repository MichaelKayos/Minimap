# Architektur: Zielbild und Umsetzungsplan

Grundlage ist der [Review](review.md) vom 3. Dezember 2026. Die Kürzel A1 bis F verweisen auf seine Befunde.

## 1. Ziel

Minimap soll auf macOS und Windows dieselbe App sein und sich erweitern lassen, ohne dass man dafür den ganzen Hauptprozess kennen muss. Daran wird der Plan gemessen:

| Wer das tun will … | … fasst danach nur das an |
|---|---|
| einen neuen Aufruf zwischen Oberfläche und Hauptprozess | einen Eintrag im Vertrag und einen Handler |
| eine neue Aktion an einer Session, etwa Archivieren | eine Methode an der Claude-Grenze, einen Übergang in der Session-Steuerung, einen Befehl |
| eine neue `claude`-Version mit anderer Ausgabe | den CLI-Adapter und eine aufgezeichnete Beispielausgabe |
| eine weitere Plattform | eine Plattform-Datei und ein Terminal-Profil |
| eine neue Funktion mit Zustand je Fenster | die Funktion selbst. Aufgeräumt wird über den Fenster-Bereich |
| ein neues Tastenkürzel | einen Eintrag im Befehls-Register |

### Leitlinien für den Umbau

1. **Verhalten bleibt gleich.** Jede Phase ändert die Struktur, nicht was die App tut. Ausnahmen sind ausdrücklich als Entscheidung markiert (Abschnitt 6).
2. **Erst Tests, dann verschieben.** Die Kommentare im Code beschreiben die Fälle, die schon einmal schiefgingen. Aus ihnen werden Tests, bevor der Code umzieht. Kein Kommentar mit einem „warum“ geht verloren.
3. **Nähte nur an echten Grenzen.** Ein Interface gibt es dort, wo etwas Fremdes oder Langsames beginnt: Claude-CLI, Claude-Dateien, PTY, Dateisystem, Electron, Uhr. Innerhalb der Fachlogik bleiben es einfache Funktionen und Klassen.
4. **Kleine Schritte, je einer pro Pull Request.** Jedes Arbeitspaket ist für sich lauffähig und lässt die App benutzbar.
5. **Keine Abstraktion auf Vorrat.** Es gibt genau einen Anbieter von Sessions (lokales Claude Code). Ein allgemeines Anbieter-Modell baut der Plan nicht. Die Grenze `ClaudeCli` ist aber so geschnitten, dass ein zweiter Anbieter später daneben passt.

## 2. Zielarchitektur

### 2.1 Schichten

```mermaid
flowchart TB
  subgraph R["Oberfläche (renderer)"]
    RV["Komponenten"] --> RS["Stores und Zustandsmaschinen"]
    RS --> RA["API-Zugang (einspritzbar)"]
  end
  RA <-->|"Vertrag (shared/contract)"| IPC
  subgraph M["Hauptprozess (main)"]
    IPC["Router + Fenster-Bereich"] --> F["Funktionen (features)"]
    F --> P["Grenzen (ports)"]
    AD["Adapter"] -. erfüllen .-> P
    APP["Zusammenbau (app/compose)"] --> IPC
    APP --> F
    APP --> AD
  end
  AD --> X1["claude (CLI)"]
  AD --> X2["~/.claude, Agent SDK"]
  AD --> X3["node-pty"]
  AD --> X4["Dateisystem"]
  AD --> X5["Electron: Fenster, Dialoge, Menü"]
```

**Regeln, die ein Werkzeug prüft (Arbeitspaket 0.3):**

- `shared` importiert nichts aus `main`, `preload` oder `renderer`.
- `features` importieren `ports` und `shared`, nie `adapters`, nie `electron`, nie `node-pty`.
- `adapters` importieren `ports` und `shared`, nie `features`.
- Nur `app/` kennt alles und setzt es zusammen. Nur dort steht `process.platform`.
- In der Oberfläche greift nur der API-Zugang auf `window.minimap` zu.
- Eine Funktion importiert von einer anderen nur deren `index.ts`.

### 2.2 Ordner

> **Überholt (9. Dezember 2026).** Diese Ordner gibt es so nicht, und es wird nicht nach `features/` umgezogen: entschieden in `.scratch/architecture/issues/76-entscheidung-ordnerumzug-features.md`. Den heutigen Aufbau beschreibt [docs/architecture.md](../architecture.md). Der Abschnitt bleibt als Teil des damaligen Plans stehen.

```
src/
  shared/
    contract/        Vertrag je Bereich: Anfragen, Meldungen, Ereignisse, Prüfung
    domain/          Session, Status, Ort, Umgebung … (Typen und reine Funktionen)
  main/
    app/             Einstieg, Zusammenbau, Lebenszyklus, Fenster, Menü
    ipc/             Router, Fenster-Bereich (WindowScope), Disposable
    ports/           ClaudeCli, ClaudeData, PtyFactory, FileJail, UserPrompts,
                     SettingsStore, Clock, Logger, HostPlatform
    adapters/
      claude-cli/    einzige Stelle mit CLI-Argumenten und Ausgabe-Parsern
      claude-data/   Agent SDK, Transkripte, Desktop-Archiv, sessions/<PID>.json
      pty/           node-pty
      platform/      darwin.ts, win32.ts, index.ts (Auswahl)
      electron/      Dialoge, Menüs, shell
      storage/       JSON-Dateien mit Version
    features/
      sessions/          Lesemodell: Inventar + Aktivität + Transkripte → Session[]
      session-control/   starten, fortsetzen, anhängen, trennen, beenden, umbenennen
      terminals/
      explorer/  preview/  search/
      environments/
      settings/
  preload/           aus dem Vertrag abgeleitet
  renderer/src/
    app/             Einstieg, API-Zugang, Befehls-Register
    features/        sessions, workbench, terminal, explorer, preview, search, new-session
    ui/              AppIcon, MarkdownView, Dialog-Bausteine
tests/
  fakes/             FakeClaudeCli, FakePty, FakeClock, FakeApi (für Unit- und E2E-Tests)
  e2e/               je Ablauf eine Datei
```

Die heutigen Dateien ziehen dorthin um, die meisten unverändert. `transcript/`, `explorer/` und `rename/prompt-screen.ts` sind schon passend geschnitten.

### 2.3 Die Nähte

| Naht | Was dahinter liegt | Heute | Ersatz im Test |
|---|---|---|---|
| `ClaudeCli` | alle Aufrufe von `claude` und das Lesen ihrer Ausgabe | verteilt auf sechs Dateien (A2) | `FakeClaudeCli` mit einer Liste von Sessions im Speicher |
| `ClaudeData` | Agent SDK, Transkripte, Archiv, Prozess-Dateien | `sessions/`, `transcript/`, SDK-Importe an drei Stellen | Ordner mit Beispieldateien |
| `PtyFactory` | node-pty | Import in `terminals.ts` | `FakePty`, das Eingaben mitschreibt |
| `HostPlatform` | Umgebung auflösen, Pfade, Fähigkeiten | `Platform` mit 14 Mitgliedern (A3) | einfaches Objekt |
| `FileJail` | Lesen und später Schreiben nur innerhalb der Umgebung | `resolveEntry`, `resolveFolder`, `isInside` | temporärer Ordner |
| `UserPrompts` | Rückfragen und Meldungen des Systems | `showMessage` direkt aus `stop-from-window`, `quit` | vorgegebene Antworten |
| `SettingsStore` | eigene Daten der App | zwei lose JSON-Dateien (A10) | Speicher |
| `Clock` | Zeit und Timer | `Date.now`, `setTimeout` direkt | steuerbare Uhr |
| Vertrag | alles zwischen Oberfläche und Hauptprozess | vier Stellen je Kanal (B1) | `FakeApi` für Stores und Komponenten |
| `WindowScope` | „wer fragt“ und was mit dem Fenster endet | `WebContents`, Liste in `index.ts` (A5, A6) | einfache Kennung |

### 2.4 Skizzen der wichtigsten Interfaces

Die Namen sind Vorschläge. Sie zeigen den Schnitt, nicht die endgültige Signatur.

**Vertrag.** Ein Eintrag beschreibt Kanal, Eingabe, Ergebnis und die Prüfung der Eingabe. `MinimapApi`, Preload-Skript und die Typen der Handler entstehen daraus.

```ts
// shared/contract/sessions.ts
export const sessions = {
  list:    request('sessions.list',   { in: none,            out: type<Session[]>() }),
  start:   request('sessions.start',  { in: optional(newSessionRequest), out: type<StartSessionResult>() }),
  resume:  request('sessions.resume', { in: sessionId,       out: type<ResumeSessionResult>() }),
  stop:    request('sessions.stop',   { in: object({ sessionId, title: text }), out: type<boolean>() }),
  changed: event('sessions.changed',  type<Session[]>())
}

// main/features/sessions/register.ts
export function register(router: Router, directory: SessionDirectory): Disposable {
  return router.handle(contract.sessions.list, (scope) =>
    scope.environment ? directory.sessionsOf(scope.environment.path) : []
  )
}
```

Der Router prüft bei jeder Anfrage: Kommt sie aus dem Hauptrahmen eines Fensters der App? Passt die Eingabe zur Prüfung? Dann löst er den Fenster-Bereich auf und ruft den Handler. Fehler werden zu einem Ergebnis mit Art (siehe 1.5).

**Fenster-Bereich.** Ersetzt `WebContents` in der Fachlogik und die Aufräum-Liste.

```ts
export interface Disposable { dispose(): void }

export interface WindowScope extends Disposable {
  readonly id: OwnerId                       // einfache Kennung, vergleichbar
  readonly environment: Environment | null   // null: Startseite
  readonly alive: boolean
  publish<T>(event: EventOf<T>, value: T): void
  own<D extends Disposable>(resource: D): D  // endet mit dem Fenster
}
```

**Claude-CLI.** Kurze und volle ID sind eigene Typen. Wer eine `AttachId` hat, hat sie geprüft.

```ts
export type SessionId = string & { readonly __brand: 'SessionId' }
export type AttachId  = string & { readonly __brand: 'AttachId' }

export interface ClaudeCli {
  /** Prüfung beim Start: Was kann das installierte claude? */
  probe(): Promise<ClaudeProbe>
  listAgents(options?: { includeStopped?: boolean }): Promise<ListedAgent[]>
  startInBackground(input: StartInput, cwd: string): Promise<{ attachId: AttachId }>
  /** `copy`: claude hat statt der Session eine Kopie gestartet. */
  resumeInBackground(id: SessionId, cwd: string): Promise<{ attachId: AttachId; copy: boolean }>
  stop(id: AttachId): Promise<void>
  remove(id: AttachId): Promise<void>
  /** Was eine PTY starten muss, um die Session zu zeigen. */
  attachCommand(id: AttachId): SpawnCommand
}

export type CliFailure =
  | { kind: 'workspace-trust'; directory: string }
  | { kind: 'exit'; command: string; exitCode: number; output: string }
  | { kind: 'unreadable-output'; command: string; output: string }
```

**PTY.**

```ts
export interface PtyFactory {
  spawn(command: SpawnCommand, options: { cwd: string; size: TerminalSize }): Pty
}
export interface Pty {
  write(data: string): void
  resize(size: TerminalSize): void
  pause(): void
  resume(): void
  kill(signal?: 'SIGHUP' | 'SIGKILL'): void
  onData(listener: (data: string) => void): Disposable
  onExit(listener: (exit: { exitCode: number }) => void): Disposable
}
```

**Session-Steuerung.** Die eine Stelle, die den Schutz vor zwei Schreibern durchsetzt (A1). Alle Befehle an eine Session laufen nacheinander.

```ts
export type ControlState =
  | { kind: 'idle' }
  | { kind: 'starting';  owner: OwnerId }
  | { kind: 'resuming';  owner: OwnerId }
  | { kind: 'reserved';  owner: OwnerId; wakeWith?: AttachId }  // gestartet, noch nicht angehängt
  | { kind: 'attached';  owner: OwnerId }
  | { kind: 'detaching' }
  | { kind: 'stopping' }

export interface SessionControl {
  start(owner: WindowScope, input: StartInput): Promise<StartSessionResult>
  resume(owner: WindowScope, id: SessionId): Promise<ResumeSessionResult>
  attach(owner: WindowScope, id: SessionId, size: TerminalSize): Promise<AttachResult>
  detach(owner: WindowScope, id: SessionId): void
  stop(id: SessionId): Promise<void>
  rename(environmentPath: string, id: SessionId, name: string): Promise<RenameSessionResult>
  /** Für das Lesemodell: Ort *App*, oder Ort unbekannt während des Beendens. */
  stateOf(id: SessionId): ControlState
  onChanged(listener: (id: SessionId) => void): Disposable
}
```

**Lesemodell.**

```ts
export interface SessionDirectory {
  sessionsOf(environmentPath: string, options?: { fresh?: boolean }): Promise<Session[]>
  overviews(paths: string[]): Promise<SessionOverviews>
  historyOf(id: SessionId): Promise<HistoryEntry[]>
  /** Etwas Sichtbares hat sich geändert. */
  onChanged(listener: () => void): Disposable
}
```

**Plattform**, nur noch das, was sich wirklich unterscheidet:

```ts
export interface HostPlatform {
  readonly id: 'darwin' | 'win32'
  /** Programm und Umgebung, mit denen claude so läuft wie im Terminal des Nutzers. */
  resolveClaudeRuntime(): Promise<ClaudeRuntime>
  readonly paths: { claudeDir(): string; managedSettingsDir(): string; desktopSessionsDirs(): string[] }
  readonly canSignalProcesses: boolean
  readonly readsLocalSettingsAtRepositoryRoot: boolean
  /** Befehle, die der Nutzer selbst in sein Terminal tippt. */
  readonly userCommands: { installClaude: string; claudeInFolder(folder: string): string }
}
```

Texte wie „Im Finder zeigen“ und die Schreibweise von Kürzeln wandern in die Oberfläche und ins Menü. Beide bekommen dafür nur `platform.id`. Das Menü nutzt `CommandOrControl` von Electron.

**Oberfläche: Hauptbereich als eine Zustandsmaschine**, nach dem Vorbild von `split-view.ts`:

```ts
export type Content =
  | { kind: 'terminal'; sessionId: string }
  | { kind: 'reading';  sessionId: string }
  | { kind: 'file';     path: string }
  | { kind: 'new-session' }

export interface Workbench {
  /** Ohne Inhalt: Raster oder eine der Listen. */
  primary?: Content
  secondary?: { content: Content; side: Side; share: number; pending?: boolean }
  active: Half
  overlay?: 'new-session-dialog' | 'rename' | 'file-search' | 'session-picker'
}

export function reduce(state: Workbench, action: WorkbenchAction): Workbench
```

**Befehls-Register.** Ein Eintrag je Aktion. Menü, Rechtsklick-Menüs und Tastatur lesen daraus.

```ts
export interface Command {
  id: string                                  // 'session.new', 'file.save', 'search.files'
  title: string
  keys?: { darwin: string; win32: string }
  /** Gilt der Befehl gerade? Etwa: nur wenn die aktive Hälfte eine Datei zeigt. */
  when?(context: CommandContext): boolean
  run(context: CommandContext): void | Promise<void>
}
```

## 3. Umsetzungsplan

Größen sind grobe Einordnungen, keine Zusagen: **S** = ein kleiner Pull Request, **M** = einige Tage, **L** = eine Woche und mehr.

### Phase 0: Sicherheitsnetz und Leitplanken

Ziel: Jeder weitere Schritt wird automatisch auf beiden Systemen geprüft.

**Arbeitspaket 0.0: Farben und Aussehen der Terminals unter Windows (D0).** Vor allem anderen, weil es die App unter Windows unbrauchbar aussehen lässt. Größe S bis M.

Erst eingrenzen, auf einem Windows-Rechner mit echtem `claude`:

1. Eine Session in Minimap öffnen und die rohe Ausgabe der PTY mitschreiben (eine Zeile in `terminals.ts` bei `pty.onData`, nur für den Versuch). Enthält sie Farbfolgen wie `ESC[38;…m` oder `ESC[3…m`?
2. Dieselbe Session in Windows Terminal mit `claude attach <kurze ID>` öffnen. Hat sie dort Farben?

| Ergebnis | Ursache | Abhilfe |
|---|---|---|
| Farbfolgen kommen an, xterm.js zeigt sie nicht | Darstellung in der Oberfläche | Farben und Zeichner von xterm.js prüfen (WebGL an oder aus), Schritt 3 und 4 unten |
| Keine Farbfolgen in Minimap, aber Farben in Windows Terminal | Umgebung von `claude attach` | `TERM=xterm-256color` unter Windows selbst in die Umgebung der PTY schreiben, node-pty tut es dort nicht |
| Keine Farben in beiden | Die Session hat beim Start ohne Terminal entschieden | `TERM` und `COLORTERM` auch beim Aufruf von `claude --bg` mitgeben. Reicht das nicht, die Session über eine PTY starten statt über Pipes |

Danach, unabhängig vom Ergebnis:

3. **xterm.js auf ConPTY einstellen:** `windowsPty: { backend: 'conpty', buildNumber }`. Die Build-Nummer kennt der Hauptprozess (`os.release()`), sie kommt mit der Plattform-Kennung zur Oberfläche.
4. **Das Aussehen ganz festlegen:** Vordergrund, Schreibmarke, Auswahl und die 16 Grundfarben in `terminal-look.ts`, passend zu den Farben der App. Schrift je Plattform, unter Windows etwa `Cascadia Mono, Consolas`.
5. **Die Umgebung für `claude` an einer Stelle bauen.** Heute tun das `claudeTerminal` und `run` getrennt und verschieden. Das ist ein Vorgriff auf 2.2.
6. **Im Test absichern:** Das nachgebaute `attach` gibt eine farbige Zeile aus. Ein E2E-Fall prüft auf macOS und Windows, dass die Zelle in xterm.js die Farbe trägt. Ein Unit-Test prüft, dass die Umgebung unter Windows `TERM` enthält.

Abnahme: Eine Session sieht in Minimap unter Windows so aus wie in Windows Terminal, und der E2E-Fall aus Schritt 6 ist grün. Die Schritte 3 bis 5 fließen später in 2.2, 2.3 und 6.2 ein und werden dort nicht noch einmal gebaut.

| # | Arbeitspaket | Größe | Abnahme |
|---|---|---|---|
| 0.1 | **CI bei Push und Pull Request.** Typprüfung und Unit-Tests auf `macos-15` und `windows-2025` bei jedem Push. E2E bei Pull Requests gegen `main` und weiter von Hand. (E1) | S | Ein Pull Request mit einem Typfehler wird rot. |
| 0.2 | **Node-Version festlegen.** `engines` in `package.json`, `.nvmrc`. | S | `npm ci` mit falscher Version bricht mit klarer Meldung ab. |
| 0.3 | **ESLint und geprüfte Grenzen.** typescript-eslint, eslint-plugin-vue und ein Werkzeug für Importregeln (dependency-cruiser oder eslint-plugin-boundaries). Die Regeln aus 2.1 gelten sofort. Heutige Verstöße stehen in einer Ausnahmeliste, die nur kürzer werden darf. (E2, A4) | M | `npm run lint` läuft in CI. Ein neuer Import von `electron` in einer Funktion schlägt fehl. |
| 0.4 | **Tests für reine Logik ohne Test.** `continuations.ts`, `claude-settings.ts`, `recent-environments.ts`, `new-session-choices.ts`, `track` und die Fehlerzählung in `activity.ts`. (E3) | M | Jede dieser Dateien hat Tests für die Fälle, die ihre Kommentare nennen. |
| 0.5 | **Protokoll in eine Datei.** Interface `Logger`, Ausgabe nach `app.getPath('logs')`, Handler für `unhandledRejection` und `uncaughtException`. Keine Inhalte aus Transkripten oder Prozess-Dateien im Protokoll, wie bisher. (A10) | S | Eine gepackte App unter Windows hinterlässt nach einem Fehler eine lesbare Protokolldatei. |
| 0.6 | **Kleine Korrekturen, unabhängig vom Rest.** Menü ohne `appMenu` unter Windows und einheitlich deutsch (D3). Unbekannte Plattform endet mit klarer Meldung (D7). `webPreferences` ausdrücklich, alle Rechte-Anfragen ablehnen (F). Kopf des Glossars (D8). | S | Je Punkt ein Test oder eine Zeile in der Windows-Checkliste (6.1). |
| 0.7 | **Strengere Compiler-Schalter.** `noUncheckedIndexedAccess`, danach `exactOptionalPropertyTypes`. (E6) | S–M | Typprüfung läuft mit beiden Schaltern. |

### Phase 1: Ein Vertrag zwischen Oberfläche und Hauptprozess

Ziel: Ein neuer Aufruf braucht einen Eintrag und einen Handler. Eingaben sind geprüft. Was mit einem Fenster endet, endet von selbst.

| # | Arbeitspaket | Größe | Abnahme |
|---|---|---|---|
| 1.1 | **Vertrag und Router.** `shared/contract/` mit `request`, `message`, `event`. `ipc/router.ts` mit Prüfung des Absenders und der Eingabe. Preload-Skript leitet `window.minimap` aus dem Vertrag ab. Für die Prüfung der Eingaben eine kleine Schema-Bibliothek oder eigene Prüf-Funktionen (Entscheidung E-1). (B1) | M | Ein Bereich (Vorschlag: Umgebungen) läuft über den Vertrag. Ein Test schickt eine falsch geformte Eingabe und bekommt einen Fehler, ohne dass der Handler läuft. |
| 1.2 | **Fenster-Bereich und `Disposable`.** `WindowScope` je Seite, entsteht in `web-contents-created`, endet bei `destroyed`, `render-process-gone` und `did-navigate`. Terminals, Explorer-Wächter, Vorschau und Suche hängen ihre Ressourcen daran. Die Liste in `index.ts:311-325` entfällt. (A6) | M | Der bestehende E2E-Lauf besteht. Ein Unit-Test zeigt: Nach `dispose()` läuft kein Wächter und kein Timer mehr. |
| 1.3 | **Bereiche umziehen**, je einer pro Pull Request: Sessions, Terminal, Explorer, Vorschau, Suche, Neue Session. Dabei bekommt die API Namensräume (`window.minimap.sessions.list()`). Beide Seiten ändern sich im selben Commit, eine Übergangsschicht braucht es nicht. (B2) | M | `shared/channels.ts` und `shared/api.ts` sind leer und entfallen. `main/index.ts` registriert keinen Handler mehr selbst. |
| 1.4 | **Ereignisse je Terminal im Preload-Skript zuordnen**, wie heute schon die Ausgabe. `setMaxListeners(0)` entfällt. (B3) | S | 30 offene Terminals erzeugen je Ereignis einen Aufruf, nicht 30. |
| 1.5 | **Fehler mit Art.** Ergebnisse tragen neben der Meldung ein `kind` (`workspace-trust`, `elsewhere`, `not-running`, `cli-failed`, `invalid-input` …). Die Texte bleiben vorerst, wo sie sind. `workspaceTrustCommand` wird ein Fall davon. (B2) | S | Die Oberfläche entscheidet nirgends mehr anhand eines Meldungstexts. |

### Phase 2: Die Grenze zu Claude Code und die Plattform

Ziel: Alles Wissen über `claude` steht an einer Stelle. macOS und Windows gehen denselben Weg. Tests und E2E tauschen die Grenze zur Laufzeit aus, nicht beim Bauen.

| # | Arbeitspaket | Größe | Abnahme |
|---|---|---|---|
| 2.1 | **`ClaudeCli` als Interface mit Adapter.** Alle Argumentlisten, regulären Ausdrücke und ID-Prüfungen ziehen nach `adapters/claude-cli/`. Aufgezeichnete Ausgaben der heutigen CLI liegen als Beispieldateien daneben. `SessionId` und `AttachId` werden eigene Typen. (A2) | M | Außerhalb des Adapters kommt kein Literal `'agents'`, `'--bg'`, `'attach'`, `'stop'` oder `'rm'` mehr vor. Die Parser haben Tests gegen die Beispieldateien. |
| 2.2 | **Umgebung einmal auflösen, dann direkt starten.** Zuerst messen: Dauer von `zsh -l -i -c true` und Last der Abfrage alle 2 Sekunden. Dann: macOS liest einmal über die Login-Shell, wo `claude` liegt und welche Variablen gelten. Windows sucht wie heute im `PATH`, zusätzlich nach `claude.cmd` (D5). Danach starten beide Systeme das Programm direkt, auch in der PTY. Ist `claude` kein Programm, sondern ein Alias oder eine Funktion, bleibt der heutige Weg über die Shell als Rückfall hinter demselben Interface. „Erneut prüfen“ und jeder App-Start lesen neu. Braucht Entscheidung E-2 und ein ADR. (A7) | M–L | Die Statusabfrage startet auf macOS keinen Shell-Prozess mehr. `afterMarker` und `SHOW_ALL_AFTER_MS` werden nur noch im Rückfall gebraucht. Ein Test deckt den Alias-Fall ab. |
| 2.3 | **`Platform` aufteilen.** `HostPlatform` wie in 2.4 skizziert, Dateien `darwin.ts` und `win32.ts`. Texte und Kürzel wandern in Oberfläche und Menü, die Oberfläche bekommt `platform.id` einmal beim Start. `navigator.userAgent` und die losen `process.platform`-Abfragen entfallen. (A3) | M | `process.platform` steht nur noch in `adapters/platform/index.ts`. |
| 2.4 | **Zusammenbau an einer Stelle.** `app/compose.ts` baut aus `HostPlatform`, `ClaudeCli`, `PtyFactory`, `Clock`, `Logger` und Pfaden die App. `main/index.ts` ruft nur noch das auf. Der E2E-Einstieg ruft dasselbe mit Ersatzteilen aus `tests/fakes/`. Der Vite-Alias entfällt. (A3, A4) | M | `tests/e2e/electron.vite.config.ts` enthält keinen `alias` mehr. Kein Modul außer `app/` importiert ein fertiges Plattform-Objekt. |
| 2.5 | **Zweite E2E-Stufe: echte Plattform, nachgebautes `claude`.** Ein kleines Programm namens `claude` (unter Windows `claude.exe`) liegt im `PATH` des Testlaufs und antwortet wie die CLI. So laufen Auflösen, Starten und PTY durch den echten Code. (E4) | M | Ein E2E-Fall je System startet eine Session und hängt sich an, ohne dass ein Port ersetzt ist. |
| 2.6 | **`ClaudeData` bündeln.** Agent SDK (`listSessions`, `renameSession`), Transkript-Index, Desktop-Archiv und Prozess-Dateien hinter einem Interface. Die Module gibt es schon, es geht nur um den gemeinsamen Zugang. | S | Unit-Tests des Lesemodells laufen ohne das SDK. |

### Phase 3: Session-Steuerung

Ziel: Der Schutz vor zwei Schreibern steht an einer Stelle und ist getestet. Das ist der wertvollste und heikelste Teil des Plans. Darum in vier Schritten, die je für sich ausgeliefert werden.

| # | Arbeitspaket | Größe | Abnahme |
|---|---|---|---|
| 3.1 | **Terminals ohne Electron und ohne node-pty.** `TerminalService` nutzt `PtyFactory` und `WindowScope`. `new-session.ts`, `resume.ts` und `stop.ts` importieren nichts mehr aus `terminals.ts`. (A4, A5) | M | `new-session.test.ts` läuft ohne node-pty, also auch unter Linux. |
| 3.2 | **Fassade `SessionControl` über dem heutigen Code.** Eine Klasse nimmt die Zustände aus `new-session.ts`, `resume.ts`, `stop.ts`, `stop-from-window.ts`, `rename.ts` und die Abfolge aus `index.ts:168-244` auf. Die Logik bleibt Zeile für Zeile gleich, sie zieht nur um. Rückfragen laufen über `UserPrompts`. | M | E2E besteht unverändert. Die Handler rufen nur noch `SessionControl`. |
| 3.3 | **Tests für die bekannten Abläufe**, mit `FakeClaudeCli`, `FakePty` und steuerbarer Uhr. Die Liste kommt aus den Kommentaren: Doppelklick auf „Fortsetzen“. Fenster schließt während des Fortsetzens. Zwei Fenster wollen dieselbe Session. Anhängen während des Beendens (würde sie wieder wecken). `/bg` gibt während der Rückfrage eine neue ID. `claude` startet beim Fortsetzen eine Kopie. `attach` endet von selbst und die Liste ist noch alt. Neue Session ist reserviert, ihr Fenster verschwindet. Umbenennen während Fortsetzen oder Beenden. (E3) | L | Jeder dieser Fälle ist ein Test, der ohne Electron in Millisekunden läuft. |
| 3.4 | **Ein Zustand je Session.** Die einzelnen Maps werden zu `ControlState` je Session mit einer Warteschlange je Session. `undisturbedByStop`, `mayAttach`, `resumeClaimFor` und `rounds` gehen darin auf. Das Lesemodell fragt `stateOf(id)` statt `isAttached` und `isStopping`. (A1) | L | Die Tests aus 3.3 bestehen unverändert. Es gibt keinen Zustand auf Modulebene mehr in `session-control/`. |

### Phase 4: Lesemodell

| # | Arbeitspaket | Größe | Abnahme |
|---|---|---|---|
| 4.1 | **`SessionDirectory` als Objekt.** Der Zustand aus `sessions/index.ts` (Cache, Wächter, Timer) zieht in eine Klasse. Sie meldet nur „geändert“. Wer an welches Fenster schickt, entscheidet eine eigene kleine Stelle in `ipc/`. | M | `sessions/` importiert weder `windows` noch `open-environment` noch `electron`. |
| 4.2 | **Nur schicken, was sich geändert hat.** Je Fenster die zuletzt geschickte Liste merken und vergleichen. (A9) | S | Eine Session, die ununterbrochen schreibt, löst nur dann eine Meldung aus, wenn sich an einer Kachel etwas ändert. |
| 4.3 | **Tests mit steuerbarer Uhr** für *frei* nach 5 Sekunden, fünf Fehler in Folge, den vergessenen Ort und den Vorrang beim Zusammenführen. | M | Die Regeln aus Abschnitt 3.2 der Spezifikation stehen als Tests da. |
| 4.4 | **Seltener abfragen, wenn niemand hinsieht** (Entscheidung E-3): etwa alle 2 Sekunden bei sichtbarem Fenster, seltener bei verdeckten oder minimierten, sofort beim Zurückkommen. | S | Mit minimierten Fenstern sinkt die Zahl der `claude`-Starts messbar. |

### Phase 5: Oberfläche

| # | Arbeitspaket | Größe | Abnahme |
|---|---|---|---|
| 5.1 | **API-Zugang einspritzen.** Ein Modul `app/api.ts` mit `provide`/`inject`. Vitest mit `@vue/test-utils` für Stores und Komponenten, `FakeApi` aus `tests/fakes/`. (C2) | M | `window.minimap` kommt nur noch in `app/api.ts` vor. Es gibt den ersten Store-Test. |
| 5.2 | **Hauptbereich als Zustandsmaschine.** `workbench.ts` mit `Content` für beide Hälften und einem Feld für das, was darüber liegt. Die vier Felder `activeId`, `readingId`, `previewPath`, `newSessionShown` gehen darin auf. Die Tests von `split-view.test.ts` bleiben und wachsen. (C1) | L | Kein Zustand lässt sich mehr darstellen, in dem zwei Inhalte zugleich die erste Hälfte füllen. Alle Übergänge haben Tests ohne DOM. |
| 5.3 | **Store aufteilen:** `workbench` (was ist zu sehen), `terminalRegistry` (welche Terminals gibt es, wo stehen sie), `sessionCommands` (starten, fortsetzen, beenden, umbenennen), `drag`. | M | Keine Store-Datei über 250 Zeilen. |
| 5.4 | **Befehls-Register.** Ein Eintrag je Aktion mit Titel, Kürzel je Plattform und Bedingung. Der Hauptprozess baut das Menü aus derselben Liste und meldet über einen einzigen Kanal `commands.invoke`. Die Kanäle `newSessionRequested`, `newSessionDialogRequested` und `fileSearchRequested` entfallen. (C4) | M | Ein neues Kürzel ist ein Eintrag. Ein Test prüft: `file.save` gilt nur, wenn die aktive Hälfte eine Datei zeigt. |
| 5.5 | **`EnvironmentView.vue` zerlegen** in Kopfzeile, Seitenleiste, Raster und Hauptbereich. Ordner nach Funktionen wie in 2.2. (C3) | M | Keine Komponente über 400 Zeilen. E2E besteht. |

### Phase 6: Windows-Parität und Auslieferung

| # | Arbeitspaket | Größe | Abnahme |
|---|---|---|---|
| 6.1 | **Windows-Checkliste abarbeiten**, je Punkt mit Entscheidung und Test: Kopieren, Einfügen und Markieren im Terminal (D2). App beenden beim Schließen des letzten Fensters (D4, Entscheidung E-4). Pfade als Schlüssel (D6). Pfade mit Leerzeichen und Umlauten, lange Pfade, Netzlaufwerke. Skalierung auf 125 % und 150 %. | M | Die Liste liegt als Datei im Repo und ist abgehakt. |
| 6.2 | **Terminal-Profil je Plattform als Daten:** Schrift, Tastenregeln, Auswahl. `TerminalPane.vue` liest es, statt selbst zu unterscheiden. | S | Ein Test je Plattform-Profil. |
| 6.3 | **E2E in Dateien je Ablauf teilen**, jede mit eigenem frischem Testordner. (E4) | M | Ein fehlschlagender Ablauf lässt die anderen laufen. |
| 6.4 | **Pakete bauen** (Entscheidung E-5): macOS `zip` oder `dmg` für arm64, Windows ein Installationspaket (NSIS) für x64. CI baut beide bei einem Tag und hängt sie als Artefakt an. Electron-Fuses für diesen Bau. Ohne Signatur warnen Gatekeeper und SmartScreen. Das bleibt so, solange die App privat ist. (E5, F) | M | Ein Tag erzeugt zwei herunterladbare Pakete. |
| 6.5 | **Gepackte App prüfen.** Ein kurzer Lauf startet das Paket und prüft, dass Oberfläche, Preload-Skript und node-pty laden. | S | Der Lauf ist Teil von 6.4. |

### Phase 7: Terminal-Schicht (erst messen, dann entscheiden)

Diese Schritte lohnen sich nur, wenn die Messung es zeigt. Jeder braucht ein ADR.

| # | Arbeitspaket | Größe | Wann |
|---|---|---|---|
| 7.1 | **Bündeln und bremsen.** Ausgabe je Terminal für wenige Millisekunden sammeln. Die Oberfläche bestätigt, was xterm.js gezeichnet hat. Über einem Wasserstand hält der Hauptprozess die PTY mit `pause()` an, darunter läuft sie mit `resume()` weiter (node-pty 1.1 hat beides). (A8) | M | Wenn zehn Sessions mit viel Ausgabe die Oberfläche spürbar bremsen. Billig genug, um es früh zu tun. |
| 7.2 | **Der Bildschirm lebt im Hauptprozess.** Mit `@xterm/headless` kennt der Hauptprozess, was ein Terminal zeigt. Umbenennen braucht keine Rückfrage an die Oberfläche mehr, ein neu geladenes Fenster bekommt den Bildschirm zurück, eine Session kann das Fenster wechseln, ohne neu angehängt zu werden. Kostet Speicher und Rechenzeit je Terminal. (A8) | L | Wenn Umbenennen weiter unzuverlässig ist oder Sessions zwischen Fenstern wandern sollen. |
| 7.3 | **PTYs in einem eigenen Prozess** (`utilityProcess`). Ein Absturz des nativen Moduls reißt die App nicht mit, der Hauptprozess bleibt frei. | L | Nur wenn Messungen Hänger des Hauptprozesses durch node-pty zeigen, vor allem unter Windows. |

## 4. Reihenfolge

```mermaid
flowchart LR
  P0["0 Sicherheitsnetz"] --> P1["1 Vertrag"]
  P1 --> P2["2 Claude-Grenze, Plattform"]
  P2 --> P3["3 Session-Steuerung"]
  P3 --> P4["4 Lesemodell"]
  P1 --> P5["5 Oberfläche"]
  P1 --> T["Tickets 52–55"]
  P2 --> P6["6 Windows, Auslieferung"]
  P3 --> P7["7 Terminal-Schicht"]
```

- **0.0 als Allererstes.** Die Farben unter Windows sind ein sichtbarer Fehler und hängen an keinem Umbau.
- **Phase 0 zuerst und ganz.** Ohne CI auf beiden Systemen ist jeder Umbau ein Blindflug.
- **Phase 5 kann nach Phase 1 neben den Phasen 2 bis 4 laufen.** Sie berührt nur die Oberfläche.
- **0.6 und 6.1 dürfen vorgezogen werden**, wenn Windows früh benutzbar sein soll. Sie hängen an nichts.
- **Die offenen Tickets 52 bis 55 (Dateien bearbeiten)** sollten nach Phase 1 kommen und drei Dinge gleich richtig anlegen, statt sie später umzubauen:
  - Schreiben über `FileJail` mit denselben Prüfungen wie beim Lesen (Ticket 52 verlangt genau das).
  - Die Einstellung „automatisch speichern“ (Ticket 55) als erster Nutzer von `SettingsStore` mit Versionsfeld.
  - Cmd+S und Strg+S als erster Eintrag im Befehls-Register (5.4 dafür vorziehen). Die Regel „nur die aktive Hälfte, nie eine Session“ ist genau eine `when`-Bedingung.

## 5. Regeln für den Umbau

- **Ein Pull Request verschiebt oder ändert, nie beides.** Erst umziehen ohne Änderung, dann im nächsten Schritt umbauen. So bleibt der Diff lesbar.
- **Kommentare ziehen mit.** Steht an einer Zeile ein „warum“, steht es danach an der neuen Stelle oder als Name eines Tests.
- **Die Ausnahmeliste der Importregeln wird nur kürzer.** Jeder Pull Request, der eine Datei anfasst, die dort steht, nimmt sie nach Möglichkeit heraus. Die Liste (`eslint-suppressions.json`, heute die Dateien, die `electron` außerhalb von `src/main/app` und `src/main/adapters/electron` importieren, architecture/31) wird erzeugt, nicht von Hand geschrieben: `npx eslint . --suppress-rule no-restricted-imports --pass-on-unpruned-suppressions`, danach `npx eslint . --prune-suppressions`. Nur, wenn ESLint sonst nichts unter `no-restricted-imports` meldet; Näheres im Kopf von `eslint.config.js`.
- **Jede Phase endet mit grünem E2E auf macOS und Windows** und einem Blick von Hand auf die Abläufe, die E2E nicht abdeckt (echtes `claude`, echte Fremde Session, Übernehmen nach `/bg`).
- **Spezifikation, Glossar und `docs/user-flows.md` bleiben aktuell.** Ändert eine Entscheidung aus Abschnitt 6 das Verhalten, steht das im selben Pull Request dort.
- **Die Leitregel steht im ADR.** Entscheidungen liegen in `src/shared`, der Hauptprozess liest, schreibt und startet hinter Ports, und die Nähte liegen nur an echten Grenzen. Das regelt [ADR 0015](../adr/0015-hauptprozess-als-duenne-schicht.md).
- **Neue Begriffe kommen ins Glossar.** Der Plan führt für den Code „Fenster-Bereich“, „Session-Steuerung“ und „Lesemodell“ ein. Das sind Begriffe für Entwickler, keine für die Oberfläche.

## 6. Offene Entscheidungen

Jede sollte als ADR unter `docs/adr/` festgehalten werden, sobald sie fällt.

| # | Frage | Empfehlung |
|---|---|---|
| E-1 | Prüfung der Eingaben im Vertrag: kleine Schema-Bibliothek oder eigene Prüf-Funktionen? | Schema-Bibliothek, nur für die Richtung Oberfläche → Hauptprozess. Weniger Code, Typ und Prüfung aus einer Quelle. |
| E-2 | `claude` einmal über die Login-Shell auflösen statt bei jedem Aufruf? _Widerspricht Abschnitt 3 der Spezifikation._ | Ja, nach der Messung aus 2.2, mit Rückfall auf die Shell. Preis: Änderungen an den Startdateien wirken erst nach „Erneut prüfen“ oder einem Neustart. |
| E-3 | Statusabfrage seltener, wenn kein Fenster sichtbar ist? Die Spezifikation sagt „alle 2 Sekunden“. | Ja. Der Stand ist beim Zurückkommen nach einer Abfrage wieder aktuell. |
| E-4 | Was passiert unter Windows beim Schließen des letzten Fensters? | Die App endet wie heute, fragt aber vorher wie bei Cmd+Q, wenn in diesem Fenster Sessions mit Status *läuft* stehen. |
| E-5 | Installationspaket für Windows und Bau bei einem Tag? Berührt den Grundsatz „kein Produkt zum Verteilen“. | Ja, ohne Signatur und ohne automatische Updates. Es ersetzt nur das Kopieren eines Ordners. |
| E-6 | Bildschirm der Terminals im Hauptprozess (7.2)? | Offen lassen, bis 7.1 gemessen ist. |
| E-7 | Texte der Oberfläche: bleiben sie deutsch im Code? | Ja. Mit 1.5 (Fehler mit Art) ist eine spätere Übersetzung möglich, ohne dass sie jetzt etwas kostet. |

## 7. Bewusst nicht Teil des Plans

- Ein allgemeines Modell für mehrere Anbieter von Sessions (Cloud, andere Programme). Die Naht `ClaudeCli` lässt es später zu.
- Ein Plugin-System.
- Ein Wechsel von Vue, Pinia, xterm.js oder node-pty. ADR 0001 gilt.
- Hooks in Claude Code oder Schreiben in dessen Konfiguration. Der Grundsatz der README gilt.
- Linux. Unit-Tests der reinen Logik sollen dort laufen (3.1), die App selbst nicht.
- Signierung, Notarisierung und automatische Updates.

## 8. Nächster Schritt

Die Arbeitspakete sind so geschnitten, dass aus jedem ein Ticket unter `.scratch/technik/issues/` werden kann, mit der Spalte „Abnahme“ als Kriterien. Sinnvoll ist, zuerst die Entscheidungen E-1, E-2 und E-4 zu treffen und dann Phase 0 und 1 als Tickets anzulegen.
