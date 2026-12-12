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

### Opt-in-Nachprüfung mit Claude Code 2.1.346 unter Windows

- **Hintergrund-Fortsetzung:** Die echte CLI startete eine neue Probe im bereits vertrauten Minimap-Ordner. Der ursprüngliche Verlauf enthält die erste Anfrage und Antwort unter der vorgegebenen Session-ID. `claude stop` endete mit Exit 0. Direkt vor dem Resume zeigte `claude agents --json --all --cwd <Ordner>` für diese Session `kind: background`, `state: done` und keine PID. `claude --bg --resume <id> -- <Antwort>` endete mit Exit 0, meldete aber eine Kopie. Die Antwort stand nicht im ursprünglichen Verlauf. Die Ausgabe-ID der Kopie wurde mit Exit 0 gestoppt. Q16 bleibt unbelegt.
- **Ratenlimit:** Ein einzelner kurzer Print-Turn mit dem vorhandenen `claude.ai`-Login endete erfolgreich mit Exit 0, `is_error: false` und `rate_limit_event.status: allowed`. Der Dienst lehnte den Turn nicht ab. Der getrennte Test mit Ersatz-CLI simuliert ein abgelehntes Ratenlimit und einen HTTP-429-Abschluss. Der Adapter meldete `rate-limited`; alle acht Tests der Suite bestanden.
- Quellen sind die lokal aufgelöste CLI und deren Hilfe, die Exitcodes, der isolierte Verlauf der Probe und der Ersatz-CLI-Test in `tests/unit/main/adapters/claude-provider/turns.test.ts`. Die Probe verwendete keine API-Schlüssel, deaktivierte Werkzeuge und Hooks für den Lauf und änderte keine Vertrauenseinstellung.

### Nachanalyse der Hintergrund-Fortsetzung

