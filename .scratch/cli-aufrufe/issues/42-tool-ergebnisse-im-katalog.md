---
stage: verify
---

# 42: Werkzeugergebnisse im Katalog

**What to build:** Jeder Wortlaut, den Minimap selbst einem Modell als Werkzeugergebnis oder Antwort auf einen Werkzeugaufruf schreibt, steht für alle unterstützten Anbieter im Katalog der Prompttexte (ADR 0046), in de und en, überschreibbar und zurücksetzbar wie die übrigen Texte. Protokollwerte (Enums, JSON-Schlüssel, Gründe als Wort) bleiben fest. Auftrag des Nutzers (2026-12-21): „we must have tool-results from all supported providers readily available in the catalog“.

**Type:** task

**Blocked by:** 15

**Status:** ready-for-agent

## Inventar (Stand 2026-12-21, `feature/cli-aufrufe` c2eee2587)

Klassen: **Katalog** = freier Wortlaut an ein Modell, im Hauptprozess gebaut, von nichts geparst; **fest** = Protokollwert, Enum, JSON-Schlüssel, Grund als Wort oder Marke, oder gebaut in einem Kindprozess über stdio ohne Dienst der Prompts, Abweichungen und Sprache der App; **UI** = Text des UI-Katalogs (`src/shared/i18n/`), nicht hier.

