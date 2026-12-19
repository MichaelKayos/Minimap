# Recherche: Quellen für Verbrauch und Kosten einer Session

Stand: 2026-12-19. Antwort auf Ticket [01](../issues/01-quellen-fuer-verbrauch-klaeren.md).
Geprüft unter **Linux** mit Claude Code **2.1.352** (installiert). Die Transkripte stammen aus den Versionen 2.1.337 bis 2.1.352. Windows kenne ich nur aus dem Vorbefund in Ticket 01 (2.1.345, 84 Transkripte). macOS ist **nicht geprüft**.

Vorgehen: Kleine Node-Skripte haben alle Dateien unter `~/.claude/projects/` zeilenweise gelesen, nur lesend: 21 Projektordner, 65 Transkripte von Sessions, 643 Subagenten-Transkripte, 14 Dateien `model-calls`, zusammen 1,2 GB. Ausgewertet sind nur Struktur und Zahlen; Ausschnitte zeigen keine Prompts, Inhalte oder Pfade. Dazu kamen `claude agents --json` (nur Feldnamen), `~/.claude.json`, `~/.claude/stats-cache.json` und `~/.claude/sessions/*.json`. Für *Fortsetzen* und *Abzweigen* habe ich eine eigene Wegwerf-Session im Scratchpad gestartet (`claude -p --model haiku`, viermal, zusammen 0,004 $), danach `--resume`, `--resume --fork-session` und `--continue`. Sessions des Nutzers wurden nicht angefasst.

Legende wie in `sessions/research/agent-sdk-integration.md`: **[DOK]** offiziell dokumentiert; **[LOKAL]** nur in den Daten beobachtet, undokumentiert und kann sich mit jedem Release ändern; **[VERSUCH]** im eigenen Versuch gesehen; **[ABGELEITET]** meine Schlussfolgerung.

## Kurzfassung

1. **Tokens je Antwort** stehen nur in `assistant`-Zeilen unter `message.usage`, im Transkript der Session und in `subagents/agent-*.jsonl`. Gezählt wird jede `message.id` einmal. Die Subagenten stehen **nicht** im Transkript der Session, also gibt es keine Doppelzählung, solange `toolUseResult.usage` ignoriert wird.
2. **`costUSD` als echter Betrag** steht nur in Zeilen `{"type":"cost-state"}` (108 von 110 Zeilen haben Modelle), sonst nur als Text in Werkzeug-Ergebnissen. Die Zahl „141 Transkripte“ aus der Sichtung zählte diesen Text mit.
3. **`cost-state` ist die vollständigere Summe.** Sie enthält Subagenten, Verdichtungen und Hintergrundaufrufe (vor allem Haiku), die in keinem Transkript als Antwort stehen. Über alle Sessions sind es +12 % Ausgabe-Tokens gegenüber der Summe der Transkripte. Geschrieben wird sie am Ende jedes Laufs, nicht laufend. Laufende und abgestürzte Sessions haben deshalb keine.
4. **Abzweigen (`--fork-session`) kopiert den Verlauf** mit denselben `message.id`s in eine neue Datei, und deren `cost-state` enthält die Kosten des Ursprungs. Fortsetzen (`--resume`, `--continue`) und Verdichten bleiben in derselben Datei; `/clear` beginnt eine neue Datei mit eigenem `cost-state` ab 0.
5. **Worktree-Sessions** liegen unter dem Projektordner des Worktrees. Betritt oder verlässt eine Session einen Worktree, **zieht ihr Transkript um** [DOK]. Zuordnen lässt sich eine Session über `cwd`, `worktree-state.worktreeSession.originalCwd` und `relocated.relocatedCwd`, nicht über den Ordnernamen allein.

## 1. Orte mit Verbrauch und Kosten

