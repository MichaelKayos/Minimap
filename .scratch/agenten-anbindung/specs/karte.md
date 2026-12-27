# Karte: Agenten-Anbindung

Stand: 2026-12-18, Commit `6b987b634` (main). Beschreibt den Ist-Zustand. Die Teile zu PR #49 und die Verweise unter „Schulden und Reibung“ sind auf den gemergten Stand `94b02eb4a` nachgeführt.

## Verantwortung

**Was der Baustein tut**

- Er startet Sessions bei einem Agentenanbieter: Claude Code im Hintergrund (`claude --bg`, danach `claude attach`), Gemini und Codex über ein direktes Terminal, Chats über native Anbietermodule.
- Er findet und beobachtet Sessions: Status und Ort aus `claude agents --json`, Verlauf aus den Claude-Daten, Zuordnung zu Umgebung und Worktree.
- Er setzt die Regel „nie zwei Prozesse in eine Session“ durch. Die Regel steht rein in `nextAccess` (`src/shared/sessions/session-access.ts`). `createTerminals` (`src/main/terminal/terminals.ts`) führt sie aus.
- Er führt jede PTY durch einen Lebenszyklus (`next` in `src/shared/terminal/terminal-lifecycle.ts`): Besitz je Fenster, Flusskontrolle, Beenden in Stufen, Neuladen.
- Er hält ein Register der Anbieter-Instanzen mit Angeboten, Ordnerregel, Schreibreservierung und Kontingenten (`src/main/providers/`).
- Er prüft beim Start, ob Claude Code und die anderen Anbieter bereit sind (`src/main/claude-check/`).
- Darauf bauen auf: der Autopilot (Start eines Tickets ohne Klick), die Agent Inbox (Zustellung von Nachrichten als Turns, MCP-Server), die unabhängige Review und die Werkzeuge des Studios (`report_result` über `--mcp-config`, Übergaben, Personas, Ideen).

**Was er nicht tut**

- Keine Hooks, keine Änderung an der Konfiguration von Claude Code. Claude-Daten liest er nur (über den Port `claude-data`).
- Keine Anzeige: Kacheln, `TerminalView` und Stores gehören zur Oberfläche.
- Keine Prozesse direkt: PTY, CLI und Dateien nur über Ports. `write`, `resize` und `kill` einer PTY stehen nur in `src/main/terminal/`.
- Keine Verdrahtung: Die Teile entstehen in `src/main/app/`.

## Aufbau

### Hauptprozess

| Modul | Pfad | Aufgabe |
|---|---|---|
| Sessions: Lesemodell | `src/main/sessions/sessions.ts`, `session-list.ts`, `session-inventory.ts`, `session-origins.ts`, `started-from.ts` | Liste der Sessions je Fenster, Zuordnung zu Umgebung und Worktree, „Gestartet aus“. |
| Sessions: Aktivität | `src/main/sessions/activity.ts`, `deviation-log.ts` | Fragt `claude agents --json` ab, erkennt `/clear`, hält startende Sessions (`holdStarting`), protokolliert Abweichungen. |
| Sessions: Start und Fortsetzen | `src/main/sessions/new-session.ts`, `launch-background.ts`, `direct-start.ts`, `resume.ts`, `new-session-choices.ts`, `background-writer.ts` | Neue Session mit optionalem Worktree und Vorbereitung, Hintergrundstart, Direktstart, Fortsetzen, gemerkte Auswahl. |
| Sessions: Aktionen | `src/main/sessions/actions.ts`, `archive.ts`, `session-folder.ts`, `session-history.ts`, `automatic-sessions.ts` | Beenden, Entfernen, Archivieren, Verlauf, Kennzeichnung „automatisch“. |
| Native Chats | `src/main/sessions/native-*.ts` (19 Dateien), `automation-store.ts`, `automation-run.ts`, `change-hunks.ts`, `team-evidence.ts`, `independent-review.ts` | Chats über `NativeAgentProvider`: Speicher, Gespräch, Prüfpunkte, Änderungen, Übergabe, Team, Automationen, Review-Turn. |
| Migration | `src/main/sessions/migration-plan.ts` | Plan für die Übernahme alter Bestände (Session-Migration). |
| Terminals: Ausführer | `src/main/terminal/terminals.ts`, `access-performers.ts`, `terminal-ownership.ts`, `attach-attempt.ts` | Führt die Wirkungen von `nextAccess` aus; Anhängen in Stufen. |
| Terminals: PTY | `src/main/terminal/terminal-runtime.ts`, `terminal-pty.ts`, `terminal-ids.ts`, `terminal-timings.ts`, `terminal-trees.ts` | PTYs je Terminal, Kennung `TerminalId`, Messpunkte, Prozessbaum für den Systemmonitor. |
| Terminals: Weg hinein | `src/main/terminal/terminal-control.ts`, `screen-requests.ts` | Schreiben, Größe, Schließen nur über `terminals` (ADR 0026 Q40). |
| Terminals: Arten | `src/main/terminal/start-terminal.ts`, `shell-access.ts`, `shell-queries.ts`, `terminal-replay.ts`, `escape-sequences.ts`, `direct-commands.ts`, `open-starts.ts`, `background-leases.ts` | Start-Terminal, Shell mit Puffer fürs Neuladen, direkte Befehle, offene Starts. |
| Programm ohne Lebenszyklus | `src/main/terminal/program-run.ts` | `startProgram` für sichtbares `git` und den Dev-Server. |
| Startprüfung | `src/main/claude-check/` | `checkClaude`, `claudeStatusKeeper`, `providerStatusKeeper`, `createClaudeReady` auf `status-keeper.ts`. |
| Anbieterregister | `src/main/providers/index.ts`, `policy.ts`, `preferences.ts`, `ownership.ts`, `quota.ts`, `read-only-reply.ts` | Register (`createProviderRegistry`), Ordnerregel, Einstellungen, Schreibreservierung, Kontingente, lesende Antwort. |
| Autopilot | `src/main/autopilot/watcher.ts`, `start-ticket.ts`, `ticket-turn.ts`, `start-selection.ts`, `start-files.ts`, `link-started.ts`, `autopilot-store.ts`, `runs-store.ts`, `folder-entries.ts`, `unattended-start.ts` | Wächter je Ordner, Start ohne Klick (Session oder Turn), Verlauf der Läufe. |
| Unabhängige Review | `src/main/independent-review/` | Löst die Review beim Wechsel in die Prüfspalte aus, sammelt Material, speichert Berichte. |
| Agent Inbox: Lesen | `src/main/agent-inbox/index.ts` (Lesemodell), `scan.ts`, `markdown.ts`, `migration.ts`, `inbox-root.ts`, `watch-rule.ts`, `inbox-ignore.ts` | Liest Chats, Nachrichten und Profile unter `.minimap/`. |
| Agent Inbox: Koordination | `coordinator.ts`, `claims.ts`, `claim-ledger.ts`, `claim-proof.ts`, `access.ts`, `role-authority.ts`, `dispatch.ts`, `dispatch-plan.ts` | Ein Koordinator je Inbox (ADR 0020), Ansprüche, Rechte, Verteilung. |
| Agent Inbox: Zustellung | `delivery-service.ts`, `delivery-engine.ts`, `delivery-turn.ts`, `delivery-input.ts`, `delivery-policy.ts`, `delivery-journal.ts`, `delivery-controls.ts`, `chain-controls.ts`, `continuation.ts`, `checkpoint.ts`, `wait.ts`, `return-route.ts`, `handoff.ts`, `jobs.ts`, `managed.ts`, `managed-context.ts`, `background.ts` | Stellt Nachrichten als Turns beim Anbieter zu, mit Journal, Ketten und Hintergrundbetrieb. |
| Agent Inbox: Schreiben | `thread-writer.ts`, `write-answer.ts`, `human-post.ts`, `profile-writer.ts`, `publication.ts`, `publication-document.ts`, `artifacts.ts` | Schreibt Antworten, Beiträge, Profile und Artefakte. |
| Agent Inbox: MCP | `mcp.ts`, `mcp-read.ts`, `mcp-write.ts`, `mcp-tools.ts`, `mcp-scope.ts` | Lokaler MCP-Server für Agenten. |
| Agent Inbox: Hilfen | `attention.ts`, `notices.ts`, `deferrals.ts`, `search.ts`, `diagnosis.ts`, `inactive.ts`, `exchange.ts`, `exchange-history.ts`, `question-actions.ts`, `autopilot-questions.ts`, `review-links.ts`, `project-setup.ts`, `setup-content.ts`, `agent-availability.ts` | Hinweise, Suche, Diagnose, Austausch, Fragen des Autopilots, Einrichtung. |
| Studio: Prototypen | `src/main/studio/read.ts`, `write.ts`, `watch.ts`, `sources.ts`, `assignments.ts`, `environment-switch.ts` | Prototypen unter `.minimap/studio/`, Quellen für die Gäste. |
| Studio: Werkzeug | `tool.ts`, `tool-gateway.ts`, `tool-report.ts`, `check-approvals.ts` | `report_result` über `--mcp-config` je Session, Freigaben des Prüftabs. |
| Studio: Notizen und Übergaben | `notes.ts`, `note-file.ts`, `note-write.ts`, `notes-watch.ts`, `handoff-queue.ts`, `handoff-results.ts`, `handoff-read.ts`, `handoff-write.ts`, `handoff-journal.ts`, `handoff-file.ts` | Rückmeldungen am Prototyp und Übergaben an Sessions. |
| Studio: Ideen und Personas | `ideation.ts`, `idea-files.ts`, `adopt.ts`, `personas.ts`, `persona-*.ts`, `research-pool.ts`, `interview-store.ts`, `interview-turn.ts` | Ideen über `readOnlyReply`, Personas, Forschungsnotizen, Interviews. |
| Host | `src/main/host/app-files.ts`, `system-host.ts` | Ordner und Angaben der App; Typ für Dialog, Shell, Zwischenablage. |

