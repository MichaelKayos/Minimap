# Recherche: Fremde, laufende Claude-Code-Session übernehmen oder mitschreiben

Ticket: [02 – Laufende Session übernehmen](../../issues/02-laufende-session-uebernehmen.md)
Stand: 2026-11-28, lokal geprüft mit Claude Code `2.1.326` (`claude --help`, `claude attach --help`, `claude agents --help`). Es wurde keine Session gestartet, fortgesetzt oder verändert und kein Transcript gelesen.

## Kurzfazit

- **Live mitschreiben ist möglich, aber nicht für eine beliebige Session in einem normalen Terminal.** Der offizielle Weg: Die Session wird im fremden Terminal mit `/bg` (oder `←` auf leerem Prompt) in den Hintergrund geschickt. Danach öffnet die App sie in ihrem eingebetteten Terminal mit `claude attach <id>`. Das ist eine echte Übernahme: dieselbe laufende Session, kein Neustart. Gleichzeitig in zwei Terminals tippen ist nicht dokumentiert.
- **Gleichzeitig mitschreiben (zwei Oberflächen parallel)** geht offiziell nur mit **Remote Control**. Der zweite Client ist dann aber claude.ai/code oder die Claude-App, nicht unsere App. Eine öffentliche Client-API dafür gibt es nicht.
- **Nur lesen** geht ohne Mitwirkung der fremden Session: `claude agents --json` liefert den Live-Status. Hooks können Ereignisse an die App melden. Die SDK-Funktionen `listSessions()`/`getSessionMessages()` lesen die Transcripts.
- **Fortsetzen nach Ende** geht immer: `claude --resume <id>` / `--continue`, oder `--fork-session` als Kopie.
- **`--resume` auf eine Session, die noch in einem anderen Terminal läuft, ist gefährlich.** Beide Prozesse schreiben in ein Transcript, und Nachrichten können verloren gehen. Ausnahme: Hintergrund-Sessions werden seit v2.1.285 automatisch per `attach` geöffnet.
- **tmux** hilft nur, wenn die fremde Session schon *in* tmux gestartet wurde. Unter Windows gibt es tmux nativ nicht.

## Ergebnis-Matrix

| Ansatz | Erreichbare Stufe | Voraussetzung in der fremden Session | macOS | Windows | Quelle |
|---|---|---|---|---|---|
| `claude agents --json` | nur lesen (Status, kein Inhalt) | keine (laut Doku listet es auch `kind: interactive`) | ja | ja | dokumentiert |
| Hooks (z. B. HTTP-Hook an die App) | nur lesen, live; begrenztes Kontext-Einspeisen | Hook in User-Settings | ja | ja | dokumentiert |
| Transcript-JSONL / SDK `getSessionMessages()` | nur lesen (fast live, mit Verzögerung) | keine | ja | ja | dokumentiert |
| `claude --resume` / `--continue` / `--fork-session` | fortsetzen nach Ende (Fork: parallel als Kopie) | Session beendet (sonst Gefahr von zwei Schreibern) | ja | ja | dokumentiert |
| `/bg` + `claude attach <id>` | **live übernehmen** (dieselbe Session) | Nutzer drückt einmal `/bg` oder `←` | ja | ja | dokumentiert |
| `claude --bg` beim Start | live übernehmen, jederzeit | Session wurde von Anfang an im Hintergrund gestartet | ja | ja | dokumentiert |
| Remote Control | **live mitschreiben, gleichzeitig** | `/remote-control` in der Session; claude.ai-Login | ja | ja | dokumentiert (Client = claude.ai/App) |
| Cross-Session-Messaging (Inbox-Socket) | Nachricht in die laufende Session schicken (kein echter Prompt) | keine (standardmäßig an) | ja (Unix-Socket) | ja (Named Pipe) | dokumentiert, Protokoll nur teilweise |
| Channels (MCP-Push) | Ereignisse in die laufende Session schicken | Start mit `--channels` | ja | unklar | dokumentiert, Research Preview |
| Agent SDK `resume` | fortsetzen nach Ende | Session beendet | ja | ja | dokumentiert |
| tmux / Multiplexer | live mitschreiben (gleicher Bildschirm) | Session wurde *in* tmux gestartet | ja | nein (nur WSL) | abgeleitet |

