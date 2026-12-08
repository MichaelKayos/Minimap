# Recherche: Minimap enger mit Claude Code und dem Agent SDK verbinden

Stand: 2026-12-08. Geprüfte Versionen: npm `@anthropic-ai/claude-agent-sdk` **0.3.332** (gepinnt in `package.json`; es liegt das Plattformpaket `claude-agent-sdk-win32-x64` mit der gebündelten CLI dabei), installierte CLI **2.1.337** (Windows). In `~/.claude/sessions/` liefen außerdem Desktop-Engines 2.1.335 und eine VS-Code-Engine 2.1.336.
Vorgehen: Von `sdk.d.ts` habe ich die vollständige Liste der Exporte gelesen und die Abschnitte zu Session-Verwaltung, `Options`, `Query`, Hooks und Stream-Ereignissen ganz, den Rest nicht Zeile für Zeile. `bridge.d.ts`, `browser-sdk.d.ts` und `core.d.ts` habe ich überflogen, `sdk-tools.d.ts` (Werkzeug-Schemas) nicht gelesen. Dazu kamen dazu `claude --help` und die Hilfen von `agents`, `logs`, `attach`, `stop`, `rm` und `respawn`. Einmal lief `claude agents --json`, ausgewertet habe ich davon nur die Feldnamen. Außerdem habe ich `~/.claude/jobs/*/state.json`, `~/.claude/sessions/*.json` und die erste Zeile der Transkripte nur lesend angesehen, auch hier nur Struktur und Zählungen. Gelesen habe ich auch die offizielle Doku unter code.claude.com. Ich habe keine Session gestartet oder geändert.

Legende:
- **[DOK]**: offiziell dokumentiert, auf code.claude.com.
- **[TYPEN]**: steht nur in den Typen bzw. im JSDoc des npm-Pakets. Die Web-Referenz nennt es nicht, oder ich habe es dort nicht gefunden.
- **[LOKAL]**: nur in den Daten beobachtet. Das ist undokumentiert und kann sich mit jedem Release ändern.
- **[ABGELEITET]**: meine Schlussfolgerung, ungeprüft.

Sie baut auf [`session-app/01-lokale-session-daten.md`](session-app/01-lokale-session-daten.md), [`02-laufende-session-uebernehmen.md`](session-app/02-laufende-session-uebernehmen.md) und [`archivierte-sessions.md`](session-app/archivierte-sessions.md) auf. Dort steht bereits die Empfehlung: Liste per SDK, Status per `claude agents --json` und Hooks nur als Opt-in. Daran ändert diese Recherche nichts, sie schärft sie.

## Kurzfassung

1. **Minimap wirft dokumentierte Statusfelder weg.** `parseAgents` (`src/main/adapters/claude-cli/index.ts`) behält von `claude agents --json` nur `status`, nicht aber `state` (`working`, `blocked`, `done`, `failed`, `stopped`) und `waitingFor` (`permission prompt`, `input needed` …). Laut Doku ist diese Ausgabe „the supported way to read session state from outside Claude Code“ **[DOK]**. Die Felder zu übernehmen kostet wenig. Hintergrund-Sessions, deren Prozess der Supervisor gestoppt hat, bekämen dann einen Status statt keinen (`blocked` → *braucht dich*). Eine `/loop`-Session mit `idle` + `working` gälte als *läuft* statt *frei*. Und der Grund (`waitingFor`) könnte im Tooltip stehen. Für Sessions mit lebendem Prozess ändert sich am Status wenig, weil `blocked` dort schon als `status: waiting` ankommt.
2. **Die Session-Liste lässt sich billiger holen.** Heute fragt Minimap `listSessions()` ohne `dir` ab, also über alle Projekte, und hält das Ergebnis unter Windows 2,5 s im Cache. Das SDK hat zwei billigere Wege: `getSessionInfo(id, { dir })` liest nur eine Datei, und `listSessions({ dir, limit, offset, includeWorktrees })` beschränkt die Liste **[DOK]/[TYPEN]**. Sinnvoll ist eine Kombination: Der vorhandene Dateiwächter meldet geänderte Transkripte, für diese fragt Minimap `getSessionInfo` ab, und die volle Liste kommt nur beim Start und selten.
3. **Für „Gestartet aus“ gibt es keinen unterstützten Weg.** Weder `SDKSessionInfo` noch `claude agents --json` noch eine Hook-Eingabe nennen eine Eltern-Session **[TYPEN]/[DOK]**. Die heutige Erkennung (`backgrounded · <8hex>` und Zeile 1 `derived-from`/`launch`) bleibt also die Grundlage. Ausbauen lässt sie sich so: `derived-from` vollständig lesen (`via: "clear"` als Vorgänger; `launch` kam in den Daten nur bei Starts aus der Desktop-App vor), und bei eigenen Starts die ID selbst vergeben (`--session-id`, ungeprüft mit `--bg`) und das Paar sofort speichern.
4. **Mit Hooks käme der Status sofort statt alle 2 s.** Der Weg ohne Eingriff in die Einstellungen des Nutzers gilt nur für Sessions, die Minimap selbst startet: `--settings '{"hooks":…}'` mit einem HTTP-Hook an einen lokalen Port der App **[DOK]** für Hooks und `--settings`, **[ABGELEITET]** dafür, dass `--bg` das an den Worker weitergibt. Fremde Sessions erreicht ein Hook nur über `~/.claude/settings.json`. Das wäre ein ausdrückliches Opt-in.
5. **Nicht empfohlen:** Sessions über `query()` statt `claude --bg` zu starten. Das ergibt eine Headless-Session (`sdk-ts`), die `claude attach` nicht öffnet und die der Picker ausblendet. Die Stream-Ereignisse (`session_state_changed`, `task_*`) sieht nur der Prozess, der `query()` hält, nicht ein Beobachter fremder Sessions **[TYPEN]**. `bridge` und `browser` sind Cloud-Transporte (CCR, alpha) **[TYPEN]**.