### Geteilt

| Modul | Pfad | Aufgabe |
|---|---|---|
| Claude CLI | `src/shared/claude/claude-cli.ts`, `claude-settings.ts`, `deviations.ts` | Argumente für `claude`, Lesen der Ausgabe, Einstellungen von Claude Code, Abweichungen. |
| Claude-Daten | `src/shared/claude-data/transcript-lines.ts` | Was Leser und Verlauf aus einer JSONL-Zeile lesen. |
| Zugang | `src/shared/sessions/session-access.ts`, `session-access-model.ts`, `session-access-queries.ts`, `session-resume-access.ts`, `checkout-occupancy.ts` | `nextAccess`: wer anhängen, fortsetzen, beenden, umbenennen darf. |
| Sessions | `session-list.ts`, `listed-activity.ts`, `continuations.ts`, `started-from.ts`, `automatic.ts`, `poll-interval.ts`, `subagent-status.ts`, `session-typing.ts`, `background-writer.ts` | Reine Regeln für Liste, Status, Fortsetzungen. |
| Anbieter | `provider-offer.ts`, `provider-policy.ts`, `provider-history.ts`, `provider-io.ts` | Ziele, Angebote, Ordnerregel als Daten. |
| Native Chats | `native-*.ts` | Valibot-Schemas und Regeln der nativen Sessions. |
| Terminal | `src/shared/terminal/terminal-lifecycle.ts`, `terminal-lifecycle-state.ts`, `terminal-lifecycle-owned.ts`, `terminal-output.ts`, `output-flow.ts`, `terminal-ending.ts`, `stream-boundary.ts`, `vt-control.ts`, `shell-*.ts`, `file-paths.ts` | `next` als reine Funktion, Ausgabe-Pipeline, Flusskontrolle, Beenden, Shell-Hilfen. |

### Diagramm

```mermaid
flowchart TD
  routes["ipc/routes (Vertrag und IPC)"] --> sessions
  routes --> terminal
  routes --> inbox["agent-inbox"]
  routes --> studio
  app["app/compose (Zusammenbau)"] --> terminal
  app --> sessions
  app --> providers
  app --> autopilot
  app --> inbox
  autopilot --> sessions
  autopilot --> workflow["workflow (Kern)"]
  review["independent-review"] --> sessions
  review --> git["git (Kern)"]
  sessions --> terminal
  sessions --> providers
  terminal --> providers
  studio --> providers
  check["claude-check"] -.-> ports
  terminal --> access["shared/sessions: nextAccess"]
  access --> lifecycle["shared/terminal: next"]
  sessions --> ports["Ports: pty, claude-cli, claude-data, agent-provider, provider-instance, native-agent-provider"]
  terminal --> ports
  inbox --> ports
  providers --> ports
```

Die Pfeile zwischen den Ordnern des Hauptprozesses sind die erlaubten Richtungen aus `.fallowrc.main.jsonc` (Zeilen 82–117). `agent-inbox`, `claude-check`, `providers` und `host` importieren keinen anderen Ordner.

## Schnittstellen

**Bietet an** (Einstiegsdateien, architecture/108)

- `src/main/sessions/index.ts`: `createSessions`, `startNewSession`, `resumeSession`, `sessionActions`, `archiveSession`, `createNativeSessions`, `createNativeAutomations`, `createNativeTeam`, `createHandoffs`, `lendWriter`, `migrationPlan`.
- `src/main/terminal/index.ts`: `createTerminals`, `runInStartTerminal`, `startProgram`.
- `src/main/providers/index.ts`: `createProviderRegistry`, `createProviderPolicy`, `createProviderPreferences`, `createSessionOwnership`, `readOnlyReply`.
- `src/main/claude-check/index.ts`: `checkClaude`, `claudeStatusKeeper`, `providerStatusKeeper`, `createClaudeReady`.
- `src/main/autopilot/index.ts`: `createAutopilot`, `createUnattendedStart`, `createAutopilotStore`, `createRunsStore`.
- `src/main/independent-review/index.ts`: `createAutomaticReview`, `reviewMaterial`.
- `src/main/agent-inbox/index.ts`: `createInboxReadModel`, `createInboxCoordinator`, `createInboxDelivery`, `createInboxMcp`, `createInboxBackground` und rund 25 weitere.
- `src/main/studio/index.ts`: Prototypen, Notizen, Übergaben, `createStudioTool`, Ideen, Personas.
- Rein: `nextAccess` (`src/shared/sessions/session-access.ts`), `next` (`src/shared/terminal/terminal-lifecycle.ts`).

**Hängt ab von**

