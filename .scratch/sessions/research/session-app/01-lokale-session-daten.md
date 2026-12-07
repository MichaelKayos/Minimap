# Recherche: Wie Claude Code Sessions und Subagents lokal speichert

Ticket: [01-lokale-session-daten](../../issues/01-lokale-session-daten.md)
Stand: 2026-11-28. Quellen: offizielle Doku unter code.claude.com (CLI, Agent SDK, Hooks, Agent View, Desktop, VS Code). Dazu ein **nur lesender** Blick in `~/.claude` auf diesem Mac (Claude Code CLI 2.1.326, Desktop-Engine 2.1.331). Aus den lokalen Dateien stehen hier nur Struktur und Feldnamen. Alle Beispielwerte sind erfunden.

Legende: **[DOK]** = offiziell dokumentiert. **[LOKAL]** = nur lokal beobachtet, undokumentiert, kann sich mit jedem Release ändern.

## Kurzfassung

- **Transkripte:** `~/.claude/projects/<kodierter-cwd>/<session-id>.jsonl`. Subagents liegen in `<session-id>/subagents/`. Unter Windows ist es `%USERPROFILE%\.claude\…`. Mit `CLAUDE_CONFIG_DIR` liegt alles unter dem dort angegebenen Ordner. **[DOK]**
- **Das JSONL-Format ist ausdrücklich intern** und ändert sich zwischen Versionen. Wer es direkt liest, muss damit rechnen, dass es bei jedem Release bricht. **[DOK]**
- **Liste und Metadaten auf dem unterstützten Weg:** Die Agent-SDK-Funktionen `listSessions({ dir })` und `getSessionInfo()` liefern `cwd`, `customTitle`, `summary`, `lastModified`, `createdAt` und `gitBranch`. Nicht enthalten sind Model und Subagent-Anzahl. **[DOK]**
- **Live-Status auf dem unterstützten Weg:** `claude agents --json [--all] [--cwd <pfad>]`. Liefert `pid`, `status` (`busy` / `waiting` / `idle`), `waitingFor` und `sessionId`. Laut Doku ist das „the supported way to read session state from outside Claude Code“. **[DOK]**
- **Ereignisgetrieben geht es mit Hooks** in `~/.claude/settings.json`: `SessionStart`, `Stop`, `Notification` (`idle_prompt`, `permission_prompt`), `SubagentStart` / `SubagentStop` und `SessionEnd`. **[DOK]**
- **Windows:** Die Pfade und Mechanismen sind dieselben. Es gibt zwei Unterschiede: Hooks laufen dort ohne Git Bash in PowerShell, und der Messaging-Socket ist eine Named Pipe statt eines Unix-Sockets. **[DOK]**

## 1. Ordnerstruktur

### Dokumentiert [DOK]

| Pfad unter `~/.claude/` | Inhalt |
|---|---|
| `projects/<project>/<session-id>.jsonl` | Transkript der Session: Nachrichten, Tool-Aufrufe, Tool-Ergebnisse und Request-Metadaten |
| `projects/<project>/<session-id>/subagents/` | Transkripte der Subagents, im gleichen Format. Sie werden zusammen mit der Eltern-Session gelöscht |
| `projects/<project>/<session-id>/tool-results/` | Große Tool-Ausgaben, die ausgelagert wurden |
| `projects/<project>/<session>.orphaned-…jsonl`, `…jsonl.superseded-…` | Beiseitegelegte alte Transkripte. Sie erscheinen nicht im Picker und sollten in der App **ignoriert** werden |
| `projects/<project>/memory/` | Auto-Memory. Das ist keine Session und sollte **ignoriert** werden |
| `sessions/` | „one small file per running session, used to detect concurrent sessions and crashes“. Die Datei wird beim Beenden der Session entfernt, Reste nach einem Absturz beim nächsten Start |
| `file-history/<session>/`, `session-env/`, `shell-snapshots/`, `tasks/` | Hilfsdaten pro Session |
| `history.jsonl` | Eingetippte Prompts mit Zeitstempel und Projektpfad |
| `jobs/<id>/state.json`, `daemon/roster.json` | State der Hintergrund-Sessions (Agent View). Laut Doku **keine stabile Schnittstelle** |