| Ort | Felder | Taugt für Minimap |
| - | - | - |
| `projects/<P>/<S>.jsonl`, Zeile `assistant` | `message.id`, `message.model`, `message.usage` (siehe unten), `requestedModel`, `effort`, `perTurnEffort`, `timestamp`, `version`, `cwd`, `entrypoint`, `requestId` | **ja**, Grundlage je Antwort und Tag |
| `projects/<P>/<S>/subagents/agent-<id>.jsonl` | gleiches Format, `isSidechain: true`, `agentId` | **ja**, zur Session addieren |
| `projects/<P>/<S>/subagents/agent-<id>.meta.json` | `agentType`, `model` (Alias), `pickedEffortModel`, `spawnDepth`, `requestShape`, `finished`, keine Tokens | nur Beschriftung |
| `projects/<P>/<S>.jsonl`, Zeile `cost-state` | `totalCostUSD`, `modelUsage.<Modell>.{inputTokens, outputTokens, thinkingTokens, cacheReadInputTokens, cacheCreationInputTokens, cacheCreationEphemeral5mInputTokens, cacheCreationEphemeral1hInputTokens, webSearchRequests, costUSD}`, `startTime`, `totalDuration`, `totalAPIDuration`, `totalAPIDurationWithoutRetries`, `totalToolDuration`, `totalLinesAdded`, `totalLinesRemoved`, `hasUnknownModelCost`, `sessionId`; **kein `timestamp`, kein `version`** | **ja**, gemeldete Kosten und Dauer |
| `projects/<P>/<S>/subagents/model-calls/calls.jsonl.record` | Verdichtungsaufrufe: Zeile `attachment.type: "model_call"`, `source: "compact"`, `sent.model`, dann `came.usage` (gleiches Format wie `message.usage`, ohne `message.id`) | optional [LOKAL]; 14 Dateien, 68 Aufrufe |
| `projects/<P>/<S>.jsonl`, Zeile `api-request` | `querySource` (`repl_main_thread`, `sdk`, `agent:builtin:<Typ>`, `agent:custom:<Name>`), `params.model`, `params.output_config.effort`, **keine Tokens** | nein (Zahl der Anfragen ≈ Zahl der `message.id`s: 8.681 zu 8.691 im Haupt-Thread, 33.428 zu 33.439 bei Subagenten) |
| `projects/<P>/<S>.jsonl`, Zeile `system`/`compact_boundary` | `compactMetadata.preTokens`, `postTokens`, `durationMs`, `trigger` | nein (Kontextgröße, kein Verbrauch) |
| Werkzeug-Ergebnis des Agent-Werkzeugs (`toolUseResult`) | synchron: `totalTokens`, `usage` (nur die **letzte** Antwort des Subagenten), `totalDurationMs`, `totalToolUseCount`; asynchron (624 von 625): nichts davon | **nein**, sonst doppelt |
| `~/.claude.json`, `projects[<Pfad>]` | `lastCost`, `lastDuration`, `lastAPIDuration`, `lastTotal*Tokens`, `lastModelUsage`, `lastSessionId` | nein, nur die letzte Session je Ordner (passt zum `cost-state` dieser Session: 743,12 $) |
| `~/.claude/stats-cache.json` | `dailyModelTokens`, `modelUsage.<Modell>.costUSD` (immer `0`), `lastComputedDate` (hier 2026-12-08, veraltet) | nein |
| `claude -p --output-format json` | `total_cost_usd`, `usage`, `modelUsage.<Modell>.{…, costUSD, provider: "firstParty", costBasis: "list", canonicalModel}`, `duration_ms`, `duration_api_ms` | nur für eigene `-p`-Läufe; der Wert zählt über `--resume` weiter [VERSUCH] |
| `claude agents --json` | `id`, `cwd`, `kind`, `startedAt`, `sessionId`, `name`, `state` | nein, keine Verbrauchsfelder |
| `~/.claude/sessions/<pid>.json` | Status, Version, keine Verbrauchsfelder | nein |

`message.usage` einer Antwort (2.1.348, Werte gekürzt):

```json
{"input_tokens": 2, "cache_creation_input_tokens": 24287, "cache_read_input_tokens": 19078,
 "output_tokens": 429, "output_tokens_details": {"thinking_tokens": 104},
 "server_tool_use": {"web_search_requests": 0, "web_fetch_requests": 0},
 "service_tier": "standard", "cache_creation": {"ephemeral_1h_input_tokens": 24287, "ephemeral_5m_input_tokens": 0},
 "inference_geo": "global", "iterations": [{"input_tokens": 2, "output_tokens": 429, "…": "…", "type": "message"}],
 "speed": "standard", "fallback_credit": null}
```