- Ports: `src/main/ports/pty.ts`, `claude-cli.ts`, `claude-data.ts`, `agent-provider.ts`, `provider-instance.ts`, `native-agent-provider.ts`, `agent-session-data.ts`, `session-storage.ts`, `account-quota.ts`, `inbox-host.ts`, `inbox-journal.ts`, `studio-tool.ts`, `environment-files.ts`, `file-watcher.ts`, `app-data.ts`, `host-platform.ts`, `page.ts`, `logger.ts`.
- Adapter (über den Zusammenbau): `src/main/adapters/node-pty/`, `claude-cli/`, `claude-data/`, `claude-native/`, `claude-provider/`, `codex/`, `gemini-provider/`, `quota/`, `sqlite/`, `inbox-stdio/`, `studio-tool/`.
- Andere Ordner: `page`, `environment`, `rename`, `quit`, `workflow`, `git` (nach `.fallowrc.main.jsonc`).
- Verdrahtung: `src/main/app/compose.ts` (Zeilen 142 `createTerminals`, 223 `createSessions`), `provider-registry.ts`, `session-parts.ts`, `aggregate-sessions.ts`, `direct-aliases.ts`, `native-lifecycle.ts`, `inbox-parts.ts`, `inbox-lifecycle.ts`, `inbox-stdio.ts`, `autopilot-parts.ts`, `unattended-start-parts.ts`, `studio-parts.ts`, `wire-reviews.ts`.

## Datenfluss und Abläufe

**1. Neue Claude-Session aus dem Dialog**

```
ipc/routes/new-session.ts:238
└─ startNewSession (sessions/new-session.ts:432)
   ├─ terminals.beginStart (terminal/terminals.ts:234)   vor dem ersten await: Anhängen wartet
   ├─ placeWithWorktree (new-session.ts:302)
   │  ├─ placeOf → worktrees.create                      neuer Worktree oder vorhandener
   │  └─ prepare → worktrees.prepare                     Befehle der Vorbereitung
   ├─ start (new-session.ts:356) → launchPrepared (332)
   │  └─ launch (sessions/launch-background.ts:88) → cli.startInBackground  oder runInStartTerminal
   └─ done({ id, attachId })                             Start endet in nextAccess
Fenster: terminal.attach
└─ ipc/routes/terminal.ts:31 attach → terminals.attachSession (terminals.ts:167)
   └─ nextAccess (Stufen starts, resumes, ending) → PTY `claude attach`
```

**2. Autopilot startet ein Ticket**

```
createAutopilot (autopilot/watcher.ts:146)    Wächter je Ordner, liest Board, Worktrees, Sessions
└─ autopilotQueue (shared/autopilot)          rein: was abholbar ist
   └─ deps.start (watcher.ts:339) → startTicketUnattended (autopilot/start-ticket.ts:349)
      └─ launchSession (start-ticket.ts:428)
         ├─ ticketTurn (autopilot/ticket-turn.ts:15)    Turn beim Anbieter, keine PTY
         └─ startNewSession (start-ticket.ts:464)       sonst wie Ablauf 1
```

**3. Agent Inbox stellt eine Nachricht zu**

```
createInboxReadModel (agent-inbox/index.ts:286)   folgt den Dateien unter .minimap/
└─ createInboxDelivery (agent-inbox/delivery-service.ts:132)
   └─ DeliveryEngine (delivery-engine.ts:40)
      └─ runInboxTurn (delivery-turn.ts:68) → AgentTurns.startTurn (ports/agent-provider.ts:98)
         └─ Antwort über createInboxThreadWriter (thread-writer.ts:375)
```

## Regeln und Leitplanken

| Invariante | Werkzeug |
|---|---|
| Höchstens ein schreibender Prozess je Session; jede neue schreibende Aktion ist ein Ereignis in `nextAccess` | Fälle `fixtures/session-access/cases.json`, `tests/unit/shared/sessions/session-access.test.ts`; Notiz `src/main/sessions/CLAUDE.md` |
| Lebenszyklus jeder PTY nur in `next`; `createTerminals` ist der einzige Ausführer | Fälle `fixtures/terminal-lifecycle/cases.json`, `tests/unit/shared/terminal/terminal-lifecycle.test.ts` |
| `write`, `resize`, `kill` einer `PtyHandle` nur in `src/main/terminal/` | ESLint `pty-handle-control` (`eslint.config.js:539`), `tests/lint/ein-weg-in-die-terminals.test.ts` |
| PTY-Zusagen (`spawn` wirft nie, `shutdown` mit `host-lost`, Prozessbaum endet) | `tests/pty/conformance.ts`, ADR 0018 |
| Andere Ordner nur über `index.ts`, Richtungen ohne Kreis | fallow `.fallowrc.main.jsonc`, `tests/lint/ordner-des-hauptprozesses.test.ts` |
| Agent SDK nur in `adapters/claude-data/`, TanStack AI nur im Anbieter-Adapter | ESLint `allowedModules.sdk`, `allowedModules.tanstackAi`; `tests/lint/grenzen.test.ts`, `tests/lint/provider-grenzen.test.ts` |
| Adapter nur als Typ importieren | ESLint `allowedModules.adapters`, Ratsche `eslint-suppressions.json` (zwei Einträge hier, siehe Schulden) |
| Kein Zustand auf Modulebene | ESLint `allowedCalls.moduleState`, `tests/lint/kein-zustand-auf-modulebene.test.ts` |
| Aktionen an Sessions liefern `{ ok, failure }` | `tests/lint/ergebnisformen.test.ts` (Liste der alten Formen) |
| Ausgabe der CLI je Version gegen Aufnahmen | `fixtures/claude-cli/<version>/`, `tests/unit/shared/claude/claude-cli.test.ts` |
| Anbieter erfüllen denselben Vertrag | `tests/agent-providers/conformance.ts` |
| Leistungsvertrag für Sendungen | `tests/unit/main/terminal/terminal-output.performance.test.ts`, `tests/unit/main/sessions/sessions.performance.test.ts` |
| Höchstens 400 Codezeilen je Datei | ESLint `max-lines` |

## Erweiterungspunkte

- Neuer Agentenanbieter: `ProviderInstance` umsetzen und im Zusammenbau registrieren. Rezept [agent-provider.md](../../../docs/howto/agent-provider.md).
- Neue Art von Terminal: Art in `next`, Ausführung in `createTerminals`. Rezept [neue-art-von-terminal.md](../../../docs/howto/neue-art-von-terminal.md).
- Neue Aktion an einer Session: Ereignis in `nextAccess` und Fall in `fixtures/session-access/cases.json` (`src/main/sessions/CLAUDE.md`).
- Neue Version von Claude Code: Rezept [fixtures-neue-claude-version.md](../../../docs/howto/fixtures-neue-claude-version.md).
- Neues Kontingent: Port `AccountQuota` (Abschnitt „Kontingente der Anbieter“ in `docs/architecture.md`).
- Neues beobachtetes Ding (Liste, Inbox): `follow`/`poll`, Rezept [beobachtetes-ding.md](../../../docs/howto/beobachtetes-ding.md).

## Kennzahlen

236 TypeScript-Dateien, 30 907 Zeilen (`wc -l`, mit Kommentaren).

