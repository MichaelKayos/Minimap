# Spike 03: Journal und Claude Code

## Journal (Q23)

Die mit `npm ci` in diesem Worktree installierte Windows-Laufzeit `electron/dist/electron.exe` im Node-Modus meldete Electron 45.7.0 und lieferte über `DatabaseSync(':memory:')` SQLite 3.54.1. Damit ist der Modulimport auf diesem Windows-Rechner belegt, ein Prüfungsergebnis für das gepackte Minimap unter beiden Zielsystemen fehlt. Das Journal wird daher eine Append-only-Datei mit einem Schreiber je Umgebung und ohne native Abhängigkeit. Die Wiederherstellung muss eine unvollständige letzte Zeile erkennen und abgebrochene Turns als unklar behandeln.

## Claude Code 2.1.345

Manuelle Probe, ausdrücklich für Ticket 03. Windows-Auflösung über `Get-Command claude` gemäß ADR 0007. Je Probe ein temporärer Arbeitsordner und eine bereinigte Kindprozess-Umgebung. Die Print-Probe verwendete stdin, `--setting-sources ''`, `--settings '{"disableAllHooks":true}'`, `--strict-mcp-config`, `--permission-prompts none`, `--verbose`, `--output-format stream-json`, `--max-turns 1` und `--json-schema`. Die eigene Anmeldung blieb erhalten. Quellen sind die lokale Ausgabe von `claude --version` und `claude --help`, die gemessenen Exitcodes und JSON-Felder sowie die [CLI-Referenz](https://code.claude.com/docs/en/cli-reference).

| Fähigkeit | Befund |
| --- | --- |
| `-p --session-id <uuid>` | Exit 0. `system/init` und `result` enthielten die vorgegebene UUID. |
| `-p --resume <uuid>` | Zwei Fortsetzungen mit derselben UUID und je Exit 0. |
| `stream-json` und strukturiertes Ergebnis | Eine JSON-Nachricht pro Zeile. `result` enthielt `is_error: false`, `permission_denials: []` und `structured_output: { kind: 'no_reply' }`. Das Schema erlaubte `reply`, `no_reply`, `delegate`, `request_human`. Die anderen Varianten sind mit der Ersatz-CLI und dem Valibot-Schema zu prüfen. |
| `read-only` | `--permission-mode plan --tools Read,Glob,Grep`. Print-Turn angenommen. |
| `edit` | `--permission-mode acceptEdits --tools Read,Glob,Grep,Edit,Write`. Print-Turn angenommen. Prüfen, dass ein Schreibversuch außerhalb des Arbeitsordners abgewiesen wird. |
| `full` | `--permission-mode dontAsk`. Print-Turn angenommen. Im Produkt gelten die Freigaberegeln des Nutzers. Interaktive Rückfragen werden über `--permission-prompts none` abgewiesen und als Freigabebedarf behandelt. Die Probe lief mit leeren Setting-Quellen und verwendete keine Werkzeuge. |
| Abgemeldet | Temporäres `CLAUDE_CONFIG_DIR`: Exit 1, `result.is_error: true`, selbst bei `subtype: success`. Bestehende Anmeldung `claude.ai` separat über `auth status --json` bestätigt. Auth-Status vor dem Turn prüfen und ausschließlich die Statusfelder auswerten. |
| Offline | Mit einem unerreichbaren lokalen HTTPS-Proxy war der Print-Prozess nach 30 Sekunden noch aktiv. Turn-Frist und Prozessabbruch sind erforderlich. |
| Rate limit | Erfolgreiche Turns lieferten `rate_limit_event`. Ein tatsächliches Limit wurde nicht absichtlich ausgelöst. Ein Ereignis dieses Typs allein bedeutet keinen Fehlschlag. |
| `--bg --resume <id>` mit Antwort | Bereits der Hintergrundstart im temporären Ordner wurde durch `Workspace not trusted` verweigert. Die lokale Hilfe beschreibt die Fortsetzung mit gleicher ID und eine Kopie bei noch laufender Session. Prompt-Übergabe in einer angehaltenen Session bleibt offen. Der Adapter muss vor dem Fortsetzen den Stillstand prüfen und eine gemeldete Kopie zurückweisen. |

### Session-Read-Model (Q14)

`src/main/sessions/sessions.ts` liest die SDK-Liste über `data.listSessions` und fügt die Live-Aktivität bei `sessionsOf` hinzu. Journal-IDs vor der Projektion auf beiden Quellen filtern, einschließlich Startseiten-Übersicht und der Liste für `showAttention`. Die direkte Verlaufsabfrage bleibt nutzbar. Session-ID für einen neuen Turn vor dem Prozessstart im Journal sichern, damit die erste Veröffentlichung sie bereits kennt. Die Kostenansicht verwendet die Zuordnung unabhängig davon. Die Filterung braucht keine Claude-Einstellung. Quelle: `sessions.ts`, `session-list.ts`, `activity.ts` und der bestehende `ClaudeData`-Port.

## TanStack AI (Q34)

Beide veröffentlichten Pakete wurden als npm-Archive gelesen, jeweils Version 1.3.0. Quellen: [Claude-Paket](https://registry.npmjs.org/@tanstack/ai-claude-code/-/ai-claude-code-1.3.0.tgz), [Codex-Paket](https://registry.npmjs.org/@tanstack/ai-codex/-/ai-codex-1.3.0.tgz), [Claude-Dokumentation](https://tanstack.com/ai/latest/docs/adapters/claude-code) und [Codex-Dokumentation](https://tanstack.com/ai/latest/docs/adapters/codex).

| Bedingung | Claude Code | Codex |
| --- | --- | --- |
| Anmeldung | `authMode: 'host'` unterstützt. Standardzweig erwartet API-Zugangsdaten. | `authMode: 'host'` unterstützt. Bei nichtlokalen Sandboxes kann das Paket Anmeldedaten kopieren. |
| Freigaben | Konfigurierbar, mit verbotenem permissivem Fallback in `buildArgv`. | Eigene Sandbox- und Freigabeoptionen, kein Claude-Rechteprofil. |
| Installierte CLI | Startet die CLI direkt über einen Node-Runner und `claudeExecutable`/ `extraArgs`. Kein Agent SDK in diesem Laufweg. | Startet `codex exec` mit konfigurierbarem `codexExecutable`. |
| Arbeitsordner | Sandbox zwingend, lokal möglich. Adapter schreibt Runner, Argumente und Schema in den gewählten Arbeitsordner. | Sandbox zwingend, lokal möglich. Adapter legt dort Laufdateien für Eingabe und Schema ab. |
| Fortsetzen, Schema, Abbruch | `--resume`, `--json-schema`, Signal beim Prozessstart. Aus Quellcode, nicht ausgeführt. | Resume, `--output-schema`, Signal beim Prozessstart. Aus Quellcode, nicht ausgeführt. |

Die Adapter sind publizierte v1-Pakete. Entpackt belegen sie 258 920 bzw. 201 938 Bytes, ohne Peers. `@tanstack/ai-sandbox@1.7.2` benötigt weitere 2 697 053 Bytes, `@tanstack/ai-sandbox-local-process@1.0.1` weitere 153 854 Bytes. Das sind Registry-Größen, keine Messung des gepackten Minimap. Die Sandbox-Pflicht und temporäre Dateien im Zielordner sind hier zusätzlicher Aufwand. Der Claude-Adapter hat zudem einen Freigabe-Fallback, der gegen Q9 verstößt. Minimap startet die vorhandene CLI daher direkt. Der Codex-Adapter bleibt bis zum separaten Codex-Ticket ungenutzt.
