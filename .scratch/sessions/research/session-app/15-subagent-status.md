# Recherche: Woran die App den Status eines Subagents erkennt

Ticket: [15-subagent-status](../../issues/08-subagent-status.md)
Stand: 2026-11-28. Quellen: offizielle Doku unter code.claude.com (Agent View, Subagents, Agent SDK TypeScript). Dazu ein **nur lesender** Blick in `~/.claude` auf diesem Mac (Claude Code CLI 2.1.326) und ein Aufruf von `claude agents --json --all` und `claude agents --help`. Aus den lokalen Dateien stehen hier nur Struktur und Feldnamen. Alle Beispielwerte sind erfunden.

Legende: **[DOK]** = offiziell dokumentiert. **[LOKAL]** = nur lokal beobachtet, undokumentiert, kann sich mit jedem Release ändern.

## Kurzfassung

- **`claude agents --json` listet keine Subagents.** Es gibt eine Zeile pro Session. Kein Feld zählt oder nennt Subagents. **[DOK]** Lokal bestätigt. **[LOKAL]**
- **Läuft oder fertig steht in `agent-*.meta.json`:** Fertige Subagents haben `"finished": true`. Laufende haben das Feld nicht. **[LOKAL]** Das ist der einfachste Weg, aber undokumentiert.
- **Zweite Quelle im Eltern-Transkript:** Beim Start steht dort ein `tool_result` mit `status: "async_launched"` (Hintergrund) oder `"completed"` (Vordergrund, fertig). Ein Hintergrund-Subagent meldet sein Ende später mit einer `<task-notification>` und einem `<status>`. **[DOK]** für die Werte, **[LOKAL]** für die Stelle im JSONL.
- **Unterscheidbare Status-Wörter:** sicher nur **läuft** und **fertig**. **Fehlgeschlagen** und **gestoppt** sind dokumentiert (`failed`, `stopped`), lokal aber nicht gesehen. **Wartet auf Freigabe** gibt es nur für die ganze Session, nicht pro Subagent.
- **Anzeigename:** `description` aus `meta.json` (kurze Aufgabe, z. B. „Tests prüfen“), dazu `agentType` (z. B. `Explore`). Ein eigener `name` existiert nur, wenn Claude ihn beim Agent-Aufruf vergibt. **[DOK]** Laut Doku steht er dann in `meta.json`. **[DOK]**
- **Alles hier ist intern.** Das JSONL-Format und `meta.json` sind nicht als Schnittstelle zugesagt. Ein dokumentierter Weg ohne Hooks existiert nur im Agent SDK, und der gilt nur für Sessions, die die App selbst startet. **[DOK]**

## 1. `claude agents --json`

- **Doku:** Subagents und Teammates, die eine Session startet, „aren't listed as separate rows“. Die Felder sind `cwd`, `kind`, `startedAt`, `id`, `state`, `pid`, `status`, `waitingFor`, `sessionId` und `name`. Keines davon betrifft Subagents. **[DOK]**
- **Lokal:** 10 Einträge, alle `kind: interactive`. Schlüssel: `cwd, kind, name, pid, sessionId, startedAt, status`. Auch die Session, in der gerade zwei Subagents liefen, erschien nur einmal. **[LOKAL]**
- **`claude agents --help`** nennt keine Option für Subagents. `--all` nimmt nur fertige Hintergrund-**Sessions** dazu. **[LOKAL]**
- **Folge:** `status: waiting` mit `waitingFor: permission prompt` sagt, dass die Session wartet. Welcher Subagent fragt, steht dort nicht. Die Doku sagt nur, dass das Terminal den fragenden Subagent nennt. **[DOK]**

Quelle: https://code.claude.com/docs/en/agent-view.md („List sessions as JSON“)

## 2. `agent-*.meta.json`

**[DOK]** Die Datei existiert unter `~/.claude/projects/{project}/{sessionId}/subagents/agent-{agentId}.meta.json`. Die Doku nennt sie, um zu einem Subagent-Namen die Agent-ID zu finden. Weitere Felder sind nicht dokumentiert.

**[LOKAL] Beobachtete Felder (6 Dateien):**

