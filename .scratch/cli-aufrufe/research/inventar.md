# Inventar: Wie Minimap die Agenten-CLIs aufruft (Stand 2026-12-21)

> **Stand vor der Migration.** Dieses Inventar hält fest, wie Minimap die Agenten-CLIs vor `cli-aufrufe/02` aufrief (Branch `feature/agenten-zugriff`, 21. Dezember 2026). Seitdem steht jeder Aufrufweg im Katalog `src/shared/cli-calls/` (ADR 0045); den heutigen Stand zeigen der Katalog und `fixtures/cli-aufrufe/`, nicht diese Datei. Sie bleibt als Beleg dessen, was die Aufzeichnungen übernommen haben.

Erhoben read-only im Branch `feature/agenten-zugriff` (vor dem Entfernen von `--safe-mode`). Pfade relativ zum Repo. „Inf.“ = abgeleitet, kein Kommentar im Code. Klassen: **P** protokollkritisch (Minimap bricht ohne), **Pol** Verhalten/Richtlinie, **Kos** kosmetisch.

Es gibt kein gemeinsames Modul: Jeder Anbieter baut Argumente und Umgebung selbst und startet selbst (`spawn`, `execFile`, `printClaude`, `runClaude`, `claudeTerminal`).

## Übersicht

| Anbieter | Weg | P (fest) | Pol | Umgebung | Heute einstellbar |
|---|---|---|---|---|---|
| Claude | Chat nativ, ein Prozess je Turn (`adapters/claude-native/request.ts:76`, Start `platform/claude-print-process.ts:159`) | `-p --verbose --input-format stream-json --output-format stream-json --include-partial-messages --permission-prompt-tool stdio`, `--resume`/`--session-id`; stdin stream-json, `control_response` | `--safe-mode --setting-sources '' --restricted --tools --disallowedTools --disable-slash-commands --permission-mode (--allow-dangerously-skip-permissions) --strict-mcp-config --mcp-config --no-chrome --settings{disableAllHooks, autoMemoryEnabled:false, env, permissions} --model --effort` | Allowlist `printEnvironment`, `MINIMAP_MCP_TOKEN/_PORT`, `MINIMAP_AGENT_TOKEN/_DOOR` mit Server `minimap` | Modell, Effort, Profil, Shell je Chat; `mcpServerMinimap` |
| Claude | Abgeschlossene Prüfung (`claude-native/sealed-review.ts`) | wie oben + `--no-session-persistence` | `--tools ''`, Modus `default`, leeres MCP | wie oben | nein |
| Claude | Anbieter-Turns: Autopilot, Inbox, Antwort nur lesend (`claude-provider/turns.ts:60`) | `-p --verbose --output-format stream-json --include-partial-messages --json-schema --session-id/--resume`; stdin Klartext | `--setting-sources '' --permission-mode plan/acceptEdits/dontAsk --permission-prompts none --strict-mcp-config` (+ `--disallowedTools mcp__*` oder `--mcp-config/--allowedTools`) `--settings --tools --model --effort`; kein `--safe-mode` | Allowlist, Endpunkt, `MINIMAP_INBOX_TURN` | Modell, Effort; Profil `full` übernimmt Regeln aus `settings.json` des Nutzers |
| Claude | Proben (`claude-native/protocol.ts:80`, `access.ts:43`) | `--version`, `--help` (Pflichtliste `protocol.ts:4-21`), `auth status --json` | `--safe-mode --setting-sources ''` | Allowlist | nein |
| Claude | Kontingent (`quota/claude.ts:14`) | `-p --verbose` stream-json, `control_request get_usage` | `--safe-mode --setting-sources '' --no-session-persistence` | Allowlist | nein |
| Claude | Commit-Vorschlag (`git/commit-suggest.ts:68`) | `-p`, Prompt auf stdin | keine: eigene Konfiguration des Nutzers | Allowlist | nein |
| Claude | `--bg` Start, Fortsetzen, Terminal, `attach`, `agents --json`, `stop`, `rm` (`claude-cli/index.ts`, `shared/claude/claude-cli.ts:98`) | `--bg`, `--resume`, `--`, `attach`, `agents --json` | `--model= --effort= --permission-mode= --name=`, MCP-Schalter für Studio/Erweiterungen/Arbeitskontexte, `--dangerously-skip-permissions` nur für den Hinweis | Login-Shell-Umgebung bzw. `claudeEnvironment()` + Endpunkt + Worktree-Variablen | Modell, Effort, Modus, Name im Dialog |
| Claude | Antwort an Hintergrund-Session (`claude-provider/background-turns.ts:58`) | `--bg --resume <id> -- <antwort>` | nur wenn gespeicherte `respawnFlags` der isolierten Menge entsprechen | Allowlist + Endpunkt | nein |
| Codex | Chat, App Server je Gespräch (`adapters/codex/process.ts:54,185`) | `app-server --listen stdio://`; JSON-RPC `initialize`, `thread/*`, `turn/*`, `model/list` | `-c model_provider=openai_chatgpt_plan`, `model_providers.*`, `windows.sandbox=unelevated`, `features.unified_exec/shell_snapshot=false`, `features.shell_tool`, `shell_environment_policy.exclude`, `mcp_servers.minimap.*`; RPC `approvalPolicy`, `sandbox`/`sandboxPolicy` | nur OS-Variablen, `CODEX_HOME` (eigenes Profil), `ACCESS_TOKEN`, Endpunkt, Token/Tür | Modell, Effort, Profil je Chat; `mcpServerMinimap` |
| Codex | Proben (`process.ts:118`, `protocol.ts:114`) | `--version`, `app-server generate-json-schema --out` | – | bereinigt, `CODEX_HOME` temporär | nein |
| Codex | Terminal direkt (`codex/terminal.ts:44`) | `[]` oder `-- <prompt>` | Modell/Effort abgelehnt | System-Terminal | Pfad zur `codex.exe` mit Wählen und Zurücksetzen (`providers/preferences.ts:114`) |
| Codex | Kontingent (`quota/codex.ts:16`) | `app-server --listen stdio://`, `account/rateLimits/read` | – | erbt die ganze Prozessumgebung | nein |
| Antigravity (`agy`, Anbieter Gemini) | Turn (`gemini-provider/turns.ts:54`) | `--output-format stream-json --print=<prompt> --json-schema= --print-timeout` | `--disable-slash-commands --mode plan/accept-edits/auto --model --effort --resume` | ganze Prozessumgebung + Endpunkt | Modell, Effort, Modus |
| Antigravity | Proben (`gemini-provider/cli.ts:144`) | `login --status`, `models`, `--version`, `conversations list` | – | geerbt | nein |
| Antigravity | Terminal (`gemini-provider/interactive.ts:28`) | `--resume <id>` oder `-i <prompt>` | `--model --mode --effort` | Prozess + Worktree | Modell, Modus, Effort |
| Antigravity | Kontingent (`quota/index.ts:99`) | `usage --json` | – | geerbt | nein |
| Ollama | nur HTTP an 127.0.0.1 (`ollama/http.ts`), kein Prozess | `/api/version, tags, show, chat` | `think`, `options.num_ctx`, `tools` | – | ja: `ollamaPort`, `ollamaModel`, `ollamaContexts`, MCP-Server |
| Minimap | eigener MCP-Server (`shared/mcp/server-switch.ts:39`) | `<app> --minimap-mcp-server=<art> --user-data-dir=<appdata>/server [--ozone-platform=headless]` | – | nur Namen `MINIMAP_AGENT_TOKEN/_DOOR` | `mcpServerMinimap/Extensions/Inbox` |