---

## 1. Was das SDK 0.3.332 bietet

Quelle für alles in diesem Abschnitt: `node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts` (11 047 Zeilen). „Web“ zeigt, ob die TypeScript-Referenz unter code.claude.com die Funktion nennt. Ich habe die ersten 300 000 Zeichen der Seite geprüft, der Rest ist ungeprüft.

### 1.1 Session-Verwaltung (Dateien, ohne Prozess)

Die Funktionen lesen bzw. schreiben unter `~/.claude/projects/` bzw. `CLAUDE_CONFIG_DIR`. Sie starten keine CLI **[TYPEN]**: „only reads the single session file“, „scanning the subagents directory“.

| Funktion | Was sie tut | Web | Nutzt Minimap? |
|---|---|---|---|
| `listSessions({ dir?, limit?, offset?, includeWorktrees? = true, includeProgrammatic? = true, sessionStore? })` | Metadaten aller Sessions; mit `dir` nur die eines Projektordners samt Git-Worktrees | ja (`dir`, `limit`, `includeWorktrees`); `offset` und `includeProgrammatic` nur [TYPEN] | ja, **ohne** Optionen |
| `getSessionInfo(id, { dir? })` | Metadaten einer Session, liest nur deren Datei; `undefined` für Sidechains oder ohne Zusammenfassung | ja | nein |
| `getSessionMessages(id, { dir?, limit?, offset?, includeSystemMessages? })` | user/assistant-Nachrichten entlang der `parentUuid`-Kette | ja | nein |
| `listSubagents(id, { dir? })` | nur die IDs (`subagents/agent-<id>.jsonl`) | nicht gefunden | nein |
| `getSubagentMessages(id, agentId, …)` | Nachrichten eines Subagents | nicht gefunden | nein |
| `renameSession(id, title, { dir? })` | setzt `customTitle` | ja | ja |
| `tagSession(id, tag \| null, { dir? })` | **ein** Tag je Session, vom Nutzer gesetzt | ja | nein |
| `archiveSession` / `unarchiveSession` | Marke in einer Datei neben dem Transkript; `listSessions` liefert `archived` | nicht gefunden (JSDoc) | nur `archiveSession` |
| `forkSession(id, { dir?, upToMessageId?, title? })` | kopiert das Transkript unter eine neue ID; Titel sonst „… (fork)“ | ja | nein |
| `deleteSession(id, …)` | löscht das Transkript und den Unterordner, **endgültig** | nicht gefunden | nein |
| `importSessionToStore`, `InMemorySessionStore`, `foldSessionSummary` | Spiegeln in einen externen Speicher (`@alpha`) | teilweise | nein |

`SDKSessionInfo` enthält `sessionId`, `summary`, `lastModified`, `fileSize?`, `customTitle?`, `firstPrompt?`, `gitBranch?`, `cwd?`, `tag?`, `createdAt?` und `archived?` **[TYPEN]**; `archived` fehlt in der Web-Liste. **Es gibt kein Feld für Eltern, Herkunft, Model, Status oder Subagents.** `SessionMessage` hat `type`, `uuid`, `session_id`, `message: unknown`, `parent_tool_use_id` und `parent_agent_id`, aber **keinen Zeitstempel** **[TYPEN]**.

### 1.2 Sessions ausführen: `query()`, `startup()`, `prewarm()`

- `query({ prompt, options })` startet die CLI als Kindprozess (stream-json) und liefert ein `Query`, einen AsyncGenerator von `SDKMessage` **[DOK]**. Mit den Optionen lassen sich Sessions wählen und steuern: `resume`, `continue`, `forkSession`, `sessionId` (eigene UUID), `resumeSessionAt`, `title`, `persistSession`, `cwd`, `model`, `effort`, `permissionMode`, `canUseTool`, `hooks` (Callbacks im eigenen Prozess), `mcpServers`, `agents`, `settings`, `settingSources`, `includeHookEvents`, `includePartialMessages`, `pathToClaudeCodeExecutable` und `spawnClaudeCodeProcess` **[DOK]/[TYPEN]**.
- Für laufende Abfragen bietet `Query` Steuerbefehle: `interrupt`, `setPermissionMode`, `setModel`, `applyFlagSettings`, `supportedCommands/Models/Agents`, `mcpServerStatus`, `getContextUsage`, `stopTask`, `backgroundTasks`, `rewindFiles`, `reloadPlugins/Skills` und `accountInfo` **[TYPEN]**.
- `startup()` (stabil) und `prewarm()` (alpha) halten einen Prozess vorgewärmt **[DOK]**.
- **Für Minimap wichtig:** Das alles gilt **nur für die Session, die der eigene `query()`-Aufruf hält**. Weder in `sdk.d.ts` noch in `bridge.d.ts` gibt es eine Funktion, mit der man sich an eine laufende lokale `--bg`- oder Terminal-Session hängt. Wo die Typen von „attach“ und „multi-client“ sprechen (`supportedDialogKinds`, `perTaskStopAffordance`: „first-attached-client wins“; `permissionMode`: „on a cloud create or attach“; `reinitialize()` nach dem Wiederanhängen an einen Daemon), geht es um entfernte bzw. Cloud-Sessions oder um eine Verbindung, die der eigene Prozess schon hält **[TYPEN]**. Ein `query({ resume })` auf eine Session, die gerade im Hintergrund läuft, lehnt die CLI mit `startupFailureReason: 'session_held_by_background'` ab **[TYPEN]**. Auch darum führt kein Weg über das SDK zum Fortsetzen laufender Sessions. `bridge.d.ts` (`attachBridgeSession`, `createCodeSession`) ist ein Transport zu Cloud-Sessions (CCR) mit Zugangsdaten, `@alpha`. `browser-sdk.d.ts` ist `query()` über WebSocket/SSE zu einem entfernten Endpunkt **[TYPEN]**.
- Das SDK bündelt eine eigene CLI: „SDK v0.3.191 bundles Claude Code v2.1.191“ **[DOK]**, hier also 2.1.332. Minimap schließt das Plattformpaket schon heute vom Packen aus (`electron-builder.yml`: `!node_modules/@anthropic-ai/claude-agent-sdk-*/**`; lokal 385 MB). Ein `query()` in Minimap müsste darum `pathToClaudeCodeExecutable` auf das installierte `claude` setzen **[ABGELEITET]**.