- `thinking_tokens` sind in `output_tokens` enthalten (Versuch: 21 Ausgabe, davon 17 Denken). Nicht addieren.
- `service_tier` = `standard`, `speed` = `standard` und `inference_geo` = `global` in **allen** 74.928 Zeilen; `fallback_credit` immer `null`. Fast Mode, Batch oder ein anderer Ort kamen nicht vor.
- 29 Zeilen mit `message.model: "<synthetic>"` (von Claude Code erzeugte Meldungen) haben weder `effort` noch `iterations`; überspringen.

## 2. `costUSD`

- Als Zahl steht `costUSD` im Transkript nur unter `cost-state.modelUsage.<Modell>.costUSD` (108 Treffer; 2 der 110 Zeilen haben leere `modelUsage`). Gesehen in allen Versionen von 2.1.337 bis 2.1.352.
- Alle übrigen Treffer sind **Text** in Werkzeug-Eingaben und -Ergebnissen (`toolUseResult.stdout`, `message.content[].content`, `input.command` u. a., 28 Treffer). Das sind Sessions, die selbst über `costUSD` gesprochen oder gegrept haben. Wer nach der Zeichenkette sucht, zählt sie mit; das erklärt die 141 Transkripte der Sichtung [ABGELEITET].
- Der Betrag ist von Claude Code nach **Listenpreis** berechnet, auch bei Anmeldung mit Abo (`credential: "login"`); der `-p`-Ausgabe steht dazu `costBasis: "list"`. „Gemeldet“ heißt also: von Claude Code geschätzt, nicht abgerechnet.
- Außerhalb der Transkripte: `stats-cache.json` (immer 0) und `~/.claude.json` (`lastCost`, nur letzte Session).

## 3. `cost-state`

**Wann geschrieben.** Am Ende jedes Laufs des Prozesses, als Teil eines Blocks von Metadaten-Zeilen ohne Zeitstempel (`last-prompt`, `ai-title`, `mode`, `session-owner`, `atis-latch`, `api-request-route`, `data-flow-records`, `cost-state`). Belege:

- In 59 von 62 Transkripten mit `cost-state` ist eine `cost-state` die letzte Zeile der Datei. Vorgänger: 71× `api-request-route`, 10× `system:away_summary`, 9× `data-flow-records`; Nachfolger: 25× `last-prompt`, 12× `tools-used`.
- Beim Fortsetzen hängt Claude Code den Block erneut an, mit denselben Werten (Beispiel: `cost-state` in Zeile 7140 und 7146, beide 146,38 $, danach `tools-used`, `derived-from`, und die Session geht weiter).
- `-p`-Lauf: eine `cost-state` je Aufruf [VERSUCH].
- **Nicht** bei Verdichten: nach keinem der 17 `/compact` und keiner automatischen Verdichtung folgt eine. `/clear` beendet die alte Session (dort steht danach die letzte `cost-state`) und beginnt eine neue Datei.
- `/cost` kam in den Daten nicht vor; ob es eine Zeile schreibt, ist ungeprüft. Für Minimap ist es egal, weil die letzte Zeile gilt.

Zahl je Transkript: 0 (3×), 1 (30×), 2 (26×), 3 (2×), 4, 5, >5 (je 1–2×). Die Werte fallen nie (48 Paare aufeinanderfolgender Zeilen geprüft, 0 Rückgänge). `sessionId` stimmt immer mit dem Dateinamen überein.

**Subagenten sind enthalten.** Vergleich der letzten `cost-state` mit der Summe der Antworten (je `message.id` einmal), Ausgabe-Tokens:

| Session | Modell | Haupt | Subagenten | `cost-state` |
| - | - | - | - | - |
| 113470fe (30 Subagenten) | opus | 215.502 | 1.192.208 | 1.421.651 |
| 113470fe | sonnet | 0 | 10.316 | 10.316 |
| 170f9057 (43 Subagenten) | sonnet | 0 | 435.075 | 435.075 |
| 170f9057 | haiku | 0 | 0 | 188.266 |