## Die Ansätze im Detail

### 1. `claude --resume` / `--continue` (auch auf eine laufende Session)

**Dokumentiert:**
- `--continue` öffnet die letzte Session im Verzeichnis. `--resume <id|name|pfad.jsonl>` öffnet eine bestimmte Session ([Sessions](https://code.claude.com/docs/en/sessions)).
- Bei zwei gleichzeitigen Prozessen warnt die Doku: „If you resume the same session in two terminals or two `claude -p` runs at the same time, both write to one transcript. When you resume that session later, messages from one of them can be missing.“ Als Ausweg nennt sie `--fork-session` ([Sessions – Branch a session](https://code.claude.com/docs/en/sessions#branch-a-session)).
- Ausnahme für **Hintergrund-Sessions** (seit v2.1.285): `claude --resume <session>` ruft `claude attach` auf, statt das Transcript selbst zu laden. Ein mitgegebener Prompt wird als nächster Turn geschickt. Das gilt **nicht**, wenn Ein- oder Ausgabe umgeleitet sind oder Flags wie `--model`, `--permission-mode` oder `--output-format` gesetzt sind. Dann bricht der Befehl mit Status 1 ab ([Sessions – Resume a running background session](https://code.claude.com/docs/en/sessions#resume-a-running-background-session)).
- Mit `claude -p --resume <id> --output-format json "…"` kann man einer *beendeten* Session headless eine Folgefrage stellen ([Sessions – Access conversations from scripts](https://code.claude.com/docs/en/sessions#access-conversations-from-scripts)).
- Was nicht wiederhergestellt wird, muss neu übergeben werden: `--mcp-config`, `--plugin-dir`, `--add-dir`, `--settings`, Tool-Flags (ebd.).

**Stufe:** fortsetzen nach Ende. Bei laufender Hintergrund-Session: live übernehmen (über `attach`).
**Einschränkung:** Bei einer *interaktiven* Session in einem fremden Terminal (nicht im Hintergrund) gibt es keinen dokumentierten Schutz. Es droht das Zwei-Schreiber-Problem. Das bestätigt auch Issue [#66941](https://github.com/anthropics/claude-code/issues/66941): „resuming a session that's actively running in another process interleaves two writers into one transcript.“
**Plattform:** macOS und Windows gleich.

### 2. Hintergrund-Sessions: `/bg`, `claude --bg`, `claude attach`, `claude agents --json`

**Dokumentiert** ([Agent view](https://code.claude.com/docs/en/agent-view), lokale `--help`):
- Ein Supervisor-Prozess („a background service that runs your background sessions“) führt die Sessions aus. Jede Session ist ein eigener Claude-Code-Prozess. Sie laufen weiter, wenn das Terminal geschlossen wird.
- `claude attach <id|name>`: „Open the background session in this terminal. ← returns to agent view, Ctrl+Z drops back to your shell. The session keeps running either way.“ Detach beendet die Session nie.
- Eine normale interaktive Session aus einem anderen Terminal erscheint erst dann als Zeile, wenn man sie in den Hintergrund schickt: „Interactive sessions you have open in other terminals don't appear until you background them.“ Das geht mit `/bg` (`/background`) oder `←` auf leerem Prompt. `/bg` „frees your terminal“: Das Original-Terminal gibt die Session ab.
- `claude agents --json` ist laut Doku „the supported way to read session state from outside Claude Code“. Felder unter anderem: `id`, `state` (`working`/`blocked`/`done`/`failed`/`stopped`), `status` (`busy`/`waiting`/`idle`), `waitingFor`, `kind` (`interactive`/`background`), `cwd`, `sessionId`. Filter: `--cwd <pfad>`, `--all`. Laut JSON-Abschnitt sind „every live session“ enthalten, also auch interaktive. Das passt nicht ganz zum Satz oben über die Agent-View-Ansicht.
- `~/.claude/jobs/` soll man nicht direkt parsen („not a stable interface“).
- Eine Session ist nur an einem Ort offen. Fehlermeldungen sind zum Beispiel „This conversation is already open in another running Claude session“ oder „Can't open — this session is running in another terminal“.
- Windows ist dokumentiert (zum Beispiel `taskkill` für einen hängenden Supervisor, Hinweis zu „Ambiguous ←“). Unter macOS und Linux laufen Sessions noch etwa eine Minute weiter, wenn der Supervisor stirbt. Für Windows ist diese Frist nicht angegeben.
- Agent View ist Research Preview („the interface may change“).

**Stufe:** live übernehmen. Die App zeigt dann die echte, laufende TUI im eingebetteten Terminal.
**Einschränkungen:** Die fremde Session muss einmal aktiv in den Hintergrund geschickt werden (ein Tastendruck des Nutzers dort) oder von Anfang an mit `--bg` gestartet sein. Mehrere gleichzeitig attachte Terminals sind nicht dokumentiert. Die Doku spricht von „one place“. Unbeaufsichtigte, fertige oder wartende Sessions stoppt der Supervisor nach etwa einer Stunde (`Ctrl+T` pinnt sie).
**Plattform:** macOS und Windows.

### 3. Remote Control

**Dokumentiert** ([Remote Control](https://code.claude.com/docs/en/remote-control)):
- Lässt sich in einer *bereits laufenden* Session einschalten: „If you're already in a Claude Code session and want to continue it remotely, use the `/remote-control` (or `/rc`) command“. Alternativ beim Start mit `claude --remote-control` oder automatisch über `remoteControlAtStartup`.
- Gleichzeitiges Arbeiten: „send messages from your terminal, browser, and phone interchangeably“. Die Unterhaltung bleibt auf allen Geräten synchron.
- Clients sind **claude.ai/code und die Claude-Apps**. Der lokale Prozess baut nur ausgehende HTTPS-Verbindungen auf und pollt die Anthropic-API. Das Transcript wird dafür auf Anthropic-Servern gespeichert.
- Grenzen: eine Remote-Session pro interaktivem Prozess. Der lokale Prozess muss weiterlaufen. Es braucht einen claude.ai-Login (Pro/Max/Ultra/Team/Enterprise, **keine API-Keys**). Es geht nicht hinter einem eigenen `ANTHROPIC_BASE_URL`-Gateway, nicht bei ZDR/HIPAA und nicht mit `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC`. Team/Enterprise brauchen eine Admin-Freigabe.
- Wenn ein zweites Terminal dieselbe Session resumed, bleibt Remote Control beim ersten Terminal („Remote Control not started here“).

**Stufe:** live mitschreiben, gleichzeitig, aber nur über die Anthropic-Oberflächen.
**Abgeleitet:** Die App könnte claude.ai/code in einer WebView einbetten. Das wäre dann aber kein eingebettetes `claude`-Terminal mehr, sondern die Web-Oberfläche. Ob das erlaubt und stabil ist, ist nicht geprüft. Eine öffentliche API, mit der eine eigene App als Remote-Control-Client auftritt, ist **nicht dokumentiert**.
**Plattform:** Laut Doku plattformunabhängig, auf dem Host über die CLI, die Desktop-App oder VS Code.

### 4. Hooks

**Dokumentiert** ([Hooks](https://code.claude.com/docs/en/hooks)):
- Jeder Hook bekommt `session_id` und `transcript_path`. Das Transcript wird asynchron geschrieben und kann hinterherhinken. Für die letzte Antwort gibt es `last_assistant_message` bei `Stop`.
- Für Live-Beobachtung relevante Events: `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `Notification`, `Stop`, `SessionEnd`. HTTP-Hooks senden das JSON als POST, zum Beispiel an einen lokalen Port der App.
- Einspeisen: `additionalContext` (als System-Reminder, nicht als Chat-Nachricht), Blockieren mit Exit 2, `Stop` mit Exit 2 setzt die Unterhaltung fort, `asyncRewake` weckt Claude im Hintergrund.
- „Direct edits to hooks in settings files are normally picked up automatically by the file watcher.“ Ein Hook in `~/.claude/settings.json` kann also auch eine schon laufende Session erreichen.

**Stufe:** nur lesen (live, auf Ereignisebene) plus begrenztes Einspeisen von Kontext. Kein Ersatz für Nutzer-Prompts.
**Einschränkung:** Hooks verändern die globale Konfiguration des Nutzers. Das muss bewusst eingerichtet werden. `--bare` überspringt Hooks.
**Plattform:** macOS und Windows.

### 5. Cross-Session-Messaging (Inbox-Socket)

**Dokumentiert** ([Cross-session messaging](https://code.claude.com/docs/en/cross-session-messaging)):
- Jede Session (ab v2.1.224 macOS/Linux, ab v2.1.234 Windows nativ) bindet standardmäßig einen Inbox-Socket: einen Unix Domain Socket unter macOS und Linux, eine Named Pipe unter Windows. Der Pfad steht in `/status` („Peer address“) und in `CLAUDE_CODE_MESSAGING_SOCKET`.
- Die Doku nennt ausdrücklich den Fall „when you want a script or hook to post into a session“. Unter Windows ist eine Auth-Zeile mit `CLAUDE_CODE_MESSAGING_TOKEN` Pflicht, unter macOS optional.
- Die empfangende Session behandelt die Nachricht als Nachricht einer *anderen Session*, nicht vom Nutzer: Sie kann nichts genehmigen, Slash-Commands laufen nicht, Berechtigungsabfragen bleiben bestehen. Ist die Session idle, startet die Nachricht einen neuen Turn.
- `crossSessionInbound` (`accept`/`hold`/`refuse`) steuert die Annahme. Bei Sessions im Bypass-Modus werden Nachrichten standardmäßig zurückgehalten.

**Stufe:** begrenztes Mitschreiben („Nachricht hineinreichen“), kein vollwertiges Prompten, keine Steuerung von Dialogen.
**Einschränkungen:** Das genaue Nachrichtenformat über die Auth-Zeile hinaus steht nicht auf dieser Seite (**nicht dokumentiert**, müsste geprüft werden). Den Socket-Pfad einer *fremden* Session kennt die App nur aus `/status` dieser Session. Ein Weg, ihn von außen zu ermitteln, ist nicht dokumentiert. Das Token wird nur an Kindprozesse der Session exportiert, was unter Windows ein Hindernis ist (**abgeleitet**).
**Plattform:** macOS und Windows (jeweils eigener Transport). WSL und natives Windows erreichen sich nicht gegenseitig.

### 6. Channels

**Dokumentiert** ([Channels](https://code.claude.com/docs/en/channels)): Ein MCP-Server schiebt Ereignisse in eine laufende Session und kann darüber antworten. Die Session muss aber **beim Start** mit `--channels` (bzw. `--dangerously-load-development-channels` für Eigenbau) gestartet worden sein. Channels sind Research Preview und nur mit Plugins aus einer Allowlist nutzbar.
**Stufe:** Ereignisse hineinschicken. Für fremde, normal gestartete Sessions **nicht nutzbar**.
**Plattform:** nicht ausdrücklich angegeben. Die Beispiel-Plugins brauchen Bun, iMessage nur macOS.

### 7. Claude Agent SDK

**Dokumentiert** ([Agent SDK – Sessions](https://code.claude.com/docs/en/agent-sdk/sessions)):
- `resume`, `continue` und `forkSession` arbeiten auf Transcripts unter `~/.claude/projects/<encoded-cwd>/*.jsonl`. Das ist dasselbe Verfahren wie bei der CLI.
- `listSessions()` und `getSessionMessages()` (TS) bzw. `list_sessions()` und `get_session_messages()` (Python) zählen Sessions auf und lesen ihre Nachrichten, „to build custom session pickers … or transcript viewers“.
- Ein Andocken an einen *laufenden* CLI-Prozess ist nicht vorgesehen. Die experimentelle V2-Session-API (`createSession`) wurde in TS-SDK 0.3.142 entfernt.
- Laut [Remote Control](https://code.claude.com/docs/en/remote-control) lehnt Claude Code ein Forken ab, wenn die Session von einer SDK-App gehostet wird.

**Stufe:** nur lesen (Transcript) und fortsetzen nach Ende.
**Plattform:** macOS und Windows.

### 8. tmux / Terminal-Multiplexer

**Abgeleitet (keine Anthropic-Doku):**
- Wurde die fremde Session in einer tmux-Session gestartet, kann die App über ihr PTY `tmux attach -t <name>` ausführen. Beide Clients sehen und bedienen dann dieselbe TUI, also echtes gleichzeitiges Mitschreiben. Claude Code selbst kennt `--tmux` nur zusammen mit `--worktree` (lokale `--help`), und die Remote-Control-Doku empfiehlt tmux/screen für SSH-Hosts.
- Eine Session, die in einem normalen Terminal-Fenster (Terminal.app, iTerm, Windows Terminal) läuft, lässt sich nachträglich nicht in tmux holen. Tools wie `reptyr` gibt es praktisch nur für Linux.
- Windows: tmux gibt es nicht nativ, nur in WSL. Eine WSL-Session ist für eine native Windows-App eine andere Welt (siehe auch die Messaging-Doku zu WSL ↔ nativ).

**Stufe:** live mitschreiben, nur bei vorbereiteten Sessions. **Plattform:** macOS ja, Windows nein.

## Empfehlung für die App (abgeleitet)

1. **Anzeige „läuft gerade“:** `claude agents --json --cwd <projekt>` pollen. Status und `kind` anzeigen, die Inhalte über die SDK-Lesefunktionen laden.
2. **Übernehmen-Button bei fremder interaktiver Session:** Den Nutzer bitten, im fremden Terminal `/bg` zu tippen (oder `←`). Danach `claude attach <id>` im eingebetteten Terminal starten. Das ist der einzige dokumentierte Weg, *dieselbe* laufende Session in unserer App zu bedienen.
3. **Hintergrund-Sessions:** sofort per `claude attach <id>` (oder `claude --resume <id>` ohne Zusatz-Flags) öffnen.
4. **Beendete Sessions:** `claude --resume <id>`. Für „parallel ausprobieren“: `--fork-session`.
5. **Nicht tun:** `claude --resume` auf eine Session, die `claude agents --json` als laufend und `interactive` meldet. Sonst droht das Zwei-Schreiber-Problem.
6. **Optional:** Remote Control als „gleichzeitig vom Handy/Web“ erwähnen. Echtes Doppel-Tippen in App und Fremd-Terminal ist dokumentiert nicht möglich.

## Offene Punkte

- Ob `claude --resume <id>` eine *interaktive* Session, die in einem anderen Terminal offen ist, inzwischen verweigert oder automatisch anhängt, ist nur für Hintergrund-Sessions dokumentiert. Vor der Umsetzung in einem Wegwerf-Projekt testen.
- Ob mehrere Terminals gleichzeitig an eine Hintergrund-Session attachen können, ist nicht dokumentiert.
- Nachrichtenformat des Inbox-Sockets ist nicht vollständig dokumentiert.
- Agent View ist Research Preview, Befehle und JSON-Felder können sich ändern.

## Quellen

- Sessions verwalten: https://code.claude.com/docs/en/sessions
- Agent View / Hintergrund-Sessions / `claude attach`: https://code.claude.com/docs/en/agent-view
- Remote Control: https://code.claude.com/docs/en/remote-control
- Cross-Session-Messaging: https://code.claude.com/docs/en/cross-session-messaging
- Hooks: https://code.claude.com/docs/en/hooks
- Channels: https://code.claude.com/docs/en/channels
- Agent SDK – Sessions: https://code.claude.com/docs/en/agent-sdk/sessions
- GitHub-Issue #66941 (Attach-Befehl, Zwei-Schreiber-Hinweis; geschlossen „not planned“, Befehl existiert inzwischen trotzdem): https://github.com/anthropics/claude-code/issues/66941
- Lokale CLI-Hilfe: `claude --help`, `claude attach --help`, `claude agents --help` (v2.1.326)