### 1.3 Ereignisse im Stream (nur für eigene `query()`-Sessions)

Das sind die `SDKMessage`-Varianten, die für eine Statusanzeige interessant wären **[TYPEN]**, mit Namen in der Web-Referenz:

- `system/session_state_changed`, `state: 'idle' | 'running' | 'requires_action'`: laut JSDoc das „authoritative turn-over signal“.
- `system/background_tasks_changed`: die volle Menge laufender Hintergrund-Aufgaben, ein Pegel-Signal.
- `task_started`, `task_updated`, `task_progress` und `task_notification`: Subagents, Shell-Jobs und Workflows. `is_backgrounded` und `agent_type`, wobei `"main-session"` eine in den Hintergrund geschickte Hauptsession ist.
- Außerdem `result` (Kosten, Dauer, `terminal_reason`), `rate_limit_event`, `notification`, `compact_boundary` und `api_retry`.

### 1.4 Hooks

- Ereignisse: `HOOK_EVENTS` hat 34 Einträge **[TYPEN]**, die Liste ist [DOK]. Für Minimap zählen `SessionStart` (`source`: `startup`, `resume`, `clear`, `compact` oder `fork`, dazu `model` und `session_title`), `Stop` (`last_assistant_message`, `background_tasks[]`, `session_crons[]`), `StopFailure` (`error`), `SubagentStart` und `SubagentStop` (`agent_id`, `agent_type`), `Notification` (`permission_prompt` nach etwa 6 s, `idle_prompt` nach etwa 60 s …), `SessionEnd` (`reason`: `clear`, `resume`, `logout`, `prompt_input_exit` oder `other`) sowie `CwdChanged`, `WorktreeCreate` und `WorktreeRemove` **[DOK]/[TYPEN]**.
- Jeder Hook bekommt `session_id`, `transcript_path`, `cwd`, `permission_mode`, `prompt_id`, `agent_id` und `agent_type` **[TYPEN]**. **Ein Feld für die Eltern-Session gibt es nicht.**
- Es gibt die Hook-Arten `command` und `http`. Beim HTTP-Hook geht die Eingabe als POST-JSON an `url`, mit `headers` und `allowedEnvVars` für Token. Ein Fehler blockiert nicht, außer bei `onFailure: "block"` **[DOK]**.
- Konfigurieren lassen sich Hooks in den Settings-Dateien (User, Projekt, lokal), über Managed Settings, Plugins und Frontmatter **[DOK]**. Mit `--settings <file-or-json>` lädt die CLI zusätzliche Einstellungen **[DOK, Hilfe]**. Dass sich darüber auch `hooks` übergeben lassen, ist **[ABGELEITET]**, denn Hooks sind ein Settings-Schlüssel.

### 1.5 MCP, Berechtigungen, Sonstiges

- `createSdkMcpServer()` und `tool()` sind In-Process-MCP-Server für eigene `query()`-Sessions **[DOK]**.
- `canUseTool`, `PermissionResult` und `PermissionUpdate` beantworten Berechtigungsfragen im eigenen Prozess **[DOK]**. Für fremde Sessions bringt das nichts.
- `resolveSettings()` (alpha) liefert die wirksamen Einstellungen samt Herkunft **[DOK]**. Kandidat für `adapters/claude-data/settings.ts`, siehe E7.

## 2. Was die CLI 2.1.337 maschinenlesbar bietet