Über alle 62 Sessions: `cost-state` 26,4 Mio. Ausgabe-Tokens, Transkripte 23,6 Mio. (×1,12); Cache lesen ×1,03. Der Rest stammt aus:

- **Verdichtungen**: stehen nur in `subagents/model-calls/calls.jsonl.record`. Beispiel `d4e807e1`: Überschuss Opus-Ausgabe 60.837, Verdichtungen 60.835.
- **Hintergrundaufrufe**, meist Haiku (Titel, Zusammenfassungen u. a.), in keinem Transkript: 39 Modell-Einträge mit zusammen 1,17 Mio. Ausgabe-Tokens stehen nur in `cost-state`.
- Kleine Abweichungen in beide Richtungen (eine Session: −697 Ausgabe-Tokens bei Opus), Ursache unbekannt.

**Dauer.** `startTime` bleibt über Fortsetzen gleich (alle 62 Sessions; Versuch: drei Läufe, ein `startTime`). `totalDuration` und `totalAPIDuration` zählen weiter. Beispiele:

- 255f3ef4: Laufzeit 1,19 h, Spanne der Zeitstempel 14,24 h (geschlossene Zeit zählt nicht).
- 390a833c: Laufzeit 23,8 h, Spanne 15,3 h (offen, aber ohne Nachricht, zählt mit).
- 19bed1f3: Modellzeit 1,29 h, größer als die Laufzeit von 0,62 h. Parallele Subagenten werden addiert.

Die Modellzeit kann also größer sein als die Laufzeit. Die Anzeige darf das nicht als Fehler behandeln.

**Version.** Vorhanden in allen geprüften Versionen 2.1.337 bis 2.1.352 (Linux) und 2.1.345 (Windows). Ältere Transkripte gibt es auf diesem Rechner nicht (erste Session 2026-12-06), daher ist offen, seit wann es die Zeile gibt.

**Transkripte ohne `cost-state`** (3 von 65): zwei Sessions laufen gerade (`claude agents --json`: `busy`); eine (2.1.339, 18.613 Zeilen) endet mitten in `data-flow-records`, ohne Metadaten-Block, also ohne geordnetes Ende (Absturz, Abbruch oder Herunterfahren) [ABGELEITET]. Es liegt also nicht an der Version oder an kurzen Sessions. Für die 5 von 84 unter Windows ist das zu vermuten, aber ungeprüft.

## 4. Provider, Modell, Effort

- `api-request-route` (4.558 Zeilen) hat nur `type`, `provider`, `credential` und `sessionId`. Sie steht im Metadaten-Block, gilt also für die Session, nicht für eine Antwort. Gesehen: `provider` = `anthropic` (4.558), `credential` = `login` (4.558). Unter Windows zusätzlich `credential: "none"` (Vorbefund). Werte für Bedrock, Vertex, Foundry und API-Schlüssel sind **nicht beobachtet**. Die `-p`-Ausgabe nennt den Provider anders: `provider: "firstParty"`.
- `requestedModel` vs. `message.model`: 74.928 Zeilen, **0 Abweichungen**. Ein Ersatzmodell kam nicht vor. `fallback_credit` ist immer `null`. Dazu gibt es `advisorModel`, bisher gleich dem Hauptmodell.
- `effort`: `medium` 72.870, `high` 2.036, `low` 22, fehlt 29 (`<synthetic>`). `perTurnEffort` war in jeder Zeile gleich `effort`. `xhigh` oder `max` kamen nicht vor. Effort steht auch in `api-request.params.output_config.effort`.
- Modelle: `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-fable-5-2`, ohne Datum-Endung.
- **Gemini:** `~/.gemini/` gibt es auf diesem Rechner nicht, Antigravity (`agy`) ist nicht installiert; **ungeprüft**. Minimaps Leser (`src/main/adapters/gemini-provider/transcript.ts`) liest `~/.gemini/antigravity-cli/brain/<id>/.system_generated/logs/transcript.jsonl`. Das Schema kennt dort `model` je Schritt (Fixture: `gemini-4-neon-high`, Effort steckt im Modellnamen), aber keine Tokens. Tokens kommen nur live aus `agy --output-format stream-json` (`usage.input_tokens`, `output_tokens`; `turn-output.ts`) und werden nicht gespeichert. Bis jemand echte Dateien prüft: Gemini-Sessions zeigen „keine Verbrauchsdaten“.