Die Opt-in-Probe meldete vor dem Resume `done` ohne PID. Claude unterscheidet `done` (der vorige Turn ist abgeschlossen) von `stopped` (die Session wurde angehalten). Exit 0 von `claude stop` und eine fehlende PID belegen den Zustand `stopped` nicht. Minimap verlangt in `src/main/app/inbox-autopilot.ts` vor dem Senden eine Zeile mit derselben Session-UUID, derselben Attach-ID und `state: stopped`. Die Probe erreichte diese Vorbedingung nicht. Die Nachprüfung fand weiterhin genau einen ursprünglichen Verlauf und dieselbe Arbeitsumgebung. Die CLI und der Supervisor meldeten beide 2.1.346. Der genaue Grund für die Kopie ist offen: Der Probebericht speicherte das Kopiesignal, aber nicht die erklärende `note:`-Zeile. Das Supervisor-Log enthielt keine Zeile mit der exakten Session-UUID. [Agent View: Zustände und Hintergrundstart](https://code.claude.com/docs/en/agent-view#read-session-state-from-a-script)

- **Unterstützte manuelle Zustellung in derselben Hintergrundsession:** In `claude agents` die ursprüngliche Zeile wählen und über die Vorschau antworten. Alternativ `claude attach <kurze Attach-ID>` öffnen und die Antwort eingeben. Claude kann die vorhandene Session aus dem gespeicherten Verlauf wieder öffnen. Die kurze Attach-ID adressiert den Job. Für den Nachweis der Zustellung gilt die UUID im ursprünglichen Verlauf. [Agent View: Antworten](https://code.claude.com/docs/en/agent-view#peek-and-reply)
- **Unterstützter CLI-Weg für einen einzelnen Turn:** Nach bestätigtem Stopp `claude -p --resume <volle Session-UUID> --output-format stream-json --verbose` im selben Arbeitsordner, mit Antwort über stdin und mit den vorhandenen Freigabe- und Schutzflags. Das setzt den gespeicherten Gesprächsverlauf für einen Print-Turn fort. Live belegt ist diese Fortsetzung bisher für Print-Sessions. Die Anwendung auf eine beendete Hintergrundsession bleibt hier ungeprüft. Ein Print-Turn allein startet keinen dauerhaften Hintergrundjob. Die Verwendung für Q16 würde deshalb eine Änderung der Produktentscheidung verlangen. [CLI-Sitzungen](https://code.claude.com/docs/en/sessions#resume-a-running-background-session) · [Print-Turns](https://code.claude.com/docs/en/headless#continue-conversations)
- **Nächster freigegebener Live-Nachweis für Q16:** Dedizierte Probe mit einer freien Hintergrundsession und noch aktiver PID. Nach `claude stop <kurze Attach-ID>` mit `claude agents --json --all --cwd <Ordner>` dieselbe UUID und Attach-ID sowie ausdrücklich `state: stopped` bestätigen. Dann einmal mit der vollen UUID `--bg --resume` und einer eindeutigen Antwortmarke aufrufen. `note:` ohne fremde Sitzungsdaten festhalten und anhand des ursprünglichen Verlaufs prüfen, ob Eingabe und Antwort dieselbe UUID tragen. Bei einer Kopie die Probe als fehlgeschlagen werten und ausschließlich den erzeugten Probejob stoppen. Der Live-Nachweis einer Ratenlimit-Ablehnung bleibt unabhängig davon offen. [Agent View: Dispatch](https://code.claude.com/docs/en/agent-view#dispatch-an-agent-from-your-shell)

### Zweite Opt-in-Probe: Stopp-Vorbedingung unter Windows

Claude Code 2.1.346 startete genau einen Hintergrundjob. Die mit `--session-id` angeforderte UUID war nicht die von `claude agents --json --all` gemeldete UUID. Der Aufruf gab eine kurze Attach-ID zurück. Mit der zugehörigen tatsächlichen UUID wurden Anfrage und erste Antwort im ursprünglichen Verlauf bestätigt. Die verbleibende Prüfung verwendete diesen Job und startete keinen Ersatzjob.

Das Original stand nach dem ersten Turn auf `done` ohne PID. `claude stop` endete mit Exit 0, doch die Statusabfrage blieb bei `done`. Ein Attach-Versuch auf die ursprüngliche kurze ID, ohne Eingabe am Terminal, führte im Beobachtungsfenster zu keiner PID in der Statusabfrage. Abschließend war derselbe Job weiterhin als `done` ohne PID gelistet. `claude logs` fand den Job nicht. Die geforderte Vorbedingung `state: stopped` für dieselbe UUID und Attach-ID war somit nicht nachweisbar. Die Probe rief `--bg --resume` nicht auf. Es gab keine neue Kopiernotiz und keine Prüfung einer Fortsetzungsantwort. Eine Live-Ablehnung wegen eines Ratenlimits wurde in dieser Probe ebenfalls nicht belegt.

### Dritte Opt-in-Probe: bestätigter Stopp und Fortsetzung mit gespeicherten Optionen

Unter Windows mit Claude Code 2.1.346 war der Probejob unmittelbar vor `claude stop` als `working` und `busy` gelistet. Die PID war zu diesem Zeitpunkt nachweislich aktiv, der erste Benutzer-Prompt lag bereits im Verlauf. Danach meldete die Liste für dieselbe Attach-ID und dieselbe UUID ausdrücklich `stopped` ohne PID. Der Job wurde für den CLI-Nachweis während eines Turns angehalten. Das ist keine Live-Abnahme des Autopilot-Ablaufs, der auf eine freie Session wartet.

Der Resume mit Konfigurationsflags lieferte eine Kopie. Wörtliche CLI-Notiz:

> note: background session 19f86d5c keeps its own saved options, so the flags you passed started a copy as 9ce28bec. Without flags, the same command continues 19f86d5c itself.

Die Kopie wurde mit Exit 0 gestoppt. Im Original fehlten die Eingabe und die Antwort dieses Aufrufs. Nach erneuter Bestätigung von `stopped` setzte `claude --bg --resume <Original-UUID> -- <Antwort>` denselben Probejob fort. Die CLI bestätigte die Wiederverwendung der gespeicherten Optionen, darunter `--setting-sources`, `--settings`, `--strict-mcp-config`, `--permission-mode` und `--tools`. Die ursprüngliche Attach-ID blieb gleich. Ein neuer eindeutiger Marker wurde sowohl als Benutzer-Eingabe als auch als exakte Claude-Antwort im Verlauf der Original-UUID bestätigt. Der Probejob wurde anschließend gestoppt. [Gespeicherte CLI-Optionen](https://code.claude.com/docs/en/agent-view#what-persists-across-restarts)

Für Minimap ist damit der CLI-Weg für einen Job mit bekannten gespeicherten Schutzoptionen belegt. Der aktuelle Adapter übergibt beim Resume weiterhin Konfigurationsflags. Eine Umstellung erfordert, die sicheren Startoptionen des Jobs nachzuweisen und den Resume mit diesen gespeicherten Optionen auszuführen. Die Live-Ablehnung wegen eines Ratenlimits bleibt offen.

### Live-Nachweis des Minimap-Adapters

Ein ausdrücklich freigegebener Lauf mit Claude Code 2.1.346 unter Windows verwendete den gebauten Minimap-Adapter, den Windows-Prozess-Worker und die echte Prüfung der gespeicherten Joboptionen. Der erste Vorversuch stoppte vor dem Start eines Modell-Turns. Claude hatte `remote-settings.json` als leeres Objekt `{}` angelegt. Der Adapter erkennt einen nachweislich leeren Cache. Nichtleere, ungültige und unlesbare Richtliniendaten sowie die systemweiten Richtliniendateien sperren den Lauf weiterhin.

Der Probejob hatte vor dem Stoppen eine aktive PID. Minimap bestätigte `stopped` ohne PID für dieselbe UUID und dieselbe Attach-ID. Der Adapter prüfte die gespeicherten Schutzoptionen und übergab nur `--bg --resume <Original-UUID> -- <Antwort>`. Claude bestätigte die Wiederverwendung der gespeicherten Optionen. Die Attach-ID blieb gleich, und die Eingabe sowie die Antwortmarke standen im Verlauf der Original-UUID. Der Adapter stoppte den Probejob danach erfolgreich. Ein Ratenlimit wurde nicht erreicht. Das Protokoll liegt lokal unter `artifacts/agent-inbox-adapter-live-smoke/result-f07934fb.json`.

### Opt-in-Liveprüfung des Ratenlimits über den Minimap-Adapter

Der gebaute Minimap-Adapter führte unter Windows mit Claude Code 2.1.346 genau einen kurzen Print-Turn über den produktiven Prozess-Worker aus. Die CLI endete mit Exit 0, `result.is_error: false` und dem Ratenlimitstatus `allowed`. Der Adapter lieferte `result` mit `no_reply`. Es gab kein `api_retry` mit HTTP-Status und keinen Hinweis auf eine Ablehnung. Damit ist der erfolgreiche Live-Pfad belegt. Eine reale Ratenlimit-Ablehnung und deren Klassifikation als `rate-limited` bleiben offen. Das lokale Protokoll liegt unter `artifacts/agent-inbox-rate-limit-live/result-23b45ad9.json`.

### Abnahmeentscheidung zum Ratenlimit

Der Nutzer akzeptierte die bestandene Ersatz-CLI-Prüfung mit einem abgelehnten Ratenlimit-Ereignis und einem HTTP-429-Abschluss. Der Adapter meldete `rate-limited`. Der einmalige Live-Turn war erfolgreich. Eine echte Ratenlimit-Ablehnung wird nicht gezielt herbeigeführt und wurde hier nicht beobachtet.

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