| Befehl | Maschinenlesbar? | Bemerkung |
|---|---|---|
| `claude agents --json [--all] [--cwd <pfad>]` | ja, JSON-Array **[DOK]** | Felder laut Doku: `cwd`, `kind`, `startedAt` (immer); `id` und `state` (Hintergrund); `pid` und `status` (`busy`, `waiting` oder `idle`; solange der Prozess lebt); `waitingFor` (bei `waiting`); `sessionId` und `name` (wenn gesetzt). Im aufgezeichneten Sample `samples/2.1.336/agents-all.json` [LOKAL] haben Hintergrund-Einträge ohne Prozess `state` (`stopped` oder `done`), aber kein `status`. Der Lauf mit 2.1.337 zeigte nur interaktive Sessions mit `pid`, `status` und `name`. |
| `claude logs <id\|name>` | nein, Terminal-Text | Letzte Ausgabe einer Hintergrund-Session |
| `claude attach / stop / rm / respawn` | nein | Exit-Code und Text. `rm` kann ablehnen und nennt dann `--discard-unpushed …` bzw. `--force-remove-worktree …` **[DOK]** |
| `claude -p --output-format json\|stream-json` | ja **[DOK]** | Headless-Lauf. Mit `--resume <id>` lässt sich eine bestehende Session befragen, das schreibt aber in deren Transkript |
| `claude --bg … --session-id <uuid>` | – | `--session-id` ist dokumentiert. Ob `--bg` die Option annimmt, ist **ungeprüft** |
| `claude daemon status` | Text | Zustand des Supervisors **[DOK]**. Die lokale `claude --help` (2.1.337) nennt `daemon` nicht, ungeprüft |

Laut Doku sind die Dateien unter `~/.claude/jobs/<id>/` „not a stable interface“ **[DOK]**. Minimap liest daraus heute `sessionId`, `cwd`, `createdAt` und `state` (`adapters/claude-data/jobs.ts`), nur als Rückfall. Lokal hat `state.json` noch mehr Felder, etwa `children`, `respawnFlags`, `intent` und `resumeSessionId`. `children` war in allen 68 Jobs leer **[LOKAL]**.

## 3. Was Minimap heute von Hand macht

| Aufgabe | Heute (Datei) | Quelle | Gibt es Ersatz im SDK oder in der CLI? |
|---|---|---|---|
| Liste, Titel, `cwd`, `createdAt`, `archived` | `adapters/claude-data/index.ts` → `listSessions()` über alle Projekte; `sessions/index.ts` hält das Ergebnis unter Windows 2,5 s im Cache | SDK [DOK] | **Ja, besser:** `getSessionInfo` je geänderter Datei, `listSessions({ dir })` (E2) |
| Status *läuft*, *braucht dich*, *frei*, *beendet* | `sessions/activity.ts` fragt alle 2 s `claude agents --json` ab; `track()` wertet nur `status` aus | CLI [DOK] | **Ja, vollständiger:** `state` und `waitingFor` (E1). Ein Ereignisweg nur über Hooks (E5) |
| Ort (App, Terminal, Hintergrund) und App des Prozesses | `kind` aus `agents --json`; `host-app.ts` liest `sessions/<pid>.json` (`entrypoint`, `hostSessionId`) | `kind` [DOK], Datei [LOKAL] | `entrypoint` gibt es nur in den Hook- und Stream-Daten, nicht in `agents --json`. Bleibt |
| Model, Herkunft, letzte Nachricht, letzte 6 Nachrichten | `jsonl-reader.ts` liest das Ende des Transkripts | JSONL [LOKAL] | Teilweise: `getSessionMessages` (ohne Zeit, liest die ganze Kette); `Stop.last_assistant_message` und `SessionStart.model` über Hooks. Den Reader **nicht** ersetzen |
| Subagents: Name, Ende | `subagents.ts` (`agent-<id>.meta.json`, Gegenprobe im Eltern-Transkript) | [LOKAL] | `listSubagents` liefert nur IDs. `SubagentStart` und `SubagentStop` als Hook bzw. `task_*` im Stream. Kein Ersatz für fremde Sessions |
| Fortsetzung nach `/bg` und `←` | `transcript-lines.ts` `continuationLine` (`continued-in`) und `sessions/continuations.ts` | [LOKAL] | nein |
| „Gestartet aus“ über `claude --bg` | `started-sessions.ts` sucht `tool_use` (Bash/PowerShell mit `--bg`) und `tool_result` mit `backgrounded · <8hex>`; `sessions/started-from.ts` gleicht die Zeitfenster ab und speichert in `started-from.json` | Ausgabezeile [DOK] (Beispiel auf der Agent-View-Seite), Transkript [LOKAL] | **nein** |
| „Gestartet aus“ über die Desktop-App (`start_session`) | `readLaunchedFrom`: erste Zeile `{"type":"derived-from","v","sessionId","sessions":[{"type","id","via","started"}]}`, nur `via: "launch"` | [LOKAL] | **nein** |
| Volle ID nach `claude --bg` | `new-session.ts`: `jobs/<8hex>/state.json`, sonst `agents --json` | Job-Datei [LOKAL, ausdrücklich instabil], CLI [DOK] | Möglich: eigene UUID über `--session-id` (E4, ungeprüft) |
| Archiv | SDK `archived` **oder** Datensatz der Desktop-App (`desktop-archive.ts`) | [TYPEN] und [LOKAL] | Bleibt so, weil die Desktop-App ihr eigenes Archiv führt (siehe `archivierte-sessions.md`) |
| Umbenennen / Archivieren | SDK `renameSession` und `archiveSession` | [DOK]/[TYPEN] | schon SDK |
| Starten, Fortsetzen, Stoppen, Entfernen | `adapters/claude-cli/index.ts`: `--bg`, `--bg --resume`, `stop` und `rm`; Bedienen über `attach` in einer PTY | [DOK] | bleibt CLI, siehe „Nicht empfohlen“ |
| Verlauf in der Leseansicht | `history.ts` | [LOKAL] | `getSessionMessages` als Kandidat, aber ohne Zeitstempel und mit `message: unknown`. Nicht empfohlen |
| Werte aus den Einstellungen | `settings.ts` liest die Settings-Dateien selbst | [LOKAL]/[DOK] | `resolveSettings()` (alpha) (E7) |