- **Kodierung von `<project>`:** Im absoluten cwd wird jedes Zeichen, das kein Buchstabe und keine Ziffer ist, durch `-` ersetzt. Aus `/Users/me/proj` wird so `-Users-me-proj`. Ist das Ergebnis länger als 200 Zeichen, wird es gekürzt und ein Hash angehängt.
  - Die Kodierung ist **nicht umkehrbar**, denn `-`, `.`, `_` und Leerzeichen werden alle zu `-`. Den echten cwd daher **immer aus den Daten lesen** (Feld `cwd`), nicht aus dem Ordnernamen.
- **Aufbewahrung:** Die Standardfrist ist `cleanupPeriodDays` = 30 Tage. Transkripte von Claude Desktop werden unbegrenzt behalten, außer `desktopSessionCleanupPeriodDays` ist gesetzt.
- **Speicherort ändern:** `CLAUDE_CONFIG_DIR` verlegt den ganzen Ordner. `CLAUDE_CODE_PROJECT_DIR_NAME` legt den Projektordnernamen selbst fest.
- **Nicht im Picker und nicht in `--continue`:** Sessions aus `claude -p`, aus dem Agent SDK und solche, die mit `/loop` beginnen. Die Dateien liegen trotzdem in `projects/`.

Quellen: https://code.claude.com/docs/en/claude-directory.md (Abschnitt „Application data“), https://code.claude.com/docs/en/sessions.md („Where transcripts are stored“), https://code.claude.com/docs/en/agent-view.md („Where state is stored“)

### Lokal beobachtet [LOKAL]

```
~/.claude/
  projects/-Users-alice-code-demo/
    1b2c…-uuid.jsonl                     # Haupt-Session
    1b2c…-uuid/
      custom-title.json                  # Schlüssel: customTitle, by, at
      subagents/
        agent-a0123456789abcdef.jsonl    # Transkript des Subagents
        agent-a0123456789abcdef.meta.json
  sessions/<pid>.json                    # eine Datei pro laufendem Prozess
  session-env/<session-id>/              # (leer beobachtet)
  file-history/<session-id>/
```

## 2. Dateiformat (JSONL)

**[DOK]** Jede Zeile ist ein JSON-Objekt. Es ist entweder eine Nachricht, ein Tool-Aufruf oder -Ergebnis, ein Request an das Modell oder ein Metadaten-Eintrag. Die Doku sagt dazu: „The entry format is internal to Claude Code and changes between versions“. Empfohlen werden stattdessen `/export`, die SDK-Funktionen oder Hooks. Quelle: https://code.claude.com/docs/en/sessions.md

**[LOKAL] Beobachtete Werte für `type`:**

- **Konversation:** `user`, `assistant`, `system` (Subtypes z. B. `turn_duration`, `local_command`, `stop_hook_summary`), `attachment`
- **Titel:** `custom-title` (`customTitle`), `ai-title` (`aiTitle`), `agent-name` (`agentName`)
- **Sonstige Metadaten:** `last-prompt` (`lastPrompt`, `leafUuid`), `permission-mode`, `mode`, `cost-state` (u. a. `modelUsage`, `totalCostUSD`, `startTime`), `session-owner`, `tools-used`, `queue-operation` (`operation`: `enqueue` / `dequeue`)
- **Interne Request-Protokollierung:** `file-history-snapshot`, `api-request`, `api-request-blob`, `api-request-shape`, `data-flow-records`

**[LOKAL] Gemeinsame Felder in `user`-, `assistant`-, `system`- und `attachment`-Zeilen:** `uuid`, `parentUuid`, `sessionId`, `timestamp` (ISO-8601), `cwd`, `gitBranch`, `version`, `entrypoint` (beobachtet: `cli`, `claude-desktop`), `isSidechain`, `userType`.

**[LOKAL] `assistant`-Zeilen** haben zusätzlich `requestedModel`, `effort` und `message` (mit `model`, `usage`, `stop_reason`, `content`).

Beispiel mit erfundenen Werten:

```json
{"type":"assistant","uuid":"…","parentUuid":"…","sessionId":"1b2c…","timestamp":"2026-01-01T10:00:00.000Z",
 "cwd":"/Users/alice/code/demo","gitBranch":"main","version":"2.1.300","entrypoint":"cli","isSidechain":false,
 "message":{"model":"claude-example-1","stop_reason":"end_turn","usage":{…},"content":[…]}}
```

## 3. Woran man die Felder erkennt