| Ordner | Dateien | Zeilen | Testzeilen unter `tests/unit/` | Ohne gespiegelten Test |
|---|---|---|---|---|
| `src/main/agent-inbox` | 58 | 10 128 | 6 713 | 31 (meist über Thementests wie `delivery-*.test.ts` geprüft) |
| `src/main/sessions` | 44 | 6 701 | 6 550 | 19 (native Module über `native-*.test.ts`) |
| `src/main/studio` | 31 | 3 806 | 2 343 | 19 (Personas, Forschung, Interviews über `tests/unit/main/ipc/routes/`) |
| `src/shared/sessions` | 36 | 2 712 | 909 | 27 (meist Schemas) |
| `src/main/terminal` | 21 | 2 301 | 2 959 | 11 (über `terminals.*.test.ts`) |
| `src/shared/terminal` | 12 | 2 002 | 862 | 6 |
| `src/main/autopilot` | 11 | 1 426 | 2 260 | 6 |
| `src/main/providers` | 6 | 578 | 435 | 1 |
| `src/shared/claude` | 3 | 379 | 189 | 0 |
| `src/main/independent-review` | 4 | 374 | 389 | 1 |
| `src/main/claude-check` | 6 | 298 | 242 | 1 |
| `src/shared/claude-data` | 1 | 144 | 0 | 1 (über den Adapter `claude-data`) |
| `src/main/host` | 3 | 58 | 21 | 1 |

Größte Dateien (Codezeilen ohne Leer- und Kommentarzeilen, Grenze 400):

| Datei | Zeilen gesamt | Codezeilen |
|---|---|---|
| `src/main/sessions/new-session.ts` | 541 | 395 |
| `src/main/sessions/native-conversation.ts` | 410 | 395 |
| `src/shared/sessions/session-access.ts` | 501 | 394 |
| `src/main/agent-inbox/delivery-engine.ts` | 427 | 394 |
| `src/main/sessions/sessions.ts` | 538 | 391 |
| `src/main/agent-inbox/thread-writer.ts` | 423 | 390 |
| `src/main/sessions/native-sessions.ts` | 403 | 386 |
| `src/main/terminal/terminals.ts` | 525 | 380 |

Am häufigsten geändert seit 2026-11-01: `terminals.ts` (59 Commits), `sessions/index.ts` (49), `activity.ts` (44), `new-session.ts` (39), `sessions.ts` (34).

## Schulden und Reibung

- `src/main/sessions/sessions.ts:8` und `src/main/sessions/session-list.ts:25` importieren den Wert `pathPlatform` aus `src/main/adapters/platform` (`process.platform`). Folge: Die Zuordnung der Sessions folgt nicht der eingesetzten Plattform (`HostPlatform`), anders als `actions.ts:55` und `new-session.ts:209`; zwei Einträge der Ratsche in `eslint-suppressions.json`. Ticket 03.
- `src/main/ports/agent-provider.ts:105` (`AgentProvider`) und `src/main/ports/provider-instance.ts:31` (`ProviderInstance`) beschreiben denselben Anbieter zweimal; `src/main/app/provider-registry.ts:74` wickelt einen `AgentProvider` in eine Instanz, `provider-registry.ts:59` (`backgroundProvider`) wieder zurück. Folge: zwei Wege für jeden neuen Anbieter, 32 Dateien hängen am alten Port. Ticket 02.
- Bereitschaft dreifach: `claudeStatusKeeper` (`provider-registry.ts:201`), `providerStatusKeeper` mit Sonderfall für Claude (`claude-check/provider-status.ts:62`) und `availability` im Register (`provider-registry.ts:93`). Folge: Wann Claude „bereit“ ist, steht an drei Stellen. Ticket 02.
- `src/main/sessions/` trägt zwei Session-Modelle: Terminal-Sessions von Claude und native Chats (20 Dateien `native-*.ts`, 3 126 Zeilen, dazu seit PR #111 `mail-*.ts` mit 647 Zeilen). Die Nähte sind `migration-plan.ts:9`, `team-evidence.ts:4`, `automation-run.ts:4`, die vier `mail-*.ts` und die Exporte `index.ts:15–20`. Folge: 50 Dateien in einem Ordner, eine fallow-Zone für zwei Themen. Ticket 04.
- `src/main/sessions/new-session.ts` hat 399 von 400 Codezeilen. Ort und Vorbereitung (`placeOf` 198, `prepare` 252, `placeWithWorktree` 309) werfen `Failed` für erwartete Ausgänge (Zeilen 211, 223, 228, 230, 274, 278, 280, 325, 329, 333) und melden Nebenwerte über das veränderliche `StartNotes` (171, 475). Folge: Der nächste Zusatz am Start sprengt die Grenze, und Ergebnisse laufen an zwei Wegen. Ticket 05.
- `startNewSession` (`new-session.ts:442–453`) nimmt zehn Parameter nach Stelle, sieben davon optional; Aufrufer in `ipc/routes/new-session.ts:238`, `ipc/routes/handoff-terminal.ts:52`, `autopilot/start-ticket.ts:464`, `app/workflow-interactive.ts:39`. Folge: Ein neuer Parameter ändert jeden Aufruf, Verwechslungen fallen nur bei Typen auf. Ticket 06.
- `src/main/providers/index.ts:21–118` und `src/main/agent-inbox/index.ts:22–321` enthalten eigene Logik (Register, Lesemodell mit Klasse `Baseline`), obwohl die Einstiegsdatei nur exportieren soll (architecture/108; `sessions/index.ts` wurde dafür schon nach `sessions.ts` verschoben). Folge: Änderungen am Register und am Lesemodell berühren die öffentliche Fläche, die Datei ist zugleich Fassade und Modul. Ticket 07.
- Weitere Dateien nahe der Grenze: `native-conversation.ts` (400), `sessions.ts` (398), `delivery-engine.ts` (395), `session-access.ts` (394), `terminals.ts` (392), `thread-writer.ts` (390). Folge: Jede größere Änderung dort muss erst teilen. Kein eigenes Ticket; Ticket 04 schafft Platz für die nativen Dateien nicht, nur Ordnung.
- `src/main/agent-inbox/index.ts:2` rechnet mit `node:path` (`isAbsolute`, `relative`, `sep`) nach dem System, auf dem die App läuft, ebenso `native-changes.ts`, `native-review.ts`, `inbox-root.ts`, `studio/watch.ts`, `studio/notes-watch.ts`, `studio/handoff-results.ts`. Folge: dieselbe Plattformfrage wie bei `pathPlatform`, nur ohne Ratsche. Offene Frage unten.

## Was PR #49 gebracht hat (gemergt in 94b02eb4a)

- **PR #49** (`feature/erweiterungen`) ist in `main`. In diesem Baustein: `Page` ist `Connection`/`WindowConnection`, Terminals gehören einer `ConnectionId` (`src/shared/brands.ts:63`; `autopilot/watcher.ts`, `sessions/sessions.ts`, `terminal/*`). `knownInboxSessions` heißt `pluginSessions`; die Liste blendet Sessions von Erweiterungen aus (`sessions.ts:72`, verdrahtet in `src/main/app/compose.ts:247`). Status und Ende der Sessions gehen als Ereignisse an einen `EventSink` (`src/shared/sessions/session-changes.ts`, Port `src/main/ports/event-sink.ts`). Der Werkzeugsatz `extensions` kommt über `--mcp-config` (`src/main/sessions/start-tools.ts`). Das Lesen der Agentenprofile liegt in `src/main/agent-profiles/`. Die Inbox ist eine Erweiterung hinter `src/main/ipc/plugins/inbox/`. Tickets 02, 03 und 07 können beginnen und gehen vom gemergten Stand aus.
- **PR #111** (native Sessions: Post, Untersessions, Rat) ist ebenfalls gemergt; er bringt `src/main/sessions/mail-*.ts` und `native-mail.ts` (siehe Befund zu Ticket 04).
- **Anbieter-Plan** (`.scratch/agent-providers/specs/architektur.md:74`, Q102): „Übergangscode entfernen“ ist der letzte Schritt des Umbaus; dafür gibt es noch kein Ticket (jetzt Ticket 02).
- **Native Sessions** (`.scratch/native-agent-sessions/`): M15–M17 offen (Kontext, Pull Requests, Entwicklungsprozesse).

## Offene Fragen

- Gehört `src/main/host/` (Ordner der App, Systemdialoge) zu diesem Baustein? Inhaltlich passt er zu „Prozesse und Zusammenbau“ oder „Kern, Ports und Adapter“.
- Soll `claude-check` nach der Klärung in Ticket 02 `provider-check` heißen oder im Register aufgehen?
- Sollen Pfadfunktionen aus `node:path` in Funktionen des Hauptprozesses denselben Regeln folgen wie `pathPlatform` (eine Ratsche für `node:path` außerhalb der Adapter)?
- Gehört das Studio mit Personas, Interviews und Forschung (`studio/personas.ts`, `research-pool.ts`, `interview-*.ts`) in diesen Baustein, oder ist es ein eigener Baustein „Produktstudio“, der die Anbieter nur nutzt?

## Bestehende Tickets zu diesem Baustein

Stand 18. Dezember 2026, nach der Konsolidierung ins Epic „Software Design“ (Zuordnung in [software-design.tsv](../../../docs/agents/scratch-migration/software-design.tsv)). Offen heißt: Status nicht `resolved`, `archived` oder `wontfix`; die Prüfspalte ist `stage: verify`. Der Status hinter jedem Ticket ist der Stand beim Erfassen der Karte.

### Bei Nachbarbausteinen

Berühren diesen Baustein, stehen aber in einem Nachbarbaustein.

#### Technische Tickets

- testarchitektur/13 — Test „startet im Hintergrund, listet, stoppt und entfernt“ scheitert unter Windows — needs-triage — passt, weil nachgebautes `claude` hinter dem echten Adapter
- testarchitektur/15 — PTY-Konformitätssuite — ready-for-agent — passt, weil PTY-Port; `tests/pty/conformance.ts` gibt es schon, Ticket prüfen
- testarchitektur/16 — PTY-Port unter Windows abnehmen — ready-for-human — passt, weil PTY-Port
- testarchitektur/24 — Journey „Tickets ohne Klick starten“: Fall 11 sieht den Autopilot aus und kein Git — needs-triage (stage backlog) — passt, weil Autopilot
- testarchitektur/45 — Sessions und Raster: Store und Hauptprozess mit Vitest prüfen — needs-triage — passt, weil Sessions im Hauptprozess (Teil Oberfläche bei `oberflaechen-architektur`)

#### sessions

- testarchitektur/60 — E2E „graut die offene Session aus und lässt sie nicht ziehen“ schwankt auf macOS — needs-triage — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- testarchitektur/61 — E2E „teilt Datei + Session …“ schwankt auf macOS — needs-triage — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)