Was die Typen über `derived-from` zeigen: **nichts**. Den Typ nennen weder `sdk.d.ts` noch die Doku. Beobachtet [LOKAL], 18 Transkripte:
- Es gibt nur zwei `via`-Werte: `"launch"` (immer mit `started` = eigene Session-ID) und `"clear"` (ohne `started`), auch gemischt. Das Feld `sessionId` oben ist die eigene ID.
- **Alle 15 Transkripte mit `launch` haben `entrypoint: "claude-desktop"`.** Ein `claude --bg` aus einer Session heraus hat in diesen Daten keine `derived-from`-Zeile hinterlassen. Darum lässt sich die Heuristik über `backgrounded` nicht abschaffen.
- `compact` und `resume` stammen aus der Aufgabenstellung, ich habe sie in den Daten nicht gesehen.

## 4. Empfehlungen, nach Nutzen und Aufwand

### E1. `state` und `waitingFor` aus `claude agents --json` übernehmen (Nutzen mittel bis hoch, Aufwand klein)

- **Heute:** Die Abfrage alle 2 s läuft **ohne** `--all` (`watchActivity` → `list()`). `--all` nimmt Minimap nur in `whereabouts` vor dem Fortsetzen, weil ein Eintrag dort stehen bleibt, während dieselbe Session woanders wieder läuft. `track()` wertet nur `status` aus: `waiting` → *braucht dich*, `busy` → *läuft*, 5 s am Stück `idle` → *frei*. Ein gelisteter Eintrag **ohne** `status` behält keinen Status (unbestimmt).
- **Was die Felder bringen, je Kombination** (Doku: `status` nur „while process is alive“, `state` nur bei Hintergrund-Sessions):

  | `kind` / Prozess | `status` | `state` | heute | mit E1 |
  |---|---|---|---|---|
  | jede, Prozess lebt | `waiting` | `blocked` bzw. – | *braucht dich* | gleich, dazu der **Grund** aus `waitingFor` im Tooltip (Kachel, Session-Baum) |
  | Hintergrund, Prozess lebt | `idle` | `working` (`/loop` schläft, wartet auf CI) | nach 5 s *frei* | *läuft* (die Session arbeitet von selbst weiter) |
  | Hintergrund, Prozess lebt | `idle` | `done` | *frei* | gleich |
  | Hintergrund, **kein Prozess** (der Supervisor stoppt Sessions, die etwa 1 h niemand ansieht) | – | `blocked` | unbestimmt | *braucht dich* |
  | Hintergrund, kein Prozess | – | `working` / `done` | unbestimmt | *läuft* bzw. *frei* |
  | Hintergrund, beendet | – | `failed` / `stopped` | erscheint nur mit `--all` | nur sichtbar, wenn die Abfrage `--all` dazunimmt; `failed` wäre ein neues Wort im Glossar (Produktfrage) |

  Welche Zustände **ohne** `--all` erscheinen, sagt die Doku nur ungefähr: `--all` nehme „completed background sessions“ dazu, und „Completed“ umfasse auch `failed` und `stopped`. Ob `done` ohne Prozess ohne `--all` erscheint, ist ungeprüft.
- **Was:** `ListedAgent` in `src/main/ports/claude-cli.ts` um `state` und `waitingFor` ergänzen (als `unknown`, wie die übrigen Felder), dazu `parseAgents` in `adapters/claude-cli/index.ts`. Außerdem `track()` in `sessions/activity.ts` nach der Tabelle. `--all` nicht in die 2-s-Abfrage nehmen, solange die Begründung in `whereabouts` gilt.
- **API:** `claude agents --json [--all]` **[DOK]**.
- **Risiken:** Für das Schema gibt es keine dokumentierte Versionierung. `blocked`, `working`, `failed` und `waitingFor` sind dokumentiert, aber hier **nicht beobachtet**: Beim Lauf mit 2.1.337 waren nur interaktive Sessions aktiv. `state` ohne `status` (`stopped`/`done`) steht nur im aufgezeichneten Sample `samples/2.1.336/agents-all.json`. Vor dem Festschreiben eine Ausgabe mit diesen Werten als Sample `samples/2.1.337/` aufzeichnen. Unbekannte Werte bleiben, wie bisher, ohne Status.
- **Test:** Unit-Tests in `adapters/claude-cli/claude-cli.test.ts` mit Samples, die `state` und `waitingFor` enthalten. Tabellentests für `track()` in `sessions/activity.test.ts`: alle Kombinationen aus `kind` × `status` × `state`. Als E2E einen Fake-`claude` mit `blocked` (falls die E2E-Suite einen Fake-CLI hat). Glossar und `docs/user-flows.md` anpassen, falls ein neuer Zustand dazukommt.

### E2. Session-Liste gezielt statt vollständig (Nutzen hoch unter Windows, Aufwand mittel)