| Feld | Beispielwert (erfunden) | Nutzen für die App |
|---|---|---|
| `agentType` | `"general-purpose"` | Typ des Subagents, als Zusatz zum Namen |
| `description` | `"Tests prüfen"` | Kurzer Anzeigename |
| `model` | `"claude-example-1"` | Model (schon aus Ticket 01 bekannt) |
| `toolUseId` | `"toolu_01Abc…"` | Verweis auf den Agent-Aufruf im Eltern-Transkript |
| `spawnDepth` | `1` | Tiefe bei verschachtelten Subagents |
| `requestShape` | `"background"` | Hintergrund oder Vordergrund (nur `background` gesehen) |
| `finished` | `true` | **Fehlt, solange der Subagent läuft** |
| außerdem | `isBuiltIn`, `launchedWithDefaults`, `requestNonInteractive`, `modelNotNamed`, `pickedEffortModel` | für die App nicht nötig |

**[LOKAL] Beobachtung zu `finished`:**

- 4 fertige Subagents (Stunden alt): alle mit `finished: true`.
- 2 laufende Subagents (Datei vor Sekunden geändert): beide ohne `finished`.
- Die `meta.json` wird beim Ende neu geschrieben. Ein `change`-Ereignis von chokidar auf `*.meta.json` reicht also als Auslöser.
- Nicht gesehen: wie `meta.json` nach einem Fehler oder Abbruch aussieht. Ob dann auch `finished: true` steht oder ein anderes Feld, ist offen.

Daneben liegen lokal `agent-*.prefix.json` (nur bei fertigen gesehen). Der Zweck ist unbekannt. Die App sollte die Dateien ignorieren. **[LOKAL]**

## 3. Subagent-Transkript `agent-*.jsonl`

- **[DOK]** Gleiches Format wie das Haupt-Transkript, also intern und versionsabhängig.
- **[LOKAL]** Die letzte Zeile ist **kein** verlässliches Ende-Signal:
  - Bei fertigen Subagents war die letzte Zeile ein `user`-Eintrag (Tool-Ergebnis) mit dem Feld `toolEndsTurn`.
  - Bei laufenden war die letzte Zeile ein interner Eintrag wie `api-request` oder `data-flow-records`.
  - Ein `stop_reason` am Ende fehlt in beiden Fällen.
- **Brauchbar als Heuristik:** mtime der Datei. Eine Änderung vor wenigen Sekunden heißt „arbeitet gerade“. **[LOKAL]**

## 4. Eltern-Transkript `<session-id>.jsonl`

**[DOK] Werte (Agent SDK, `AgentOutput`):** Das Ergebnis des Agent-Tools hat `status` mit drei Werten:
- `completed`: Vordergrund-Subagent ist fertig. Enthält `agentId`, `agentType`, `totalDurationMs`, `totalToolUseCount`.
- `async_launched`: Subagent läuft im Hintergrund weiter. Enthält `agentId`, `description`, `outputFile`.
- `remote_launched`: an eine Cloud-Session abgegeben.

**[DOK] Ende eines Hintergrund-Subagents:** Er meldet sich mit einer Task-Notification. Ihr `status` ist `completed`, `failed` oder `stopped`. Bei einem API-Fehler wird der Subagent als `failed` markiert.

**[LOKAL] So sieht das im JSONL aus:**

1. `assistant`-Zeile mit `tool_use`, `name: "Agent"`, Eingaben `description`, `prompt`, `subagent_type`, evtl. `run_in_background`. Die `id` ist die `toolUseId` aus `meta.json`.
2. `user`-Zeile mit `tool_result` und dem Feld `toolUseResult`: `{ "status": "async_launched", "isAsync": true, "agentId": "a0123…", … }`.
3. Später `queue-operation` (`operation: "enqueue"`) und eine `attachment`-Zeile vom Typ `queued_command` mit `origin.kind: "task-notification"`. Der Text enthält XML-artige Tags: `<task-notification>`, `<task-id>`, `<tool-use-id>`, `<status>`, `<summary>`, `<result>`, `<usage>`.
4. Lokal gesehen: nur `<status>completed</status>` (4-mal), nur `async_launched` (6-mal).

**Abgleich:** Über `<tool-use-id>` bzw. `<task-id>` (= `agentId`) lässt sich die Notification dem Subagent zuordnen. Das ist aufwendiger als `meta.json` und hängt an einem Textformat, das für das Modell gedacht ist. Es taugt als Gegenprobe und für **failed/stopped**.

Quellen: https://code.claude.com/docs/en/agent-sdk/typescript.md (`AgentOutput`, `SDKTaskNotificationMessage`, `SDKTaskUpdatedMessage`), https://code.claude.com/docs/en/sub-agents.md

## 5. Agent SDK (nur für eigene Sessions) [DOK]