| Stelle | Anbieter | Text | Klasse | Kennung |
|---|---|---|---|---|
| `adapters/ollama/run.ts:60` | Ollama | `The user declined this change. Do not retry it unless asked.` | Katalog | `ollama.result.declined` |
| `adapters/ollama/run.ts:61` | Ollama | `Not run: the step limit of this run was reached.` | Katalog | `ollama.result.step-limit` |
| `adapters/ollama/run.ts:62` | Ollama | `Not run: the user interrupted the run.` | Katalog | `ollama.result.interrupted` |
| `adapters/ollama/run.ts:63` | Ollama | `Not run: the reply broke off before the run could call this tool.` | Katalog | `ollama.result.broken-off` |
| `adapters/ollama/run.ts:64` | Ollama | `Not run: the context is full.` | Katalog | `ollama.result.context-full` |
| `adapters/ollama/run.ts:65` | Ollama | `Not applied: the user interrupted the run before deciding. Ask before retrying it.` | Katalog | `ollama.result.approval-interrupted` |
| `adapters/ollama/run.ts:66` | Ollama | `Error: this call cannot be approved in this session.` | Katalog | `ollama.result.not-approvable` |
| `shared/local-agent/tools.ts:156` | Ollama | `Error: <Satz>` (Rahmen jedes Grunds) | Katalog | `ollama.result.error` (`{{message}}`) |
| `shared/local-agent/tools.ts:126-151` | Ollama | 26 Sätze je `ToolReason` (`missing` … `invalid-reply`) | Katalog | `ollama.result.reason.<grund>` |
| `main/local-agent/text.ts:26` | Ollama | `(empty file)` | Katalog | `ollama.result.empty-file` |
| `main/local-agent/text.ts:31-32` | Ollama | `(lines a-b of n; read on with offset=k)` | Katalog | `ollama.result.lines-of` |
| `main/local-agent/text.ts:31-32` | Ollama | `(lines a-b; more follow; read on with offset=k)` | Katalog | `ollama.result.lines-more` |
| `main/local-agent/read-tools.ts:60` | Ollama | `(n more entries not shown)` | Katalog | `ollama.result.more-entries` |
| `main/local-agent/read-tools.ts:61` | Ollama | `(empty folder)` | Katalog | `ollama.result.empty-folder` |
| `main/local-agent/read-tools.ts:136` | Ollama | `No matches.` | Katalog | `ollama.result.no-matches` |
| `main/local-agent/read-tools.ts:138` | Ollama | `(stopped after 50 matches; narrow the pattern or path)` | Katalog | `ollama.result.stopped` |
| `main/local-agent/write-tools.ts:28` | Ollama | `Edited <pfad>.` | Katalog | `ollama.result.edited` |
| `main/local-agent/write-tools.ts:47` | Ollama | `Created <pfad>.` | Katalog | `ollama.result.created` |
| `adapters/claude-native/decisions.ts:183` | Claude Code | `Permission denied` (`message` der Ablehnung im `control_response`) | Katalog | `claude.result.denied` |
| `main/local-agent/text.ts:18` | Ollama | `…` am Ende einer gekürzten Zeile | fest (Marke) | – |
| `main/local-agent/minimap-tools.ts:36-41` | Ollama | `refused: <grund>` und JSON der Werkzeuge „extensions“, Studio, Mail | fest (Form wie über stdio, Grund als Wort, JSON) | – |
| `adapters/mcp-client/reply.ts:52-59` | Ollama | `[truncated]`, `[resource: …]`, `[link: …]`, `[<typ>: <mime>]` | fest (Marken für fremden Inhalt; Typnamen von MCP, kein Satz) | – |
| `adapters/codex/approvals.ts:83,95` | Codex | `decision: accept / decline` | fest (Enum des App-Servers) | – |
| `adapters/codex/mail-tools.ts:50-53` | Codex | `contentItems` mit JSON oder Grund, `errorMessage: 'failed'` | fest (JSON, Grund als Wort) | – |
| `adapters/codex/rpc.ts:69` | Codex | `Unsupported` (JSON-RPC-Fehler −32601) | fest (Protokoll) | – |
| `sessions/mail-grants.ts:101-131` | Codex, Ollama | Ergebnisse `minimap_sessions`/`_status`/`_send` als JSON | fest (JSON) | – |
| `adapters/gemini-provider/*` | agy | – (Minimap beantwortet keinen Werkzeugaufruf von `agy`) | – | – |
| `adapters/claude-provider/*` | Claude Code (Turns, `--bg`) | – (keine Antwort auf Werkzeugaufrufe) | – | – |
| `shared/agent-api/mcp-face.ts:100`, `adapters/mcp-http/http-host.ts:115` | alle (Server `minimap`) | `refused: <grund>`, `reply-too-large`, JSON-Ergebnis | fest (Protokoll; auch im Kindprozess `agent-api-stdio`) | – |
| `agent-api/view/handlers.ts:66` | alle (Server `minimap`) | Text von `view.show` aus `viewText` | UI (dieselbe Fassung wie das Zitat im Composer, `sidebar.pageContext`) | – |
| `adapters/inbox-stdio/reply.ts:30`, `summary.ts` | alle (Inbox-MCP, `read_thread`, `send_message` …) | Grund als Wort, Auszug der Protokollfelder, `OK`, `**n**` | fest (Protokollfelder; gebaut auch im Kindprozess über stdio) | – |
| `agent-inbox/mcp.ts`, `mcp-read.ts`, `mcp-write.ts` | alle (Inbox-MCP) | Werte und Gründe (`unavailable`, `unauthorized` …) | fest (Gründe, JSON) | – |
| `shared/mcp/stdio-server.ts:40-48`, `adapters/extension-tools/http-server.ts:29-39` | alle (Werkzeugsatz „extensions“) | `refused: <grund>`, JSON | fest (Protokoll, Kindprozess) | – |
| `adapters/work-context-mcp/server-run.ts:48-56` | alle (Arbeitskontexte) | JSON von Wert oder Grund | fest (JSON, Kindprozess) | – |
| `studio/tool-gateway.ts`, `shared/studio/studio-mcp.ts` | Claude, agy, Ollama (`report_result`) | JSON von Wert oder Grund | fest (JSON) | – |

Zählung: Katalog 43 (Ollama 42, Claude Code 1); fest 13 Zeilen (Ollama 3, Codex 3, Codex und Ollama gemeinsam 1, alle Anbieter über Minimaps MCP-Server 6); UI 1; Codex und agy haben keinen freien Wortlaut in Werkzeugergebnissen.

Nicht Teil dieses Tickets (keine Ergebnisse): die Beschreibungen der Werkzeuge und ihrer Parameter (`ownToolDescriptions` und `ownToolInputs` 5 + 10, `mailToolDescriptions` 3, `inboxMcpTools` 14, Werkzeugsatz „extensions“, `report_result`).