- **Was:** Die vollständige `listSessions()` nur noch beim Start und in größerem Abstand aufrufen. Zwischendurch je Transkript, das `watchTranscripts` als geändert meldet (`transcripts.ts`), `getSessionInfo(id, { dir })` abfragen und das Ergebnis in die Liste einmischen. Port `ClaudeData` um `sessionInfo(id, dir)` erweitern, `SessionStore` in `adapters/claude-data/index.ts` ebenso. Anpassen: `sessions/index.ts` (`cacheSessionList`) und `sessions/session-list.ts`.
- **Achtung bei `listSessions({ dir })`:** Das liefert die Sessions **eines Projektordners samt Git-Worktrees** **[DOK]**. Minimap filtert heute mit `isInside(environmentPath, info.cwd)` und nimmt damit auch Sessions in **Unterordnern** der Umgebung mit. Das deckt `dir` nicht ab **[ABGELEITET]**. Deshalb `getSessionInfo` je Datei statt `dir` je Umgebung, oder beides kombinieren.
- **`includeProgrammatic`:** Der Standard `true` nimmt auch SDK-, `-p`- und Daemon-Sessions mit. Ob `claude --bg`-Sessions als `daemon-worker` gelten, ist ungeprüft. Darum **nicht** auf `false` stellen, ohne das an echten `--bg`-Sessions zu prüfen.
- **Risiken:** gering, die Funktionen sind dokumentiert. Laut JSDoc liefert `getSessionInfo` `undefined` für eine Session „ohne extrahierbare Zusammenfassung“. Dann den letzten bekannten Stand behalten.
- **Test:** Mit `timeOperation('sdk.listSessions')` gibt es schon eine Messung, daran vorher und nachher vergleichen. Unit-Tests mit einem eigenen `SessionStore` (die Naht gibt es schon) für Einmischen, Löschen, Archiv-Wechsel und `undefined`.

### E3. `derived-from` vollständig lesen (Nutzen mittel, Aufwand klein)

- **Was:** `launchedFromIn` in `adapters/claude-data/started-sessions.ts` gibt heute nur die erste `launch`-ID zurück. Besser wäre: alle Einträge mit `id`, `via` und `started` zurückgeben, nur Felder, die geprüft sind.
  - `via: "launch"`: wie bisher die startende Session. `started` ist **kein Zeitpunkt**, sondern war in allen beobachteten Fällen die ID der Session selbst [LOKAL]. Für `matchStarts` bringt es nichts, es taugt aber als Gegenprobe, dass die Zeile zu dieser Datei gehört.
  - `via: "clear"`: Diese Session ist nach `/clear` aus der genannten entstanden. Das kann `replaces` und die Kette in `sessions/continuations.ts` speisen. Heute kennt Minimap nur `continued-in` (nach `/bg` bzw. `←`). Ob eine `/clear`-Nachfolgerin im Baum unter ihrer Vorgängerin hängen soll oder sie ersetzt, ist eine Produktfrage (GLOSSARY: „Session“, „Gestartet aus“).
  - Andere `via`-Werte (`compact` oder `resume` laut Aufgabenstellung, nicht beobachtet) vorerst nur protokollieren.
- **Ergänzend [DOK]:** Der Hook `SessionStart` meldet `source: clear | compact | resume | fork`. Für eigene Starts mit Hook (E5) lässt sich das gegenprüfen.
- **Risiken:** Das Format ist intern **[LOKAL]**, beobachtet mit 2.1.33x. Schon heute wird es tolerant gelesen, das bleibt so.
- **Test:** Fixtures in `adapters/claude-data/fixtures/` mit den vier beobachteten Formen (launch; launch+launch; clear; launch+clear), Tests in `started-sessions.test.ts` und `continuations.test.ts`.

### E4. Bei eigenen Starts die ID selbst vergeben und das Paar sofort speichern (Nutzen mittel, Aufwand klein bis mittel, ungeprüft)

- **Was:** `newSessionArguments` (`adapters/claude-cli/index.ts`) hängt `--session-id <randomUUID()>` an. Dann kennt Minimap die volle ID vor dem Start, und `startedSessionId` (Lesen von `jobs/<id>/state.json`, laut Doku instabil) sowie die Suche in `agents --json` in `new-session.ts` entfallen. Startet Minimap eine Session aus dem Kontext einer anderen, etwa „Neue Session zum Ticket …“ aus dem Kontextmenü einer Session, kann sie das Paar Kind → Eltern direkt in `started-from.json` schreiben. Dafür ist keine Heuristik nötig.
- **API:** `--session-id <uuid>` **[DOK]**. Mit `--bg` **ungeprüft**. Die kurze ID wären dann die ersten 8 Hex-Ziffern, so wie Minimap es für neue Jobs schon annimmt (`jobs.ts`).
- **Risiken:** Die CLI könnte die Kombination ablehnen oder ignorieren. Darum vorher mit der echten CLI prüfen und die Ausgabe als Sample aufzeichnen. Die bisherige Erkennung bleibt als Rückfall.
- **Test:** Unit-Test für die Argumente. Ein Contract-Test gegen das aufgezeichnete Sample. Manuell: `claude --bg --session-id <uuid> -- "…"`, danach `claude agents --json`.

### E5. Hooks als Opt-in: zuerst für eigene Starts (Nutzen mittel bis hoch, Aufwand groß)