## 5. Schlüssel gegen Doppelzählung

- **Innerhalb einer Datei:** 74.957 Zeilen mit `usage`, 42.104 verschiedene `message.id`s. 32.853 Zeilen wiederholen eine `message.id`, **alle mit identischer `usage`** (0 Abweichungen). Die erste Zeile einer `message.id` genügt.
- **Zwischen Dateien (echte Daten):** keine `message.id` steht in zwei Dateien. Das gilt auch zwischen Session und Subagenten und über 22 `/clear`, 13 `launch`, 13 `subprocess` und 24 Verdichtungen (`derived-from.via`).
- **Fortsetzen** (`--resume`, `--continue`): schreibt in **dieselbe Datei** weiter, keine Kopie [VERSUCH]. `--continue` nimmt die zuletzt benutzte Session des Ordners, im Versuch also die abgezweigte.
- **Abzweigen** (`--resume <id> --fork-session`): neue Datei mit neuer Session-ID. Sie **kopiert den bisherigen Verlauf**, mit gleichen `uuid`, `message.id`, `timestamp` und `usage`, aber umgeschriebenem `sessionId`. Jede kopierte `assistant`-Zeile trägt zusätzlich `requestSessionId` = ID der Ursprungs-Session; neue Antworten tragen das Feld nicht. Die `cost-state` der Abzweigung **enthält die Kosten des Ursprungs**: Ursprung 0,00349 $, Abzweigung nach einer weiteren Antwort 0,00377 $, gleicher `startTime` [VERSUCH]. Am Anfang steht `derived-from` mit `via: "fork"`.
- **Regel:** Tokens je `message.id` einmal zählen, global über alle Dateien der Umgebung, oder Zeilen mit `requestSessionId ≠ sessionId` überspringen; beides zusammen ist am sichersten. Für die gemeldeten Kosten einer Abzweigung die letzte `cost-state` des Ursprungs abziehen, wenn der Ursprung bekannt ist, sonst den Betrag als „enthält Ursprung“ kennzeichnen.
- **`usage.iterations`**: immer ein Element (74.917×) mit `type: "message"` und denselben Zahlen wie die Hauptwerte. Gemeint sind wohl die Teilschritte einer Antwort, wenn die API serverseitig mehrere Durchläufe macht (Server-Werkzeuge, Kontext-Verwaltung) [ABGELEITET]. Die Hauptwerte sind die Summe; `iterations` nicht zusätzlich zählen.

## 6. Subagenten im Transkript der Session?

Nein. Die Antworten der Subagenten stehen nur in `subagents/agent-*.jsonl`; keine ihrer 33.439 `message.id`s kommt im Transkript der Session vor, und es gibt keine `progress`-Zeilen mit `usage`. Im Transkript der Session steht nur das Ergebnis des Agent-Werkzeugs. Bei synchronen Aufrufen enthält es `totalTokens` und `usage`, das ist aber die letzte Antwort des Subagenten (Beispiel: `output_tokens` 1.228), nicht seine Summe. Dieses Feld nicht lesen; dann ist Session + Subagenten doppelungsfrei. `cost-state` enthält die Subagenten schon, also sie dort nicht noch einmal addieren.

## 7. Löschen und Worktrees