| Anzeige | Unterstützter Weg [DOK] | Direkt aus Dateien [LOKAL] |
|---|---|---|
| **Arbeitsordner (cwd)** | `SDKSessionInfo.cwd`. Mit `listSessions({ dir, includeWorktrees })` gezielt pro Ordner filtern. Hooks erhalten `cwd` | Feld `cwd` in jeder Nachrichtenzeile. Achtung: Es kann sich innerhalb einer Session ändern (Worktree, `/cd`). Für „liegt im Projektordner“ besser mehrere Zeilen prüfen oder die letzte nehmen |
| **Titel** | `customTitle` (Name aus `--name` / `/rename`, sonst KI-Titel), dazu `summary` als fertiger Anzeigetitel. Der Picker nimmt das erste Vorhandene aus: Name → KI-Titel → Summary → Prompt | Letzte Zeile mit `type:"custom-title"`, sonst `ai-title`, sonst `last-prompt` bzw. der erste `user`-Prompt. Bei Desktop-Sessions gibt es zusätzlich `<session>/custom-title.json` |
| **Model** | Nicht in `SDKSessionInfo`. Der Hook `SessionStart` liefert `model` (kann fehlen) | `message.model` bzw. `requestedModel` der letzten `assistant`-Zeile. Subagents: `model` in `*.meta.json` |
| **Letzte Aktivität** | `SDKSessionInfo.lastModified` (ms) und `createdAt` | Datei-mtime der `.jsonl` oder `timestamp` der letzten Zeile |
| **Subagent-Verknüpfung / -Anzahl** | Pfad `<session>/subagents/` ist dokumentiert. `SubagentStop` liefert `agent_id`, `agent_type` und `agent_transcript_path`. SDK-Nachrichten haben `parent_tool_use_id` / `parent_agent_id`. Eine eigene SDK-Funktion „Subagents auflisten“ gibt es **nicht** | Anzahl = Zahl der `agent-*.jsonl` in `subagents/`. `*.meta.json` enthält `agentType`, `description`, `model`, `toolUseId` (verweist auf den Agent-Tool-Aufruf im Eltern-Transkript) und `spawnDepth`. Zeilen im Subagent-Transkript haben `isSidechain:true`, `agentId` und dieselbe `sessionId` wie die Eltern-Session |

Quellen:
- SDK TypeScript: https://code.claude.com/docs/en/agent-sdk/typescript.md (`listSessions`, `getSessionInfo`, `SDKSessionInfo`)
- SDK Python: https://code.claude.com/docs/en/agent-sdk/python.md (`list_sessions`, `get_session_messages`)
- SDK-Sessions allgemein: https://code.claude.com/docs/en/agent-sdk/sessions.md
- Titel: https://code.claude.com/docs/en/sessions.md („Name your sessions“, „Use the session picker“)
- Hooks: https://code.claude.com/docs/en/hooks.md

## 4. Status erkennen: läuft / wartet auf Eingabe / beendet

### Option A: `claude agents --json` (offiziell empfohlen) [DOK]

- **Aufruf:** `claude agents --json` liefert „every live session“ plus Hintergrund-Sessions, die noch arbeiten oder blockiert sind. Mit `--all` kommen fertige Hintergrund-Sessions dazu, mit `--cwd <pfad>` wird auf einen Ordner gefiltert.
- **Felder:** `cwd`, `kind` (`interactive` / `background`), `startedAt`, solange der Prozess lebt auch `pid` und `status`. Dazu `waitingFor`, `sessionId` und `name`. Hintergrund-Sessions haben zusätzlich `id` und `state` (`working` / `blocked` / `done` / `failed` / `stopped`).
- **`status`:** `busy` = läuft, `waiting` = wartet auf dich, `idle` = Turn fertig.
- **`waitingFor`:** `permission prompt`, `input needed`, `sandbox request`, `worker request`, `dialog open`.
- **Abbildung auf die App:**
  - **läuft** = `status: busy`
  - **wartet auf Eingabe** = `status: waiting` (Grund in `waitingFor`)
  - **bereit / idle** = `status: idle`
  - **beendet** = Session-ID steht nicht in der Liste (kein Prozess), Transkript existiert aber
- **Einschränkungen:**
  - Agent View ist „research preview“.
  - Die Liste ist per `disableAgentView` bzw. `CLAUDE_CODE_DISABLE_AGENT_VIEW` abschaltbar. Was `--json` dann liefert, ist nicht dokumentiert.
  - Ältere CLI-Versionen kennen manche Flags nicht.
  - Die App muss pollen, d. h. die Liste regelmäßig neu abfragen.