- **Was:** Ein kleiner HTTP-Endpunkt im Main-Prozess, nur auf `127.0.0.1`, mit einem Token je App-Start. Bei eigenen Starts kommt `--settings '{"hooks":{"Stop":[…],"Notification":[…],"SessionStart":[…],"SubagentStart":[…],"SubagentStop":[…],"SessionEnd":[…]}}'` dazu, jeweils `type: "http"`, Token per `headers` und `allowedEnvVars`. Ergebnis: Status, *braucht dich* (`Notification`/`permission_prompt`), letzte Antwort (`Stop.last_assistant_message`) und Subagent-Start/-Ende kommen sofort statt alle 2 s. Das Abfragen von `agents --json` bleibt als Wahrheit und Rückfall.
- **Reichweite:** **Nur Sessions, die Minimap startet.** Desktop-, VS-Code- und Terminal-Sessions erreicht ein Hook nur über einen Eintrag in `~/.claude/settings.json`. Das wäre eine Änderung an den Einstellungen des Nutzers, also ein ausdrückliches Opt-in mit Erklärung und Rückbau.
- **Risiken:**
  - Ob `--bg` die `--settings` an den Worker weitergibt und bei `respawn`/Fortsetzen erhält, ist **[ABGELEITET]**. Die Doku sagt nur „Don't repeat launch flags when you reopen a background session“, und in `state.json` gibt es ein Feld `respawnFlags` [LOKAL].
  - Die Hooks laufen mit, wenn Minimap geschlossen ist. Ein Fehler blockiert nicht (Standard), kostet aber Zeit bis zum Timeout. Kurzen `timeout` setzen.
  - Sicherheit: nur Loopback, Token, Eingaben validieren (Valibot wie im IPC, ADR 0002). Text vom Model ist nicht vertrauenswürdig.
  - **Hintergrund-Sessions überleben Minimap.** Ein Token und ein Port je App-Start sind beim nächsten Start veraltet. Die alten Sessions posten dann ins Leere oder an einen fremden Dienst auf demselben Port. Port und Token müssen deshalb über Neustarts gleich bleiben (gespeichert in `userData`), oder Minimap nimmt veraltete Starts bewusst in Kauf und fragt für sie ab.
  - `allowedEnvVars` löst nur Variablen auf, die in der Umgebung des **Workers** stehen. Den Worker startet aber der Supervisor, nicht Minimap. Ob eine Variable aus Minimaps `claude --bg` dort ankommt, ist ungeprüft. Ein Token direkt im Header-Wert wäre die Ausweichlösung, dann steht er aber in `respawnFlags` auf der Platte.
  - `disableAllHooks` oder `allowManagedHooksOnly` des Nutzers bzw. der Organisation schalten den Weg ab **[DOK]**. Dann gilt das Abfragen.
- **Test:** Unit-Tests für den Endpunkt (Token, Schema, Zuordnung zur Session). Ein Integrationstest mit einem Fake-`claude`, der Hook-POSTs schickt. Manuell mit echter CLI: Start, Rückfrage, Ende, `respawn`. Vorher eine ADR schreiben: „Hooks nur für eigene Starts, Abfragen bleibt Wahrheit“.

### E6. Vorhandene SDK-Mutationen nutzen (Nutzen klein bis mittel, Aufwand klein)

- `unarchiveSession` **[TYPEN]**: „Wiederherstellen“ in der Liste archivierter Sessions (Ticket 22). Gilt nur für die SDK-Marke, nicht für das Archiv der Desktop-App.
- `forkSession(id, { dir, title })` **[DOK]**: „Abzweigen“ einer **nicht laufenden** Session. Das Paar Fork → Quelle lässt sich direkt als „Gestartet aus“ speichern. Bei einer laufenden Session besser `claude --bg --resume <id> --fork-session` **[DOK]**, damit der Fork gleich als Hintergrund-Session läuft.
- `tagSession` **nicht** für Ticket- oder Eltern-Bezüge verwenden. Es gibt nur **ein** Tag je Session, und das gehört dem Nutzer (`/resume`, Desktop). Minimap würde es überschreiben.
- `deleteSession` nicht anbieten. Es löscht endgültig, und `claude rm` deckt das Aufräumen von Hintergrund-Sessions schon ab.
- **Test:** Unit-Tests über die `SessionStore`-Naht. E2E für Wiederherstellen.

### E7. Einstellungen über `resolveSettings()` (Nutzen klein, Aufwand mittel, alpha)

- `adapters/claude-data/settings.ts` (288 Zeilen) bildet die Rangfolge der Settings-Dateien nach, um Model, Effort und Berechtigungsmodus vorzubelegen. `resolveSettings()` liefert die wirksamen Werte samt Herkunft **[DOK, alpha]**.
- **Risiko:** alpha, „may change before stabilization“. Erst einsetzen, wenn es stabil ist, oder nur als Gegenprobe in Tests.

### E8. Versionsdrift sichtbar machen (Nutzen mittel, Aufwand klein)

- Das SDK ist auf 0.3.332 gepinnt (gebündelte CLI 2.1.332). Installiert ist CLI 2.1.337, die Desktop-Engine ist 2.1.335. Die Dateiformate, die Minimap liest, schreibt jeweils die Engine der Session, nicht das SDK.
- **Was:** In der Diagnose festhalten: `claude --version`, die SDK-Version und die `version` aus `sessions/<pid>.json` [LOKAL]. Samples je CLI-Version unter `adapters/claude-cli/samples/<Version>/` weiterführen (heute 2.1.336). Bei einem SDK-Update die Typen von `SDKSessionInfo` und `SessionMutationOptions` vergleichen, etwa per `tsc` auf einen kleinen Vertragstest, der alle genutzten Felder anfasst.
- Die Startprüfung (`claude-check.ts`) vergleicht bewusst keine Versionen. Das bleibt, sie könnte aber eine Mindestversion als Hinweis nennen, z. B. für `attach <name>` ab 2.1.290 **[DOK]**.