#### terminal

- testarchitektur/62 — E2E „zeigt das Terminal erst, wenn sein Bild steht“ findet die Start-Schritte nicht — needs-triage — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)

### In der Prüfspalte (bleibt)

Umgesetzt, warten auf die Abnahme; sie bleiben in ihrem Bereich, bis sie geschlossen sind.

#### Technische Tickets

- architecture/21 — PTY-Port und Unix-Adapter — ready-for-agent (stage verify) — passt, weil PTY-Port und Lebenszyklus der Terminals
- architecture/24 — Reine CLI-Parser nach `src/shared` — ready-for-agent (stage verify) — passt, weil `src/shared/claude/claude-cli.ts`
- architecture/35 — Windows-PTY-Helfer hinter den Port — ready-for-agent (stage verify) — passt, weil PTY-Helfer der Terminals
- architecture/36 — Gemeinsame Ausgabe-Pipeline: Bündeln und Marker-Filter — ready-for-agent (stage verify) — passt, weil `src/shared/terminal/terminal-output.ts`
- architecture/40 — Besitz von Terminals und Sessions nach `page.id` — ready-for-agent (stage verify) — passt, weil Besitz der Terminals je Fenster
- architecture/44 — `session-list` nach `src/shared` — ready-for-agent (stage verify) — passt, weil `src/shared/sessions/session-list.ts`
- architecture/45 — Einstellungen von Claude: Dateien sammeln und rein auswerten — ready-for-agent (stage verify) — passt, weil `src/shared/claude/claude-settings.ts`
- architecture/88 — Notizen je Teilsystem: Regeln und bekannte Fallen bei Sessions, Terminal, Vertrag — ready-for-agent (stage verify) — passt, weil die beiden `CLAUDE.md` dieses Bausteins
- architecture/97 — `terminals.ts` teilen — ready-for-agent (stage verify) — passt, weil `src/main/terminal/terminals.ts`
- architecture/102 — Marke `SessionId` in einem Zug — ready-for-agent (stage verify) — passt, weil Session-IDs im ganzen Baustein
- reliability/15 — Das Schließen eines Terminals hält unter Windows alle Terminals an — ready-for-agent (stage verify) — passt, weil PTY-Helfer unter Windows
- agent-providers/07 — Konformität und Architektur automatisiert prüfen — ready-for-agent (stage verify) — passt, weil `tests/agent-providers/conformance.ts`
- testing/32 — Attach vor dem ersten Bild reproduzierbar prüfen — ready-for-agent (stage verify) — passt, weil Anhängen

#### sessions

- sessions/42 — Session-Baum in der Seitenleiste — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/43 — Status aus `state` und `waitingFor` von `claude agents --json` — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/44 — Session-Liste gezielt aktualisieren (getSessionInfo statt listSessions) — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/45 — Umbenennen und Archivieren scheitern bei verlegtem Projektordner — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/48 — `SessionAccess`: die Regel „wer darf anhängen“ als reine Funktion — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/49 — Die Sessionliste folgt über `follow`/`poll` — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/50 — `Failed('busy')` wird ein Ergebnis — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/52 — Abweichungen von Claude Code sichtbar machen — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/53 — Rangfolge der Status als vollständige Tabelle — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/54 — Sessions auch an Features verknüpfen — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/55 — Verknüpfung einer Session ändern — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/57 — Status aus dem Datenstrom: prüfen, ob Claude Code das anbietet — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/58 — „Status unbekannt“ steht überall vor `ended` — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/59 — Summe der Abweichungen beim Beenden ins Protokoll — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/60 — Im Dialog „Neue Session“ mit Ticket oder Feature verknüpfen — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/61 — Anhängen und Session-Stopp abschließend synchronisieren — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/62 — Überholte Session- und Verbindungsereignisse verwerfen — ready-for-agent (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/63 — Neue Session im geteilten Ordner ohne blockierende Rückfrage — claimed (stage verify) — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)

#### terminal