Quelle: https://code.claude.com/docs/en/agent-view.md („List sessions as JSON“, „Read session state from a script“)

**[LOKAL] Test auf diesem Mac:** `claude agents --json --all` lieferte für eine laufende Desktop-Session die Schlüssel `cwd, kind, name, pid, sessionId, startedAt, status`. Werte waren `kind: interactive` und `status: busy`. Eine beendete CLI-Session erschien nicht.

### Option B: Hooks (ereignisgetrieben) [DOK]

In `~/.claude/settings.json` lassen sich Hooks eintragen, die z. B. eine kleine Statusdatei schreiben oder einen lokalen HTTP-Endpunkt der App aufrufen. Jeder Hook bekommt `session_id`, `transcript_path`, `cwd`, `hook_event_name` und `permission_mode`. In Subagents kommen `agent_id` und `agent_type` dazu.

| Ereignis | Bedeutung für die App |
|---|---|
| `SessionStart` | Session läuft. `source`: `startup` / `resume` / `clear` / `compact` / `fork`. Dazu `model` und `session_title` |
| `UserPromptSubmit` | Ein Turn beginnt, Status → läuft |
| `Stop` | Claude ist mit der Antwort fertig, Status → wartet auf nächsten Prompt |
| `Notification` | `notification_type` `permission_prompt` oder `elicitation_dialog` → wartet auf Freigabe/Antwort. `idle_prompt` → wartet auf Eingabe |
| `SubagentStart` / `SubagentStop` | Subagent-Zähler und Status. `SubagentStop` liefert `agent_transcript_path` |
| `SessionEnd` | Beendet. `reason`: `clear` / `resume` / `logout` / `prompt_input_exit` / `other` |

- **Nachteile:**
  - Die App müsste die User-Settings verändern. Das ist eine persistente Konfiguration und braucht die Zustimmung des Nutzers.
  - Ein Absturz löst kein `SessionEnd` aus. Deshalb trotzdem mit Prozess-Prüfung kombinieren.
  - `transcript_path` wird laut Doku asynchron geschrieben und kann hinterherhinken.
- **Geltungsbereich:** Laut Doku feuern die gleichen Events im Terminal, in IDE-Erweiterungen und in der Desktop-App.

Quelle: https://code.claude.com/docs/en/hooks.md

### Option C: Dateien und Prozesse selbst auswerten [teils DOK, Inhalt LOKAL]

- **`~/.claude/sessions/`:** Der Zweck ist dokumentiert: eine Datei pro laufender Session, beim Ende entfernt. Das Format ist **[LOKAL]**:
  - Dateiname `<pid>.json`
  - Felder `pid`, `sessionId`, `cwd`, `startedAt`, `procStart`, `version`, `kind`, `entrypoint`, `name`, `nameSource`, `status` (beobachtet: `busy`), `updatedAt`, `statusUpdatedAt` und `messagingSocketPath`
  - Das ist offenbar die Datenbasis von `claude agents --json`.
  - Prüfung „läuft noch?“: Prozess `pid` existiert und seine Startzeit passt zu `procStart`. Das schützt gegen wiederverwendete PIDs.
- **Dateiänderungen:** Die `.jsonl` wird laufend fortgeschrieben, also bedeutet „mtime vor wenigen Sekunden“, dass gerade etwas passiert. Das ist nur eine Heuristik. Daraus „wartet auf Eingabe“ abzuleiten, z. B. aus der letzten Zeile `stop_reason`, ist fragil und versionsabhängig.
- **Nebenläufigkeit:** Zwei Prozesse auf derselben Session schreiben in dasselbe Transkript, und es können Nachrichten verloren gehen. Die App sollte eine Session, die laut Status läuft, **nicht** zusätzlich per `--resume` öffnen. Wenn das doch nötig ist, `--fork-session` nutzen. Quelle: https://code.claude.com/docs/en/sessions.md („Branch a session“)

**Empfehlung (Entscheidung bei dir):**

1. **Liste aus den Transkripten bauen:** per SDK `listSessions({dir})` oder mit einem eigenen, toleranten Parser nur für wenige Felder.
2. **Live-Status per Polling** von `claude agents --json --cwd <projekt>` holen.
3. **Hooks nur optional** einsetzen, als Opt-in für sofortige Updates.

## 5. CLI vs. VS Code vs. Claude Desktop