### Nicht empfohlen

- **Starten über `query()` statt `claude --bg`.** Das ergibt eine Headless-Session (`sdk-ts`), die `/resume` und `--continue` ausblenden **[DOK]**. Weiter **[ABGELEITET]**: Sie ist kein Job des Supervisors, also kann `claude attach` sie nicht öffnen. Sie lebt als Kindprozess von Minimap und endet mit der App. Und sie braucht `pathToClaudeCodeExecutable`, weil das gebündelte Binary nicht mitgepackt wird. Den Bedienweg über eine PTY mit `claude attach` ersetzt das nicht.
- **`getSessionMessages` für Kachel oder Leseansicht.** Es gibt keine Zeitstempel und keinen Ursprung (`origin`, `entrypoint`), es liest die ganze Kette statt des Endes, und `message` ist `unknown`. Der eigene, tolerante Reader bleibt besser.
- **`bridge`/`browser`-Export.** Das sind Cloud-Transporte (CCR), alpha, und kein lokales Anhängen.
- **Mehr aus `jobs/*/state.json`.** Die Doku sagt ausdrücklich „not a stable interface“. Mit E4 lässt sich der heutige Rückfall sogar abbauen.

## 5. Was fehlt, sodass die Heuristik bleibt

- **Eltern-Session:** Keine unterstützte Quelle nennt sie. `SDKSessionInfo`, `agents --json`, die Hook-Eingaben und `SessionMessage` haben dafür kein Feld **[TYPEN]/[DOK]**. Die Agent-View-Doku sagt nur, dass Starts per Dispatch und `claude --bg` „independent“ sind, und `/fork` ebenso. Der Session-Baum (Ticket 42) bleibt darum auf die Zeile `backgrounded · <8hex>` [DOK als Ausgabeformat, LOKAL im Transkript] und auf `derived-from` [LOKAL] angewiesen. E4 macht wenigstens die eigenen Starts sicher.
- **Model und Subagent-Status fremder Sessions:** Dafür gibt es nur das Transkript oder einen Hook (wie schon in `01-lokale-session-daten.md` festgestellt).
- **Möglicher Wunsch an Anthropic** [ABGELEITET]: `parentSessionId` bzw. `derivedFrom` in `SDKSessionInfo` oder `agents --json`. Die Daten gibt es offenbar schon (`derived-from`).

## 6. Prüfen, bevor umgesetzt wird

1. Mit einer laufenden Hintergrund-Session: `claude agents --json --all` mit `state: blocked` und `waitingFor` aufzeichnen (E1).
2. `claude --bg --session-id <uuid> -- "…"`: Wird die ID übernommen? Ist die kurze ID = Präfix (E4)?
3. `claude --bg --settings '{"hooks":…}'`: Kommen die Hooks an, auch nach `claude stop` und `attach` bzw. `respawn` (E5)?
4. `listSessions({ includeProgrammatic: false })`: Verschwinden dann `--bg`-Sessions? Wenn ja, den Standard behalten (E2).

## Quellen

**Paket und lokale Dateien** (nur lesend):
- `node_modules/@anthropic-ai/claude-agent-sdk/package.json` (0.3.332), `sdk.d.ts`, `bridge.d.ts`, `browser-sdk.d.ts`, `core.d.ts`; Plattformpaket `node_modules/@anthropic-ai/claude-agent-sdk-win32-x64`
- `claude --help`, `claude agents --help`, `claude logs --help`, `claude attach --help`, `claude stop --help`, `claude rm --help`, `claude respawn --help` (2.1.337); `claude agents --json` (nur Feldnamen)
- `~/.claude/jobs/*/state.json`, `~/.claude/sessions/*.json`, erste Zeilen von `~/.claude/projects/*/*.jsonl` (nur Struktur und Zählungen)

**Minimap:**
- `src/main/adapters/claude-data/{index,transcripts,started-sessions,transcript-lines,jsonl-reader,subagents,jobs,desktop-archive,settings}.ts`
- `src/main/adapters/claude-cli/index.ts`, `src/main/ports/{claude-data,claude-cli}.ts`
- `src/main/sessions/{index,activity,session-list,started-from,continuations}.ts`, `src/main/new-session.ts`, `electron-builder.yml`
- `.scratch/sessions/issues/42-session-baum-in-der-seitenleiste.md`, `.scratch/sessions/research/session-app/*.md`, `GLOSSARY.md`

**Doku (abgerufen 2026-12-08):**
- Agent SDK, Sessions: https://code.claude.com/docs/en/agent-sdk/sessions
- Agent SDK, TypeScript-Referenz: https://code.claude.com/docs/en/agent-sdk/typescript.md
- Sessions verwalten (CLI): https://code.claude.com/docs/en/sessions.md
- Agent View, `claude --bg`, `claude agents --json`: https://code.claude.com/docs/en/agent-view.md (die ersten 100 000 Zeichen)
- Hooks-Referenz: https://code.claude.com/docs/en/hooks.md (Notification, Stop, SessionEnd und HTTP-Hooks gelesen)
- Index: https://code.claude.com/docs/llms.txt
- Nur über den Index bekannt, nicht gelesen: https://code.claude.com/docs/en/agent-sdk/session-storage.md, https://code.claude.com/docs/en/cli-reference.md