- terminal/25 — Entscheidung: Beendet Minimap den ganzen Prozessbaum eines Terminals? — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/27 — Die Schreibmarke blinkt weiter, wenn „weniger Bewegung“ erst nach dem Öffnen des Terminals eingeschaltet wird — needs-triage (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/30 — WebGL-Kontexte unter Linux mit vielen Sessions messen — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/32 — Nach `/clear` laufen kurz zwei `claude attach`, wenn die neue ID schon offen ist — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/35 — Neues Feld statt Ersetzen — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/39 — PTY-Helfer: Neustarts begrenzen — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/42 — Shell öffnen: „Neues Terminal“ startet eine Shell als Kachel — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/43 — Shell: Ende nach `exit` und Schließen der Kachel — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/44 — Shell: Rückfragen beim Beenden, Neuladen und Schließen des Fensters — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/45 — Shell: Gruppe „Terminals“ im Reiter „Sessions“ — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/46 — Shell: Kürzel, Menüeintrag und „Terminal hier öffnen“ — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/47 — Shell: Titel aus der Titel-Sequenz — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/48 — Shell übersteht das Neuladen des Fensters — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/49 — Erkennen, ob in der Shell ein Programm läuft — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/50 — `useXterm`: ein Aufbau für Kachel und Start-Terminal — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/51 — Dauerlast messen: Ausgabe schneller, als das Terminal malt — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/52 — `claude` ersetzt die Login-Shell (`exec`); Zusage zum Prozessbaum im Port — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/53 — Leistungsvertrag: Sendungen an die Oberfläche je Ausgabe-Stoß — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/54 — `force` beendet die ganze Sitzung des Terminals — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/56 — „Daneben“ bietet „Neue Session“ und „Neues Terminal“ — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/58 — Addon des Job-Objekts im CI bauen statt als Datei im Repository — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/59 — Dateipfade im Terminal anklickbar — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/60 — Zur Zeile springen — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/61 — Dateien und Ordner in die Shell ziehen — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/62 — Eingabe ohne Verzögerung — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/63 — Cursorfilter an Streamgrenzen absichern — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/64 — Geteilte Shell-Titel und Puffergrenzen erhalten — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/65 — Replay und Live-Ausgabe beim Reload ordnen — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/71 — Ausstehenden Shell-Start beim Schließen widerrufen — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/72 — Fehlenden Exit-Code unter Windows klären — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/73 — Bug: Direktes Terminal endet beim Neuladen des Fensters — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/74 — `tree()` am PTY-Port: Prozesse mit PID, CPU und Speicher — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/76 — Ein Weg hinein: Schreiben, Größe und Schließen nur über `terminals` — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/77 — Ein Vertrag `terminal.*` mit `TerminalId` für alle Arten — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/78 — Flusskontrolle für alle Terminals, direkte Terminals halten — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/79 — `TerminalView` und ein Store für alle Terminals — ready-for-agent (stage verify) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)

#### agent-providers

- agent-providers/06 — Anbieterregister und Verträge einführen — ready-for-agent (stage verify) — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/08 — Transaktionalen Session-Speicher bereitstellen — ready-for-agent (stage verify) — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/09 — Claude- und native Bestände rücksetzbar übernehmen — ready-for-agent (stage verify) — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/10 — Session-Manager und exklusiven Zugriff verbinden — ready-for-agent (stage verify) — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/11 — Claude-Hintergrundweg kapseln — ready-for-agent (stage verify) — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/12 — Nativen Chat über das Register öffnen — ready-for-agent (stage verify) — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/13 — Anbieteroptionen und lokale Rechte durchsetzen — ready-for-agent (stage verify) — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/14 — Session-Liste und Ausfälle unabhängig abgleichen — ready-for-agent (stage verify) — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/16 — Codex im eigenen PTY starten — ready-for-agent (stage verify) — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/19 — Einrichtung und Anbietereinstellungen integrieren — ready-for-agent (stage verify) — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/20 — Gemeinsamen Startdialog erweitern — ready-for-agent (stage verify) — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/21 — Schnellstart und portable Vorlagen anschließen — ready-for-agent (stage verify) — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/22 — Gemischte Sessions organisieren und beobachten — ready-for-agent (stage verify) — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/23 — Anbieterfehler und Diagnose verständlich machen — ready-for-agent (stage verify) — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)

#### native-agent-sessions

- native-agent-sessions/17 — M2 · Werkzeugaktionen und Prüfergebnisse im Chat verfolgen — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/18 — M3 · Laufende Aufträge lenken und Nachrichten einreihen — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/19 — M4 · Änderungen zusammen prüfen und kommentieren — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/20 — M4 · Prüfpunkte und selektive Wiederherstellung — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/21 — M5 · Pläne im Chat entwerfen und umsetzen — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/22 — M6 · Native Chats in neuen Arbeitskopien starten — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/23 — M6 · Änderungen aus dem Chat zu GitHub bringen — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/24 — M7 · Fähigkeiten, Projektanweisungen und Werkzeuge prüfen — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/25 — M5–M7 · Claude Code und Codex gemeinsam abnehmen — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/26 — M8 · Lokale Anwendung aus dem Chat öffnen und prüfen — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/27 — M9 · Angefangene Arbeit zwischen Sessions fortsetzen — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/28 — M10 · Aufgaben parallel an Codex und Claude Code vergeben — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/29 — M10 · Änderungen unabhängig gegenprüfen lassen — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/30 — M10 · Wiederkehrende Prüfungen und Folgeaufträge verwalten — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/31 — M8–M10 · Anbieter und Design Studio gemeinsam prüfen — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/32 — M11 · Laufzeiten und Protokollfähigkeiten prüfen — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/33 — M12 · Erweiterungen bewusst im Chat einsetzen — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/34 — M13 · Agenten im Studio-Prüftab arbeiten lassen — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/35 — M14 · Begleitflächen beim Arbeiten im Chat offen halten — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/36 — M11–M14 · Zusammenspiel prüfen — ready-for-agent (stage verify) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)

#### agent-inbox

- agent-inbox/16 — Vertagen und Suche im Inhalt (P1) — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/21 — Identität und Widerruf prüfen — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/22 — Journalbesitz erproben — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/23 — Gemeinsamen Inbox-Stamm ermitteln — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/24 — Offline-Herkunft unterscheiden — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/25 — Suchindex vermessen — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/26 — Providerübergreifende Teilnahme erproben — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/27 — Gemeinsamen Protokollkern und Migration bauen — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/28 — Koordinator und Offline-Abgleich bauen — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/29 — Identitäten und lokale Rechte binden — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/30 — Zustellung, Anspruch und Ergebnis koordinieren — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/31 — Lokalen MCP-Server bereitstellen — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/32 — Verwaltete Ausführungen anbinden — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/33 — Portablen Skill und Einrichtung anbieten — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/34 — Agentenverzeichnis und Vorlagen — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/35 — Inbox-Navigation und Lesestand — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/36 — Verlauf und Nachrichteneditor — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/37 — Aktionswarteschlange und Entscheidungen — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/38 — Diagnose und sichere Wiederherstellung — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/40 — Aufträge und Neuzuweisung — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/41 — Fortsetzungen und parallele Delegation — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/42 — Aktivitätsketten und Ausführungsgrenzen — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/43 — Teamvorlagen und Kontaktmatrix — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/44 — Desktop-Hinweise und begrenztes Warten — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/45 — Verwaltete Artefakte — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/46 — Organisation und Rückkehrübersicht — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/47 — Austausch und globale Vorlagen — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/48 — Optionaler Hintergrundbetrieb — ready-for-agent (stage verify) — passt, weil Agent Inbox (src/main/agent-inbox)

#### always-on-agents