## Gemeinsame Bausteine

- **Programm finden:** Claude unter macOS/Linux einmal über die Login-Shell (`platform/unix.ts:118`, ADR 0007), unter Windows über PATH, `claude.exe` vor dem `.cmd`-Shim (`platform/win32-launch.ts`). Codex: feste Pfade unter `%APPDATA%/npm` und PATH (`codex/process.ts:76`), nur Windows x64 für den Chat. `agy`: PATH, `~/.gemini/antigravity-cli/bin`, `/opt/homebrew/bin` (`gemini-provider/cli.ts:100`); das Kontingent sucht anders (`quota/index.ts:71`). Einstellbar ist nur der Pfad der Codex-Terminals.
- **Umgebung:** `printEnvironment` (Allowlist, `platform/claude-print-process.ts:8-51`) für alle `printClaude`; `claudeEnvironment()` (`win32-launch.ts:146`) für Terminal/`runClaude` unter Windows; Codex `planEnvironment` (`codex/process.ts:23`); Antigravity und Codex-Kontingent erben alles.
- **Endpunkt und Tokens:** `withAgentEnvironment`, `withPrintSessionTokens`, `withSessionTokens` (`mcp-endpoint/environment.ts`), verdrahtet in `app/host-parts.ts`.
- **Versionsprüfung:** Claude 2.1 ab Patch 346 mit Pflichtliste in `--help` (`claude-native/protocol.ts`); Codex ab 0.175 (`codex/protocol.ts:8`). Siehe `.scratch/agent-providers/specs/kompatibilitaet.md`.

## Auffälligkeiten

- Drei Wege von Claude laufen mit der Konfiguration des Nutzers (Commit-Vorschlag, `--bg`/Terminal, `claude-cli`), die übrigen isoliert, aber unterschiedlich: der Chat mit `--safe-mode`, die Anbieter-Turns ohne.
- Codex-Kontingent und Antigravity erben die ganze Prozessumgebung, der Codex-Chat bekommt nur eine Allowlist.
- Zwei Suchen nach `agy` mit verschiedenen Ordnern.
- Der Kommentar „no MCP servers offered to the CLI“ in `claude-native/request.ts` ist veraltet.

## Tests mit festen Argumenten

`tests/unit/main/adapters/claude-native/{request,protocol,provider,permission-modes}.test.ts`, `claude-provider/{turns,agent-provider,background-turns}.test.ts`, `claude-cli/claude-cli.test.ts`, `tests/unit/shared/claude/claude-cli.test.ts`, `codex/{process,access}.test.ts`, `gemini-provider/{turns,interactive}.test.ts`, `quota/account.test.ts`, `platform/{win32,darwin,linux}.test.ts`, `mcp-endpoint/agent-environment.test.ts`, `app/session-servers.test.ts`; Fakes `tests/fake-claude/claude.cjs`, `tests/fakes/platform.ts`.