**`cleanupPeriodDays`** [DOK, https://code.claude.com/docs/en/claude-directory#cleaned-up-automatically]: Claude Code löscht Dateien, die älter sind als `cleanupPeriodDays`: das Transkript, `<S>.orphaned-*.jsonl`, `<S>.jsonl.superseded-*` und `<S>/subagents/`, das letzte „removed with the parent session transcript when it ages out“. Vorgabe 30 Tage, Minimum 1; `0` ist ein Validierungsfehler. Ausnahmen:

- Transkripte aus Claude Desktop und Cowork bleiben beliebig lange, wenn nicht `desktopSessionCleanupPeriodDays` gesetzt ist (ab 2.1.248).
- `--bare` überspringt die Bereinigung.
- Ist die Aufbewahrungszeit unklar, etwa bei kaputten Einstellungen, pausiert sie.

`stats-cache.json` und `history.jsonl` bleiben. Auf diesem Rechner ist `cleanupPeriodDays` nicht gesetzt (also 30), die letzte Bereinigung war `.last-cleanup` = 2026-12-18. Der Schlüssel kann auch in Projekt- und Managed-Einstellungen stehen (Scope „Any file“, https://code.claude.com/docs/en/settings-reference). Ob das Alter an `mtime` hängt, steht nicht in der Doku. Minimap sollte also nicht selbst ausrechnen, wann eine Datei fällig wird, sondern das Verschwinden bemerken.

**Worktrees** [DOK, https://code.claude.com/docs/en/worktrees#transcript-location]: „When Claude enters or exits a worktree that Claude Code created with git, the transcript follows. Claude Code records the session under the session's new working directory.“ Die Datei zieht also von `-home-…-Minimap` nach `-home-…-Minimap--claude-worktrees-<name>` um und beim Verlassen zurück. Beobachtet [LOKAL]:

- **Ordnername:** jedes Zeichen außer `A–Z a–z 0–9` wird zu `-`. Aus `…/Minimap/.claude/worktrees/x` wird `-…-Minimap--claude-worktrees-x`, aus `…/Minimap.worktrees/session-5704` wird `-…-Minimap-worktrees-session-5704`. Die Umwandlung lässt sich nicht umkehren.
- **`cwd`** steht auf fast jeder Zeile. In Worktree-Ordnern beginnen Sessions oft mit `cwd` = Hauptordner (vor dem Betreten) und wechseln dann. Unterordner kommen vor.
- **`worktree-state`**: `worktreeSession.{originalCwd, worktreePath, worktreeName, worktreeBranch, originalBranch, enteredExisting}`; `null` beim Verlassen. In allen 6 Ordnern unter `.claude/worktrees/` vorhanden, mit `originalCwd` = Hauptordner.
- **`relocated`**: `relocatedCwd` nennt den Ort, an den das Transkript zog. In 11 von 11 Transkripten passt der letzte Wert zum Ordner, in dem die Datei liegt.
- Worktrees außerhalb des Repos (`Minimap.worktrees/session-*`, von Minimap selbst angelegt) haben **kein** `worktree-state`. Hier hilft nur `cwd` und Git (`git worktree list` der Umgebung, oder `git rev-parse --git-common-dir` im `cwd`, solange der Worktree existiert).
- Keine Session-ID lag in zwei Ordnern zugleich; keine `orphaned`- oder `superseded`-Dateien vorhanden.

**Regel:**

- Eine Session gehört zur Umgebung, wenn ein `cwd` ihrer Zeilen in der Umgebung oder in einem ihrer Git-Worktrees liegt, oder wenn `worktree-state.worktreeSession.originalCwd` in der Umgebung liegt. Das zweite gilt auch, wenn der Worktree schon gelöscht ist.
- Gesucht wird in allen Projektordnern, deren Name mit dem kodierten Pfad der Umgebung beginnt, und in den Ordnern der Worktrees aus `git worktree list`.
- Schlüssel ist die Session-ID, nicht der Pfad: Eine Datei kann umziehen.
- Das SDK bietet dafür `listSessions({ dir, includeWorktrees: true })` [DOK, siehe `agent-sdk-integration.md`].

## Offen

- Werte von `provider` und `credential` bei Bedrock, Vertex, Foundry und API-Schlüssel. Ebenso, ob `requestedModel` bei einem Ersatzmodell abweicht. Beides braucht einen Rechner mit diesem Zugang.
- Gemini/Antigravity-Dateien an echten Daten.
- Seit welcher Version es `cost-state` gibt (vor 2.1.337) und ob `/cost` eine Zeile schreibt.
- Windows-Ergebnis: ob die 5 von 84 Transkripte ohne `cost-state` ebenfalls laufende oder abgebrochene Sessions sind. macOS ganz.