- always-on-agents/02 — Welche Tickets der Wächter holt — ready-for-agent (stage verify) — passt, weil Autopilot (src/main/autopilot)
- always-on-agents/03 — Start im Worktree aus dem Hauptprozess — ready-for-agent (stage verify) — passt, weil Autopilot (src/main/autopilot)
- always-on-agents/04 — Der Wächter — ready-for-agent (stage verify) — passt, weil Autopilot (src/main/autopilot)
- always-on-agents/05 — Vorlagen für den Autopilot — ready-for-agent (stage verify) — passt, weil Autopilot (src/main/autopilot)
- autopilot-dialog/02 — Kennzeichnung „automatisch“ — ready-for-agent (stage verify) — passt, weil Autopilot (src/main/autopilot)
- autopilot-dialog/03 — Verlauf der Läufe — ready-for-agent (stage verify) — passt, weil Autopilot (src/main/autopilot)
- autopilot-dialog/04 — Knopf und Dialog „Autopilot“ — ready-for-agent (stage verify) — passt, weil Autopilot (src/main/autopilot)
- always-on-agents/10 — Nachschliff nach dem Bau — ready-for-agent (stage verify) — passt, weil Autopilot (src/main/autopilot)
- always-on-agents/11 — Vertrauensabfrage im neuen Worktree — ready-for-agent (stage verify) — passt, weil Autopilot (src/main/autopilot)
- always-on-agents/12 — Seltener neu lesen — ready-for-agent (stage verify) — passt, weil Autopilot (src/main/autopilot)
- always-on-agents/13 — Eine Regel für die Worktree-Wahl — ready-for-agent (stage verify) — passt, weil Autopilot (src/main/autopilot)
- always-on-agents/14 — Offene Punkte nach Ticket 10 — ready-for-agent (stage verify) — passt, weil Autopilot (src/main/autopilot)
- always-on-agents/16 — Befunde der Review — ready-for-agent (stage verify) — passt, weil Autopilot (src/main/autopilot)

#### gemini-integration

- gemini-integration/02 — Multi-Provider-Fundament — Provider-Registry, Vertrag und anbieteragnostischer Startup-Check — ready-for-agent (stage verify) — passt, weil zweiter Anbieter und Startprüfung (src/main/claude-check, providers)
- gemini-integration/03 — Gemini-Adapter — Verfügbarkeit, Auth, Modelle und lokale Konversationen — ready-for-agent (stage verify) — passt, weil zweiter Anbieter und Startprüfung (src/main/claude-check, providers)
- gemini-integration/04 — Interaktive Gemini-Sessions im Minimap-Terminal — ready-for-agent (stage verify) — passt, weil zweiter Anbieter und Startprüfung (src/main/claude-check, providers)
- gemini-integration/05 — Oberfläche — Anbieter-Auswahl beim Start sowie Anzeige in Baum, Raster und Details — ready-for-agent (stage verify) — passt, weil zweiter Anbieter und Startprüfung (src/main/claude-check, providers)
- gemini-integration/06 — App-Einstellungen und Session-Vorlagen für mehrere Anbieter — ready-for-agent (stage verify) — passt, weil zweiter Anbieter und Startprüfung (src/main/claude-check, providers)
- gemini-integration/07 — Agent-Inbox und Autopilot mit Gemini (AgentTurns) — ready-for-agent (stage verify) — passt, weil zweiter Anbieter und Startprüfung (src/main/claude-check, providers)

### Bleibt im Fachbereich

Produktfunktionen bleiben in ihrem Fachbereich. Technische Tickets bleiben, wenn sie zu einem Plan oder PR #49 gehören, gerade gebaut werden oder nicht eindeutig zu einem Baustein gehören; der Grund steht dahinter.

#### Technische Tickets

- architecture/122 — Ersatzteile bestehen die Suite ihres Adapters — ready-for-agent — passt, weil Fakes für PTY und Claude CLI (Grenze zu `testarchitektur`) Bleibt: gehört zu den Plänen „Kern und Client“ und „12-Factor“; PR #49 ist gemergt, das Ticket ist dort offen.
- terminal/10 — Ein PTY-Prozess für alle, mit Bündeln und Bremse — ready-for-agent — passt, weil PTY-Helfer und Flusskontrolle; vermutlich durch ADR 0008 und terminal/78 überholt, prüfen
- terminal/68 — Attach-Flusskontrolle bei belegtem Bedarf intern erproben — needs-info — passt, weil Flusskontrolle für `claude attach`
- terminal/80 — Sichtbares git und Dev-Server als eigene Art im Lebenszyklus? — needs-triage — passt, weil `startProgram` gegen Lebenszyklus der Terminals Bleibt: offene Produktfrage des Terminals.
- sessions/38 — Anhängen ab der kurzen ID — needs-triage — passt, weil Ablauf von Start und Anhängen
- sessions/47 — Die Status-Abfrage ruht nie — ready-for-agent — passt, weil Abfrage `claude agents` in `activity.ts`
- agent-providers/03 — Identität und Lebensdauer des Codex-Terminals belegen — needs-triage — passt, weil Direktstart eines Anbieters
- agent-providers/04 — Codex-Gespräche ohne Eingriff finden — needs-triage — passt, weil Verlauf eines Anbieters lesen
- agent-providers/15 — Grundlage im Paket abnehmen — needs-triage — passt, weil Abnahme des Anbieterregisters
- always-on-agents/17 — Gemergter Worktree im Autopilot — needs-info — passt, weil Regel in `autopilot/start-ticket.ts`

#### sessions

- sessions/28 — Start-Ansicht aus einem Guss — ready-for-human — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/34 — Merken, wenn eine Session dich braucht — ready-for-human — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)
- sessions/40 — Session-Raster überarbeitet: Tastatur über die Kacheln, ruhigeres Model, Archiv wie Beendet — ready-for-agent — passt, weil Sessions im Hauptprozess oder ihre Anzeige (src/main/sessions, nextAccess)

#### terminal

- terminal/03 — Farben und Aussehen der Terminals unter Windows (Arbeitspaket 0.0) — ready-for-human — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/07 — Einfügen, Kopieren und Umschalt+Enter — ready-for-human — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/09 — Sessions gestaffelt anhängen — ready-for-human — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/11 — Schrift und Kacheln bei 125 % und 150 % — ready-for-human — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/12 — Abnahme auf beiden Systemen — ready-for-human — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/16 — Tastatur und Umgebung: der Rest — ready-for-human — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/17 — Den ausgelieferten Stand messen — ready-for-human — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/18 — Zehn Sessions auf einem Rechner mit 8 GB — ready-for-human — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/19 — Zehn Sessions auf einem Rechner mit genug Speicher messen — ready-for-human — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/20 — Speicher bei vielen Sessions: entscheiden — ready-for-human — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/21 — Verfehlte Zielwerte und die Bremse: entscheiden — ready-for-human — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/23 — Anhängen während des Neuladens: Das Terminal bleibt vermutlich leer — ready-for-human — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/26 — Die Schreibmarke verschwindet bei jedem Bild von Claude Code für 100 ms — ready-for-human — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/31 — Unter Linux verlieren Kacheln ab 17 Sessions ihren WebGL-Kontext und ändern die Größe der PTY — ready-for-agent (stage build) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal) Bleibt: steht in der Spalte „Bauen“.
- terminal/38 — Screenreader-Modus für Terminals — ready-for-agent — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/40 — Unicode-11-Breiten messen — ready-for-agent — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/55 — Job-Objekt unter Windows: `force` beendet jeden Prozess des Terminals — ready-for-agent (stage build) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal) Bleibt: steht in der Spalte „Bauen“.
- terminal/57 — Prozessbaum mit echter App von Hand prüfen — ready-for-human — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)
- terminal/66 — Verspätete Terminal-Eingabe und Fokuswünsche verwerfen — ready-for-agent (stage build) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal) Bleibt: steht in der Spalte „Bauen“.
- terminal/67 — Terminalleistung in kontrollierten und echten Läufen messen — ready-for-human (stage build) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal) Bleibt: steht in der Spalte „Bauen“.
- terminal/69 — Vorhandene Terminal-Ausgabe und Links gegen Regressionen absichern — ready-for-agent (stage build) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal) Bleibt: steht in der Spalte „Bauen“.
- terminal/70 — Schreibfreigabe an bestätigtes Prozessende binden — ready-for-agent (stage build) — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal) Bleibt: steht in der Spalte „Bauen“.
- terminal/75 — Job-Objekt: Rechenzeit und Speicher je Terminal — ready-for-human — passt, weil Terminals und PTY (src/main/terminal, src/shared/terminal)