## Abnahmekriterien

- [x] Jeder Text der Klasse „Katalog“ steht unter seiner Kennung in de und en im Katalog; Werte (Pfad, Zahlen, Satz eines Grunds) kommen über Platzhalter in einem Durchgang (`fillPlaceholders`), ein `{{…}}` oder `$&` in einem Pfad bleibt stehen; Namen von Werkzeugparametern, die das Modell wörtlich braucht (`offset`, `old`, `new`, `edit_file`), sind gesperrt.
  - Prüfung: standard · `catalogue.test.ts` je Kennung, Test der Platzhalter · manual
  - Beleg: test · tool-results.test.ts (Pfad mit {{…}} und $& bleibt), catalogue.test.ts (gesperrte Parameter) · 7d8ee0892
- [x] Englisch Byte für Byte wie die Aufzeichnung aus dem Code vor dem Umzug (`fixtures/prompts/tool-results/*.en.json`), Deutsch neu aufgezeichnet; eine Abweichung des Nutzers wirkt im nächsten Werkzeugergebnis.
  - Prüfung: standard · `recordings/tool-results.test.ts` · manual
  - Beleg: test · recordings/tool-results.test.ts: en gleich der Aufzeichnung vor dem Umzug, de neu, Abweichung wirkt · 7d8ee0892
- [x] Die Sprache folgt der App, je Aufruf gefragt: Schleife von Ollama über `ConversationDeps.promptText`, Claude über `LoggedParts.promptText`; ohne Dienst die englischen Vorgaben.
  - Prüfung: standard · `loop.test.ts`, `decisions.test.ts` grün · manual
  - Beleg: test · host-parts.test.ts, recordings/tool-results.test.ts je Sprache; Rückfall catalogueTexts('en') · 7d8ee0892
- [x] Die neuen Kennungen stehen in `prompts.texts` wie die übrigen Texte (Liste der Einstellungen, Ticket 25).
  - Prüfung: standard · `prompts.test.ts` · manual
  - Beleg: test · prompts.test.ts: neue Kennungen in prompts.texts, überschreibbar · 7d8ee0892
- [x] In `run.ts`, `tools.ts`, `text.ts`, `read-tools.ts`, `write-tools.ts` und `decisions.ts` steht kein freier Wortlaut für ein Modell mehr.
  - Prüfung: review · Suche im Code · manual
  - Beleg: befehl · Suche in run.ts, tools.ts, text.ts, read-tools.ts, write-tools.ts, decisions.ts: nur Kennungen, in tools.ts nur Beschreibungen der Werkzeuge · 7d8ee0892

## Comments
- 2026-12-21 (Umsetzung, Writer): 43 Texte in de und en im Katalog (`ollama.result.*` 42, `claude.result.denied`); Gründe über `ollama.result.error` mit `{{message}}`, die Kennung je Grund vom Typ `ToolReason` abgeleitet; Sprache der Schleife über `RunSetup.text` und `ToolContext.text`, Claude über `LoggedParts.promptText` → `composeProviders` → `native.claude` → `decisions`, ohne Änderung an `compose.ts`; en gleich den Aufzeichnungen aus dem Code vor dem Umzug (`fixtures/prompts/tool-results/*.en.*`), de neu; Codex und `agy` haben keinen freien Wortlaut in Werkzeugergebnissen, die MCP-Server über stdio bleiben fest (Kindprozesse ohne Dienst der Prompts).
- 2026-12-21 (Umsetzung, Writer): auf 1fee5aac5 nachgezogen (Konflikte nur in den Importen von `claude-native/index.ts` und `app-parts.ts`); `check:fast -- 1fee5aac5`: Typen und oxlint bestanden, Vitest 14 669 grün, 1 Lastflake (`workflows/monitor/coordinator.test.ts`, Zeitlimit 5 s) allein grün; `quality:change` Exit 0, kein neuer Befund.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in 8abcf4407, 7539aa718, db425267b, 8edb87575. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 5 von 5; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Von Hand prüfen: `ollama.result.declined` in den Einstellungen ändern und eine Änderung im Ollama-Chat ablehnen.