- **[DOK] Desktop:** Desktop „runs the same underlying engine“. CLI, Desktop und VS Code führen jeweils eine **eigene Session-Liste**. Eine CLI-Session kann man mit `/desktop` oder `claude --desktop --resume <id>` nach Desktop holen. Quellen: https://code.claude.com/docs/en/desktop.md („Coming from the CLI?“), https://code.claude.com/docs/en/sessions.md
- **[DOK] Retention:** Desktop-Transkripte haben eine eigene Aufbewahrungsregel. Daraus folgt, dass sie im selben `projects/`-Baum liegen. Quelle: https://code.claude.com/docs/en/claude-directory.md
- **[DOK] VS Code:** Eigene „Session history“ im Panel, dazu eine Agent-Map für Subagents. Quelle: https://code.claude.com/docs/en/vs-code.md
- **[LOKAL] Gemeinsamer Ordner:** Desktop- und CLI-Sessions liegen im selben Ordner `~/.claude/projects/<project>/`. Unterscheidbar sind sie am Feld `entrypoint` (`claude-desktop` bzw. `cli`) in den Zeilen und in `sessions/<pid>.json`.
- **[LOKAL] Eigene Engine-Version:** Desktop bringt eine eigene Engine-Version mit (lokal 2.1.331), unabhängig von der installierten CLI (2.1.326). Das Format kann sich also je nach Quelle unterscheiden.
- **Hinweis für die App:** Sessions, die in Desktop laufen, per `claude --resume` im eigenen Terminal fortzusetzen, ist technisch möglich. Laut Doku setzt Desktop-Sessions aber eigentlich die Desktop-App fort, und parallel offene Prozesse kollidieren (siehe oben).

## 6. Windows

| Thema | Windows | Quelle |
|---|---|---|
| Basisordner | `%USERPROFILE%\.claude` (bzw. `CLAUDE_CONFIG_DIR`) **[DOK]** | https://code.claude.com/docs/en/claude-directory.md |
| Projektordner-Kodierung | Gleiche Regel („non-alphanumeric → `-`“), z. B. vermutlich `C--Users-alice-demo`. **Abgeleitet, nicht an einem Windows-Beispiel bestätigt.** Der Scratchpad-Ordner nutzt unter Windows dagegen einen 16-Zeichen-Hash. Das darf man nicht verwechseln | https://code.claude.com/docs/en/sessions.md, claude-directory.md („Session scratchpad directory“) |
| `claude agents` / Hintergrund-Sessions | Funktioniert unter Windows, die Doku nennt Windows-spezifische Fixes (`daemon.lock`, win32-input-mode) **[DOK]** | https://code.claude.com/docs/en/agent-view.md (Version history) |
| Messaging-Socket | Named Pipe statt Unix Domain Socket **[DOK]** | https://code.claude.com/docs/en/cross-session-messaging.md |
| Hooks | Ohne Git Bash laufen Command-Hooks in PowerShell (`"shell": "powershell"`). `.cmd`/`.bat`-Shims lassen sich im Exec-Form nicht direkt starten **[DOK]** | https://code.claude.com/docs/en/hooks.md |
| WSL | Desktop-Sessions in WSL laufen in der Linux-Distribution. Deren `~/.claude` liegt dann **im WSL-Dateisystem**, nicht unter `%USERPROFILE%` (Schlussfolgerung) | https://code.claude.com/docs/en/desktop-wsl.md |
| Prozess-Prüfung | PID plus Startzeit funktioniert auch unter Windows (z. B. über Node `process.kill(pid, 0)` bzw. die WinAPI). Das Format von `procStart` ist **[LOKAL]** und plattformabhängig (Feld `pidDomain`, lokal `darwin`) | – |

## Offene Punkte / Risiken

- Der JSONL-Inhalt ist intern. Ein eigener Parser sollte **nur wenige Felder** lesen, unbekannte `type`-Werte ignorieren und kaputte Zeilen überspringen, denn die letzte Zeile kann beim Schreiben halb fertig sein.
- `claude agents --json` setzt eine installierte CLI im `PATH` voraus. Desktop-Nutzer ohne CLI haben sie vielleicht nicht.
- Für Model und Subagent-Anzahl gibt es keinen dokumentierten Weg ohne Transkript-Parsing oder Hooks.
- Nicht geprüft: Verhalten von `claude agents --json` bei abgeschalteter Agent View und ein echter Windows-Rechner.