#### agent-providers

- agent-providers/17 — Externe Gespräche und Verlauf einbinden — ready-for-agent (stage build) — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020) Bleibt: steht in der Spalte „Bauen“.
- agent-providers/18 — Gesicherte Codex-Bindung und Fortsetzung umsetzen — ready-for-agent (stage build) — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020) Bleibt: steht in der Spalte „Bauen“.
- agent-providers/24 — Terminal und gemeinsame Bedienung abnehmen — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/26 — Mehrere Instanzen und Konten verwalten — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/27 — Terminal und Chat kontrolliert wechseln — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/28 — Titel, Archiv, Verzweigen und Entfernen trennen — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/29 — Verlaufscache, Index und Suche integrieren — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/30 — Export, Import und Wiederherstellung anbieten — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/31 — Verbrauch und Kontingente an Kosten anbinden — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/32 — Dritten Anbieter über ACP qualifizieren — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/33 — Verwaltung und weitere Adapter abnehmen — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/34 — Session-Beziehungen und Ticketverweise darstellen — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/35 — Übergabeinhalt lokal vorbereiten und prüfen — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/36 — Übergabe und Rückgabe über Inbox verbinden — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/37 — Worktree und Prüfstand für Übergaben auswählen — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/38 — Unabhängige parallele Aufträge starten — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/39 — Ergebnisse vergleichen und zusammenführen — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/40 — Mehrstufige Vorlagen über bestehende Automation führen — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)
- agent-providers/41 — Zusammenarbeit im Paket abnehmen — needs-triage — passt, weil Anbieterregister und Session-Verträge (src/main/providers, ADR 0020)

#### native-agent-sessions

- native-agent-sessions/01 — Codex-Abo mit Sign in with ChatGPT nachweisen — claimed — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts) Bleibt: läuft gerade (`claimed`).
- native-agent-sessions/02 — Codex App Server für native Sessions erproben — claimed — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts) Bleibt: läuft gerade (`claimed`).
- native-agent-sessions/03 — Vertrag und Zustandsmodell für native Agenten-Sessions — ready-for-agent (stage build) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts) Bleibt: steht in der Spalte „Bauen“.
- native-agent-sessions/04 — Codex-Abo-Anmeldung und App-Server-Adapter — ready-for-agent (stage build) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts) Bleibt: steht in der Spalte „Bauen“.
- native-agent-sessions/05 — Native Sessions speichern und Läufe im Hauptprozess führen — ready-for-agent (stage build) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts) Bleibt: steht in der Spalte „Bauen“.
- native-agent-sessions/06 — Nativen Chat im Session-Feld anzeigen — ready-for-agent (stage build) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts) Bleibt: steht in der Spalte „Bauen“.
- native-agent-sessions/07 — Session-Art in Start und Workspace integrieren — ready-for-agent (stage build) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts) Bleibt: steht in der Spalte „Bauen“.
- native-agent-sessions/08 — Sessionkontext, Modell und Freigaben bedienen — ready-for-agent (stage build) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts) Bleibt: steht in der Spalte „Bauen“.
- native-agent-sessions/09 — Arbeitsordner binden und Aktionsfreigaben durchsetzen — ready-for-agent (stage build) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts) Bleibt: steht in der Spalte „Bauen“.
- native-agent-sessions/10 — Code-Nachweise, Diff und Zeilenreview anzeigen — ready-for-agent (stage build) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts) Bleibt: steht in der Spalte „Bauen“.
- native-agent-sessions/11 — Dateien, Zeilen und Skills als Auftragskontext übergeben — ready-for-agent (stage build) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts) Bleibt: steht in der Spalte „Bauen“.
- native-agent-sessions/12 — Native Aufträge nach Fenster- oder Laufzeitverlust weiterführen — ready-for-agent (stage build) — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts) Bleibt: steht in der Spalte „Bauen“.
- native-agent-sessions/13 — Codex im gepackten Minimap abnehmen — needs-triage — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/14 — Antigravity ACP als zweiten Anbieter qualifizieren — needs-triage — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/15 — Claude Code für native Abo-Sessions qualifizieren — needs-triage — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/16 — Native Sessions mit Workflow und Arbeitskopie verbinden — needs-triage — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/37 — M15 · Kontextverbrauch im Chat nachvollziehen — needs-triage — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/38 — M15 · Lange Gespräche gezielt verdichten — needs-triage — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/39 — M15 · Entscheidungen und offene Aufgaben mitnehmen — needs-triage — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/40 — M16 · Pull Requests im Arbeitsbereich verfolgen — needs-triage — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/41 — M16 · Review-Gespräche direkt im Diff bearbeiten — needs-triage — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/42 — M16 · Fehlgeschlagene Checks und Konflikte bis zum Merge bearbeiten — needs-triage — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/43 — M17 · Entwicklungsbefehle je Projekt verwalten — needs-triage — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/44 — M17 · Mehrere Entwicklungsprozesse parallel betreiben — needs-triage — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)
- native-agent-sessions/45 — M17 · Prozessausgabe mit Chat und Studio verbinden — needs-triage — passt, weil native Chat-Sessions (src/main/sessions/native-*.ts)

#### agent-inbox

- agent-inbox/12 — Inbox-Sessions ausblenden und Verlauf ansehen — ready-for-agent — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/13 — Fragen des Orchestrators (Journey G) — ready-for-agent — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/15 — Härtung, Plattformen und Nutzerprobe — ready-for-agent — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/17 — Codex als zweiter Provider (P1) — needs-triage — passt, weil Agent Inbox (src/main/agent-inbox)
- agent-inbox/20 — MCP ausliefern — ready-for-agent (stage build) — passt, weil Agent Inbox (src/main/agent-inbox) Bleibt: steht in der Spalte „Bauen“.
- agent-inbox/39 — Interoperabilität und V2.0-Abnahme — ready-for-agent (stage build) — passt, weil Agent Inbox (src/main/agent-inbox) Bleibt: steht in der Spalte „Bauen“.

#### always-on-agents

- autopilot-ohne-fenster/01 — Autopilot ohne offenes Fenster — needs-triage — passt, weil Autopilot (src/main/autopilot)
- autopilot-dialog/05 — Aufräumen im Verlauf — ready-for-agent — passt, weil Autopilot (src/main/autopilot)

### Hinweise

Nachbarn, nicht hier: testarchitektur/32, testarchitektur/33, testarchitektur/36, testarchitektur/47, testarchitektur/49 (Terminals und Sessions in der Oberfläche, `oberflaechen-architektur`); architecture/113 (Arten von Clients im Vertrag, `vertrag-und-ipc`).