- `SDKTaskStartedMessage`, `SDKTaskProgressMessage`, `SDKTaskUpdatedMessage` (`patch.status`: `pending` / `running` / `completed` / `failed` / `killed`) und `SDKTaskNotificationMessage` (`completed` / `failed` / `stopped`).
- Das sind **Stream-Nachrichten eines `query()`-Aufrufs**. Die App sieht sie nur für Sessions, die sie selbst per SDK startet. Für fremde Sessions im Terminal oder in Desktop helfen sie nicht.
- `getSessionMessages()` liefert `parent_tool_use_id` und `parent_agent_id`, aber keinen Status pro Subagent.

## 6. Welche Status-Wörter die App zeigen kann

| Wort in der App | Quelle | Sicherheit |
|---|---|---|
| **läuft** | `meta.json` ohne `finished` **und** Eltern-Session lebt laut `claude agents --json` | gut **[LOKAL]** |
| **fertig** | `meta.json` mit `finished: true`, oder `toolUseResult.status: completed`, oder Notification `completed` | gut **[LOKAL]**, Werte **[DOK]** |
| **fehlgeschlagen** | Notification `<status>failed</status>` | Wert **[DOK]**, lokal nicht gesehen |
| **gestoppt** | Notification `<status>stopped</status>` | Wert **[DOK]**, lokal nicht gesehen |
| **abgebrochen / unbekannt** | `meta.json` ohne `finished`, aber Eltern-Session nicht mehr in `claude agents --json` | Ableitung (Absturz oder Session beendet) |
| ~~wartet auf Freigabe~~ | nur auf Session-Ebene (`waitingFor`) | **nicht pro Subagent** |

Empfehlung (Entscheidung bei dir): Für Version 1 nur **läuft** und **fertig** zeigen. Dazu **unbekannt**, wenn die Eltern-Session weg ist und `finished` fehlt. `fehlgeschlagen` / `gestoppt` erst einbauen, wenn das Format an einem echten Fall geprüft ist.

## 7. Anzeigename

- **`description`** [DOK als Pflichtfeld des Agent-Aufrufs, LOKAL in `meta.json`]: Kurzbeschreibung der Aufgabe, 3–5 Wörter. Das Terminal zeigt Aufrufe als `name(Beschreibung)`, z. B. `code-improver(Suggest code improvements)`. **[DOK]**
- **`agentType`** [LOKAL in `meta.json`]: entspricht `subagent_type` bzw. dem `name` aus der Agent-Definition, z. B. `Explore` oder `general-purpose`. **[DOK]** für die Bedeutung.
- **`name`** [DOK]: Nur wenn Claude beim Agent-Aufruf einen `name` mitgibt (laut Doku bei aktivierten Agent Teams). Laut Doku steht er dann in `meta.json`. Lokal nicht gesehen.
- **Vorschlag:** Anzeige `agentType · description`, bei vorhandenem `name` dieser zuerst.

## Offene Punkte / Risiken

- `finished` in `meta.json` ist undokumentiert. Es kann in einer neuen Version wegfallen oder umbenannt werden. Die App sollte dann auf die Notification im Eltern-Transkript zurückfallen.
- Nicht gesehen: Vordergrund-Subagents (`requestShape` ≠ `background`), fehlgeschlagene, gestoppte und fortgesetzte Subagents. Laut Doku zeigt ein fortgesetzter Subagent wieder „läuft“. Ob dann `finished` aus `meta.json` verschwindet, ist offen.
- Nur 6 Subagents aus 3 Sessions, alle mit CLI 2.1.326 bzw. Desktop. Kein Windows-Test.

## Quellenliste

- https://code.claude.com/docs/en/agent-view.md: „List sessions as JSON“, Subagents nicht als eigene Zeilen
- https://code.claude.com/docs/en/sub-agents.md: Transkript-Ort, `meta.json` für Namen, Hintergrund-Subagents, Task-Notification, `/tasks`, Status-Fälle (running, done, failed, stopped)
- https://code.claude.com/docs/en/agent-sdk/typescript.md: `AgentInput`, `AgentOutput`, `SDKTaskNotificationMessage`, `SDKTaskUpdatedMessage`, `SessionMessage.parent_tool_use_id`
- https://code.claude.com/docs/en/sessions.md: JSONL-Format ist intern (siehe [Recherche 01](01-lokale-session-daten.md))
- Lokal: `claude agents --json --all`, `claude agents --help` (CLI 2.1.326), Struktur von `~/.claude/projects/*/<session>/subagents/` und den Eltern-Transkripten
