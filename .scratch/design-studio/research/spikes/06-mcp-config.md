# Spike 06 (SP-04): Prüftab über `--mcp-config` je Start

Stand 2026-12-12, Branch `spike/design-studio-06`. Ticket: [06](../../issues/06-spike-mcp-config.md). Bezug: Q19, N4, N12, N15 in [spec.md](../../spec.md); Konzept §8 „Gateway für Projektvalidierung“, §12 ADR-B04.

## Ergebnis in Kürze

| Kriterium | Ergebnis |
|---|---|
| Start und Fortsetzen mit `--mcp-config` an echter `claude`-Session | **erfüllt** (Druckmodus `-p` und Hintergrund-Session `--bg`, die Minimap im Terminal-Weg nutzt). Wichtiger Befund: Eine `--bg`-Session behält ihre Start-Optionen; Flags beim Fortsetzen erzeugen eine Kopie (siehe 2.3). |
| Bindung an Session und Umgebung, Widerruf, Ablauf; Session-ID aus Tool-Eingabe genügt nicht | **erfüllt** (21/21 Prüfungen ohne Modell, Widerruf zusätzlich an echter `claude`-Session und an Codex). Identität (Token je Start) und Prüftab-Freigabe (≤ 15 Minuten, erneuerbar) sind getrennt. |
| Keine Datei unter `~/.claude` oder `.claude/` geändert | **erfüllt für Konfiguration** (`settings.json`, `.claude/` des Worktrees, `~/.codex/config.toml` byte-gleich; in `~/.claude.json` keine MCP- oder Einstellungsschlüssel geändert). `~/.claude.json` selbst ändert sich durch Laufzeitzähler und Caches der CLI, auch durch andere Sessions auf dem Rechner (siehe 4). |
| Dasselbe je Anbieter: Codex App Server, Antigravity ACP | Codex **erfüllt** (gelaufen). Antigravity **hier nicht messbar** (nicht installiert), nur Doku gelesen. |
| Entscheidung je Anbieter | Claude: bauen. Codex: bauen. Antigravity: entfällt bis zur Live-Prüfung, bis dahin Dateiweg (siehe 6, 7). |

## 1. Aufbau und Versionen

| Teil | Version |
|---|---|
| Claude Code | 2.1.346 (`C:\Users\…\.local\bin\claude.exe`), angemeldet |
| Codex CLI | codex-cli 0.175.0, angemeldet („Logged in using ChatGPT“), nichts an der Anmeldung geändert |
| Antigravity (`agy`) | nicht installiert |
| Node | v24.20.0 |
| `@modelcontextprotocol/sdk` | 1.32.2 (aus dem Repo, keine neue Abhängigkeit) |
| System | Windows 11 x64 |

Code unter `spikes/design-studio-06/`:

| Datei | Zweck |
|---|---|
| `studio-mcp.mjs` | Stdio-MCP-Adapter „studio“ mit `studio_ping`, `pruef_snapshot` (Platzhalter für eine Prüftab-Aktion) und `report_result`. Hat selbst keine Rechte: löst beim Start das Token einmal über eine lokale Pipe beim Gateway ein, löscht es aus seiner Umgebung und reicht jeden Aufruf über die gebundene Verbindung weiter. Die echten `claude`- und Codex-Läufe liefen mit dem Stand vor `pruef_snapshot` (zwei Werkzeuge); die Bindung war dieselbe. |
| `gateway.mjs` | Steht für den Dienst im Minimap-Hauptprozess: Token je Start, Einlösen, Bindung, Prüftab-Freigabe, Widerruf, Ablauf, Prüfung der Eingabe, Protokoll. Schreibt die `--mcp-config`-Datei in ein privates Temp-Verzeichnis, nie ins Projekt. |
| `negative.mjs` | Prüfungen ohne Modell über den MCP-Client des SDK. |
| `claude-runs.mjs` | Echte `claude -p`-Läufe (Haiku). |
| `bg-run.mjs`, `bg-rotate.mjs` | Terminal-Weg mit `claude --bg`, Fortsetzen, Token-Tausch. |
| `codex-app-server.mjs` | Codex App Server über stdio: `thread/start`, `thread/resume`, `mcpServerStatus/list`, ein Zug. |
| `codex-twins.mjs` | Ohne Modell: zählt, wie oft Codex den Studio-Server je Thread startet. |
| `snapshot.mjs` | Hashes der geschützten Pfade vor und nach. |
| `evidence/*.json`, `evidence/negative.txt` | Belege (Tokens als `<TOKEN>` ersetzt; geprüft: kein 43-stelliges Token in den Belegen). |
| `project/` | Wegwerf-Projektordner, Arbeitsverzeichnis aller Sessions. |

Rohausgaben liegen unter `spikes/design-studio-06/out/` (per `.gitignore` nicht eingecheckt).

## 2. Was gelaufen ist (Claude)

### 2.1 Druckmodus `claude -p` (Beleg: `evidence/claude-start.json`, `evidence/claude-resume-without-revoked-minimapFlags.json`)

Alle Läufe mit `-p --model haiku --output-format stream-json --verbose --max-budget-usd 0.10`, Prompt über stdin, Arbeitsverzeichnis `project/`. Beweis aus dem `init`-Ereignis von stream-json und dem Gateway-Protokoll, nicht aus dem Modelltext.

| Lauf | Befehl (gekürzt) | Ergebnis |
|---|---|---|
| r1 Start | `--session-id 61bbee2e-… --mcp-config <tmp>\mcp.json --strict-mcp-config --allowedTools mcp__studio__studio_ping mcp__studio__report_result` | `init.mcp_servers = [{name: studio, status: connected, source: dynamic}]`, Werkzeuge `mcp__studio__report_result`, `mcp__studio__studio_ping`, insgesamt 2 MCP-Werkzeuge. Modell ruft `studio_ping` und `report_result` auf; Gateway: `redeem bound`, `call studio_ping ok`, `call report_result ok`; Antwort `{"accepted":true,"feedback":"R1","state":"Zur Prüfung"}`. Kosten 0,0126 USD. |
| r2 Fortsetzen mit Konfiguration | `--resume 61bbee2e-… --mcp-config <neue Datei, neues Token> --strict-mcp-config --allowedTools …` | `studio: connected`, beide Werkzeuge gelistet, `studio_ping` ok mit neuem Grant. Dieselbe `session_id`. |
| r3 Fortsetzen ohne Konfiguration (Kontrolle) | `--resume 61bbee2e-… --allowedTools …` (bewusst ohne `--strict-mcp-config`) | 30 Server aus der Nutzerkonfiguration, 81 MCP-Werkzeuge, **kein** `studio`, kein `mcp__studio__*`. Modell antwortet „NO-TOOL“. Damit ist nichts in eine Konfiguration durchgesickert. |
| r4 Fortsetzen, Widerruf | wie r2; Gateway widerruft direkt nach dem Einlösen | Werkzeugergebnis `refused: revoked`; Gateway: `call … revoked`. |
| r5 Flags von Minimaps nativem Claude-Weg | `--setting-sources "" … --permission-mode dontAsk --permission-prompts none --strict-mcp-config --disallowedTools mcp__* --settings {"disableAllHooks":true} --resume … --mcp-config <datei> --tools Read,Glob,Grep` | Server `studio: connected`, aber **0** MCP-Werkzeuge in `init.tools`: `--disallowedTools mcp__*` aus `src/main/adapters/claude-provider/turns.ts` schaltet auch das Studio-Werkzeug ab. |

Gesamtkosten der fünf `-p`-Läufe etwa 0,08 USD.

### 2.2 Terminal-Weg `claude --bg` (Beleg: `evidence/claude-bg-rotate.json`, `evidence/claude-bg-attempt1-excerpt.json`, `evidence/claude-bg-resume-copy.json`)

Minimap startet Terminal-Sessions mit `claude --bg … -- <prompt>` (`newSessionArguments` in `src/shared/claude/claude-cli.ts`) und setzt sie mit `claude --bg --resume <ID>` oder `claude attach` fort (`src/main/sessions/resume.ts`). Eine `--bg`-Session ist eine interaktive Session im Daemon, an die sich ein Terminal anhängt; damit gilt der Befund auch für den interaktiven Start. `claude --help` führt `--mcp-config` und `--strict-mcp-config` ohne den Zusatz „only works with --print“.

| Schritt | Befehl | Ausgabe / Beleg |
|---|---|---|
| Start | `claude --bg --model=haiku --name=spike06-rotate --mcp-config <fester Pfad>\mcp.json --strict-mcp-config --allowedTools … -- "Call the tool studio_ping …"` | `backgrounded · 4b2055d3 · spike06-rotate`; Gateway `redeem bound` (ppid 53368 = `pid` der Session in `claude agents --json`), `call studio_ping ok` |
| Stopp, Token tauschen | `claude stop 4b2055d3`; Gateway widerruft Grant 1 (`superseded`), schreibt **dieselbe Datei** mit neuem Token | |
| Fortsetzen ohne Flags | `claude --bg --resume 4b2055d3-… -- "Call the tool studio_ping exactly once again …"` | `note: woke session 4b2055d3 with its saved options (--name, --mcp-config, --strict-mcp-config, --allowedTools, --model).` Dieselbe Session; Gateway `redeem bound` (ppid 36808 = neue `pid` laut `claude agents`), `call studio_ping ok` mit Grant 2 |
| Aufräumen | `claude stop`, `claude rm 4b2055d3` | `removed 4b2055d3` |

Erste Versuche (Befunde):

- Start `--bg` mit `--mcp-config` funktionierte schon im ersten Versuch (`claude-bg-attempt1-excerpt.json`: `redeem bound`, `call studio_ping ok`).
- `--bg` ignoriert `--session-id` (`claude-bg-attempt1-excerpt.json`): `warning: --bg manages the session id; ignoring --session-id`. Die Session-ID ist erst nach dem Start bekannt (kurze ID aus „backgrounded · …“, volle ID aus `claude agents --json`). Das Gateway bindet den Grant deshalb an den Start und trägt die Session-ID nach.
- Fortsetzen **mit** Flags (`claude-bg-resume-copy.json`): `note: background session 9d8f88f5 keeps its own saved options, so the flags you passed started a copy as 1e55e3d3. Without flags, the same command continues 9d8f88f5 itself.` Minimap macht laut `resume.ts` nie eine Kopie. Also darf der Terminal-Weg beim Fortsetzen kein `--mcp-config` übergeben.
- Ungeklärt: Die Kopie `1e55e3d3` löste ihr Token ein (`redeem bound`, 40 s nach dem Befehl), rief `studio_ping` aber in 120 s nicht auf (Zustand „working“). Nicht weiter untersucht; die Kopie ist ohnehin kein zulässiger Weg.

Alle drei Hintergrund-Sessions des Spikes (`9d8f88f5`, `1e55e3d3`, `4b2055d3`) wurden mit `claude rm` entfernt; eine Fehlbedienung (`ddc6a6f2`, `--resume` mit der ignorierten ID) ebenfalls.

### 2.3 Folge für den Terminal-Weg

- `--mcp-config` muss beim **ersten Start** der Session dabei sein. Eine Session, die ohne Studio-Konfiguration gestartet wurde, bekommt den Prüftab im Terminal-Weg nur über eine neue Session (Fortsetzen mit Flags = Kopie).
- Die Konfigurationsdatei hat einen **festen Pfad je Session** (in Minimaps App-Daten, nicht im Projekt). Vor jedem Wecken schreibt Minimap nur den Inhalt neu, mit neuem Token; der alte Grant wird widerrufen. Gezeigt in `bg-rotate.mjs` für `claude --bg --resume <ID>` ohne Flags. **Nicht gemessen:** Wecken über `claude attach <kurze ID>` (Minimaps Weg für eine im Hintergrund gestoppte Session; braucht ein Terminal). Die Meldung „woke session … with its saved options“ spricht dafür, dass `attach` dieselben gespeicherten Optionen nutzt; vor Ticket 20 an einem echten Terminal prüfen.
- Fehlt die Datei beim Wecken (Freigabe beendet, Umgebung gewechselt), startet die Session ohne Studio-Werkzeug weiter; das ist der gewollte Zustand „keine Freigabe“. Nicht gemessen: wie `claude` eine fehlende Datei meldet (Fehler oder stiller Ausfall) – vor Ticket 20 prüfen.

## 3. Bindung: Entwurf für das Gateway

Gezeigt in `gateway.mjs` und `studio-mcp.mjs`; geprüft in `negative.mjs` (Beleg `evidence/negative.txt`, 21/21 bestanden).

Zwei Ebenen: **Identität** (wer ruft: diese Session in dieser Umgebung, festgestellt durch das Token je Start) und **Prüftab-Freigabe** (was darf sie im Prüftab: Umfang und Ablauf). `report_result` braucht nur die Identität; Prüftab-Aktionen brauchen zusätzlich eine gültige Freigabe. So kann eine Session, die länger als 15 Minuten läuft, ihr Ergebnis noch melden, und eine Freigabe lässt sich erneuern, ohne die Session neu zu starten.

1. **Ein Token je Start.** Minimap erzeugt 32 zufällige Bytes und legt einen Grant an: Session (bei `--bg` nach dem Start nachgetragen), Umgebung (Wurzelpfad), Einlösefrist, Zustand. Das Token steht nur in der `env` der Konfigurationsdatei (privates Verzeichnis, Modus 0600), nicht in Argumenten und nicht im Projekt.
2. **Einmal einlösen.** Der Adapter verbindet sich beim Start mit der Pipe (`\\.\pipe\minimap-studio-<uuid>`), schickt Token, `pid`, `ppid`, `cwd`, und löscht das Token aus seiner Umgebung. Das Gateway bindet den Grant an **diese Verbindung**; die Identität gilt dann, solange die Verbindung besteht und nicht widerrufen ist. Ein zweites Einlösen wird als `replay` abgewiesen, ein Einlösen nach der Frist als `expired`. Codex startet den Server je Thread nur einmal, außer der Client fragt `mcpServerStatus/list` ohne `serverName` ab, während der Server noch startet (siehe 5); dafür gibt es im Spike die Option `siblings` (weitere Einlösung nur vom selben Elternprozess). Besser: Minimap vermeidet diese frühe Abfrage und bleibt bei einmaligem Einlösen.
3. **Autorität ist die Verbindung, nicht die Eingabe.** Eine `sessionId` in der Werkzeug-Eingabe autorisiert nichts; weicht sie ab, wird `foreign-session` abgewiesen. Ein Aufruf direkt an die Pipe ohne Einlösen, nur mit Session-ID, wird `not-bound` abgewiesen.
4. **Umgebung.** Startet der Adapter außerhalb der Umgebung des Grants (`cwd`), wird das Einlösen `wrong-environment` abgewiesen; Dateien in `report_result` außerhalb der Umgebung: `outside-environment`. Ein Wechsel der Umgebung in Minimap widerruft die Identität.
5. **Prüftab-Freigabe.** Der Nutzer erteilt sie in Minimap auf einer gebundenen Identität: Umfang („Nur beobachten“ / „Lesen und testen“), Ablauf höchstens 15 Minuten. Ohne Freigabe `no-approval`, nach Ablauf `approval-expired`, nach Widerruf `approval-revoked`; neue Freigabe (auch mit neuem Umfang) ist ohne Neustart möglich.
6. **Widerruf der Identität.** `revoked` (Nutzer, Crash), `superseded` (Umgebungswechsel, neuer Start mit neuem Token). Danach weder Prüftab-Aktionen noch `report_result`.
7. **Prozessbezug als Zusatzprüfung.** Die vom Adapter gemeldete `ppid` war in allen `--bg`-Läufen gleich der `pid`, die `claude agents --json` für die Session meldet. Minimap kann das gegenprüfen. Die Angabe stammt vom Adapter selbst und ist nur Plausibilität.
8. **Gründe aus geschlossener Menge:** `unknown-token`, `no-token`, `replay`, `already-bound`, `not-bound`, `expired`, `revoked`, `superseded`, `no-approval`, `approval-expired`, `approval-revoked`, `wrong-environment`, `foreign-session`, `outside-environment`, `invalid`, `unknown-tool`, `gateway-unreachable`, `gateway-gone`. Passt zum Muster „Ergebnisse statt Ausnahmen“ und zu Ticket 24 („abgewiesen und im Verlauf als Wort gezeigt“).

| Prüfung (ohne Modell) | Ergebnis |
|---|---|
| `tools/list` | `studio_ping,pruef_snapshot,report_result` |
| Ping, `report_result` mit gültigem Token | ok |
| fremde Session-ID in der Eingabe | `refused: foreign-session` |
| passende Session-ID in der Eingabe | ok (nur Abgleich, keine Autorisierung) |
| Datei außerhalb der Umgebung | `refused: outside-environment` |
| zweites Einlösen desselben Tokens | `refused: replay` |
| Aufruf nach Widerruf der Identität | `refused: revoked` |
| Token nach Einlösefrist | `refused: expired` |
| Prüftab-Aktion ohne / mit Freigabe | `refused: no-approval` / ok |
| Prüftab-Aktion nach Ablauf der Freigabe (3 s) | `refused: approval-expired`; `report_result` weiter ok |
| erneute Freigabe mit anderem Umfang | ok |
| Prüftab-Aktion nach Widerruf der Freigabe | `refused: approval-revoked`; `report_result` weiter ok |
| `report_result` nach Widerruf der Identität | `refused: superseded` |
| Adapter in anderer Umgebung | `refused: wrong-environment` |
| ohne Token / erfundenes Token | `refused: no-token` / `refused: unknown-token` |
| Pipe direkt, ohne Einlösen | `refused: not-bound` |

**Restrisiko:** Bis zum Einlösen ist das Token für jeden Prozess desselben Nutzers lesbar (Datei, Umgebung des Adapters), auch für Bash/Read der Session selbst. Das Einlösen erfolgt beim Start des Servers, also vor dem ersten Modellzug; ein späterer Diebstahl ist durch `replay` abgewehrt. Mit `siblings` hinge eine zweite Einlösung an der selbst gemeldeten `ppid`; deshalb ohne `siblings` bauen. Gegen einen bösartigen Prozess desselben Nutzers schützt das nicht vollständig; die Grenze ist dieselbe wie bei jeder lokalen IPC ohne Betriebssystem-Identität. Härtung für Ticket 20: Pipe nur für den eigenen Nutzer (Windows-ACL, Unix-Socket 0600), Datei nach dem Einlösen leeren (Terminal-Weg: erst vor dem nächsten Wecken neu füllen), Gegenprüfung `ppid` gegen bekannte Session-PID.

## 4. Geschützte Pfade vor und nach

Schnappschüsse: vorher 2026-12-11T23:10:14Z, nachher 23:33:41Z (`snapshot.mjs`; Rohdaten in `out/`, nicht eingecheckt). SHA-256 gekürzt.

| Pfad | vorher | nachher | Bewertung |
|---|---|---|---|
| `~/.claude/settings.json` | `d12fcf1dc724c8ea`, mtime 2026-12-09T01:02:32Z | `d12fcf1dc724c8ea`, mtime gleich | unverändert |
| `~/.claude/settings.local.json` | fehlt | fehlt | unverändert |
| `~/.codex/config.toml` | `45e339ef3a480256`, mtime 2026-12-11T20:04:33Z | `45e339ef3a480256`, mtime gleich | unverändert |
| `.claude/` des Worktrees (262 Dateien) | Sammel-Hash `f9631ed6bcb8a7f3` | `f9631ed6bcb8a7f3` | unverändert |
| `project/.claude/` | fehlt | fehlt | nicht angelegt |
| `.claude/settings*.json` des Hauptcheckouts `C:\Projects\Minimap` | fehlt | fehlt | nicht angelegt |
| `~/.claude.json` gesamt | `7c54f61bf047eddc` | `4d779a893b78975a` | geändert, siehe unten |
| `~/.claude.json` `mcpServers` (oberste Ebene) | `caa5ae0753711dea` | `caa5ae0753711dea` | unverändert |
| `~/.claude.json` `projects.*.mcpServers`/`enabled…`/`disabled…` | `61cfca3f5ef6b550` | `61cfca3f5ef6b550` | unverändert |
| `~/.claude.json` Projekteinträge | 110, keiner für den Spike-Ordner | 110, keiner für den Spike-Ordner | kein neuer Eintrag |

Schlüsselvergleich von `~/.claude.json` (Kopie vorher gegen nachher): geändert sind nur Laufzeitzähler und Caches (`numStartups`, `tipsHistory`, `cachedFeatureFlags`, `cachedGrowthBook…`, `pluginUsage`, `clientDataCacheSlots`, `cachedArtifactRoster` u. a.) und im Projekt `C:/Projects/Minimap` die `last*`-Statistik (`lastCost`, `lastSessionId` …). Die Datei wurde schon zwischen Schnappschuss und Kopie von anderen Sessions geschrieben (Größe 302 569 → 304 289 Byte vor dem ersten Lauf); die Änderungen sind also nicht allein dem Spike zuzuordnen. Vollständige Dateiliste der Änderungen (Listing mit Größe und mtime vorher/nachher; `~/.claude` bis Tiefe 2 ohne `projects/`, `file-history/`, `shell-snapshots/`, `paste-cache/`; `~/.codex` Tiefe 1):

- `~/.claude`: `.last-cleanup`, `daemon.log`, `daemon/roster.json`, `plugins/known_marketplaces.json`, `plugins/plugin-directory-cache-v2.json`, `plugins/signed-required-list.json`, `policy-limits.json.signature.json`, `policy-limits.json.stamp.json`, `remote-settings.json`, `remote-settings.json.signature.json`, `remote-settings.json.synced-at`, `sessions/<pid>.json` (2 Dateien), `backups/.claude.json.backup.*` (5 alte rotiert, 5 neue). `remote-settings.json` und `policy-limits.*` sind vom Server synchronisierte Vorgaben samt Signatur, keine Nutzereinstellungen; `settings.json` blieb byte-gleich.
- `~/.codex`: `.codex-global-state.sqlite`, `goals_1.sqlite-shm/-wal`, `logs_2.sqlite(-wal)`, `models_cache.json`, `state_5.sqlite(-wal)`, `thread_history_1.sqlite(-wal)`; `memories_1.sqlite-shm/-wal` verschwunden (SQLite-Checkpoint). `config.toml` byte-gleich. Transkripte der Spike-Sessions liegen wie bei jeder Session unter `~/.claude/projects/` und `~/.codex/sessions/`.

Fazit: Keine Konfiguration geändert. Laufzeitzustand schreiben die CLIs bei jeder Session selbst; das lässt sich mit keiner Startoption vermeiden und ist nicht Gegenstand von Q19.

## 5. Codex (gelaufen; Beleg `evidence/codex-app-server.json`)

**Null-Token-Prüfung CLI:** `codex mcp list -c 'mcp_servers.studio.command="node"' -c 'mcp_servers.studio.args=["…/studio-mcp.mjs"]'` listet `studio … enabled` neben den globalen Servern. `-c` ist in 0.175.0 als „Deprecated. Override a legacy configuration key.“ markiert; für Minimap zählt der App Server.

**App Server (Weg aus PR 20):** `codex app-server` über stdio, `initialize` ohne `experimentalApi`.

| Schritt | Parameter | Ergebnis |
|---|---|---|
| `thread/start` | `cwd`, `model: gpt-5.6-luna`, `approvalPolicy: never`, `sandbox: read-only`, `config.mcp_servers.studio = {command, args, env: {PIPE, TOKEN}, default_tools_approval_mode: "approve", tools: {studio_ping: {approval_mode: "approve"}, …}}` | Thread `01a26773-623d-…` |
| `mcpServerStatus/list {threadId}` | | `studio: connected`, Werkzeuge `studio_ping`, `report_result` |
| `turn/start` (effort low) | „Call the MCP tool studio_ping …“ | Item `mcpToolCall` `studio/studio_ping` `completed`, Ergebnis mit `pong` und Thread-ID |
| neuer Prozess, `thread/resume` mit `config` (neues Token) | | `studio: connected`; `mcpServer/tool/call studio_ping` ok; nach Widerruf `refused: revoked` |
| neuer Prozess, `thread/resume` ohne `config` | | `studio: null` |

Befunde:

- **Freigabe für MCP-Werkzeuge:** Erster Versuch ohne Freigabe-Modus endete mit `MCP tool call requires approval, but approval policy is never`. Mit `default_tools_approval_mode`/`tools.<name>.approval_mode = "approve"` im `config` des Threads läuft der Aufruf ohne Rückfrage. Für Ticket 20/24 heißt das: Freigabe in Minimap, nicht im Codex-Dialog; ohne Approve-Modus käme eine Elicitation-Anfrage (`mcpServer/elicitation/request`), die Minimap beantworten müsste.
- **Zweiter Serverprozess nur durch frühe Statusabfrage:** In beiden Läufen von `codex-app-server.mjs` startete Codex den Studio-Server zweimal mit demselben Elternprozess (erster Versuch: `bound`, dann `replay`). Nachgemessen ohne Modell (`codex-twins.mjs`, flüchtiger Thread): Ohne Abfrage direkt nach `thread/start` wird der Server **einmal** gestartet, auch nicht durch spätere `mcpServerStatus/list` mit oder ohne `serverName` (`evidence/codex-twins.json`). Fragt der Client `mcpServerStatus/list` ohne `serverName` sofort nach `thread/start` ab, startet ein zweiter (`evidence/codex-twins-early-list.json`: `bound`, `bound-sibling`). Folge: Minimap fragt den Status erst nach dem Start oder mit `serverName` ab und bleibt beim einmaligen Einlösen; `siblings` war nur ein Behelf im Spike.
- **Kein Gegenstück zu `--strict-mcp-config`:** Die sechs global konfigurierten Server des Nutzers laufen neben `studio`. Abschalten ginge je Thread mit `config.mcp_servers.<name>.enabled = false`, setzt aber die Namen voraus. Für den Prüftab unkritisch, weil die Freigabe am Gateway hängt.
- **Alternative ohne MCP (nur gelesen):** Das experimentelle Feld `dynamicTools` von `thread/start` (Schema mit `--experimental`) lässt den Client Werkzeuge selbst anbieten; Aufrufe kommen als `item/tool/call` über dieselbe JSON-RPC-Verbindung. Die Bindung wäre dann die Verbindung selbst, ohne Token und ohne Pipe. `thread/resume` hat kein `dynamicTools`; ob sie beim Fortsetzen erhalten bleiben, ist hier nicht gemessen. Experimentell, daher nicht als erster Weg.

## 6. Antigravity ACP (nur gelesen; nicht installiert, hier nicht messbar)

- ACP-Protokoll ([Session Setup](https://agentclientprotocol.com/protocol/session-setup)): `session/new` nimmt `cwd` und `mcpServers`, `session/load` und `session/resume` nehmen `sessionId`, `cwd` und `mcpServers`. Ein Stdio-Eintrag hat `name`, `command`, `args`, `env` (Liste von `{name, value}`). „All Agents MUST support connecting to MCP servers via stdio.“ HTTP/SSE über `mcpCapabilities`. Damit ist MCP je Session und je Fortsetzen im Protokoll vorgesehen; Token je Start passt ohne Änderung.
- Antigravity ([ACP für andere Editoren](https://antigravity.google/docs/ide/extensions/acp/)): nennt Laden, Fortsetzen, Auflisten und Schließen von Sessions und den Schalter `--process-per-session`, „Required for HTTP MCP servers that your editor configures“. Das spricht dafür, dass vom Client übergebene MCP-Server beachtet werden; Stdio ist dort nicht ausdrücklich genannt.
- Antigravity-MCP-Doku ([MCP](https://antigravity.google/docs/mcp)): Konfiguration global `~/.gemini/config/mcp_config.json` oder je Arbeitsbereich `<workspace>/.agents/mcp_config.json`; beides wäre eine Konfigurationsänderung und ist ausgeschlossen. Über ACP sagt die Seite nichts.
- Offen und vor dem Bau zu messen: ob `agy acp` `mcpServers` aus `session/new`/`session/resume` als Stdio-Server startet, ob es die Werkzeuge ohne eigene Rückfrage freigibt, wie oft es den Server startet, ob es zusätzlich globale Server lädt.

## 7. Entscheidung je Anbieter

| Anbieter | Weg | Stufe 3 (Prüftab-Werkzeug) | `report_result` je Start (Ticket 24) |
|---|---|---|---|
| Claude, Terminal (`--bg`) | `--mcp-config <fester Pfad je Session> --strict-mcp-config --allowedTools mcp__studio__…` beim ersten Start; Fortsetzen ohne Flags, Token durch Neuschreiben der Datei tauschen | **bauen** | **ja**, aber nur für Sessions, die das Studio selbst gestartet hat; sonst Dateiweg `## Ergebnis` |
| Claude, nativ (`-p`, PR 20 D) | `--mcp-config` je Zug mit neuem Token; `--disallowedTools mcp__*` muss für `mcp__studio__*` geöffnet werden (fremde Server sperrt schon `--strict-mcp-config`; dazu `--allowedTools mcp__studio__…`). Gelaufen ist r1–r4 ohne die übrigen Provider-Flags und r5 mit ihnen (Werkzeug gesperrt); die vorgeschlagene Kombination selbst ist **nicht gelaufen** | **bauen** | **ja** |
| Codex App Server | `config.mcp_servers.studio` in `thread/start` und `thread/resume`, mit `approval_mode: approve` für die Studio-Werkzeuge; keine frühe Statusabfrage ohne `serverName` | **bauen** | **ja** |
| Antigravity ACP | `mcpServers` in `session/new`/`session/resume` laut Protokoll | **entfällt bis zur Live-Prüfung** (nicht messbar heißt nach N15/Ticket 20 nicht grün; Fähigkeit „MCP“ bleibt aus, bis ein Mini-Spike mit `agy acp` grün ist) | **nein bis zur Live-Prüfung**; Dateiweg `## Ergebnis` |

## 8. Folgen für Tickets 20 und 24

**Ticket 20 (Prüftab und Freigabe):**

- Nicht entfallen lassen: 06 ist für Claude und Codex grün.
- Gateway mit dem Modell aus Abschnitt 3: Identität (Token je Start, einmal einlösen, Verbindung als Autorität) getrennt von der Prüftab-Freigabe (Umfang, Ablauf ≤ 15 Minuten, erneuerbar ohne Neustart, neuer Umfang = neue Freigabe). Ende der Freigabe bei Widerruf und Ablauf; Ende der Identität bei Crash, Umgebungswechsel und neuem Start (`superseded`). Gründe als geschlossene Menge.
- Terminal-Weg: Studio-Konfiguration nur beim ersten Start; fester Pfad je Session in den App-Daten, Inhalt vor jedem Wecken neu. Freigabe für eine fremd gestartete Session ist im Terminal-Weg nicht möglich; Aktion als Wort begründen (N15) oder „Neue Session …“ anbieten.
- Native Claude-Läufe: Deny `mcp__*` in `turns.ts` durch Erlaubnis nur für `mcp__studio__*` ersetzen; `--strict-mcp-config` bleibt.
- Codex: Approve-Modus je Studio-Werkzeug im Thread-`config`; `mcpServerStatus/list` nicht ohne `serverName` während des Starts (sonst zweiter Serverprozess).
- Neu zu messen vor dem Bau: Wecken über `claude attach` mit gespeicherten Optionen; Verhalten von `claude` bei fehlender Konfigurationsdatei beim Wecken; die vorgeschlagene Flag-Kombination des nativen Claude-Wegs; Antigravity-Mini-Spike.

**Ticket 24 (`report_result`):**

- `report_result` hängt nur an der Identität, nicht an der Prüftab-Freigabe; eine Session meldet ihr Ergebnis also auch nach Ablauf der Freigabe (geprüft in `negative.mjs`). Prüfung im Ergebnis bleibt „nicht geprüft“, wenn keine Freigabe bestand.
- Der Weg trägt `report_result` je Start: an der echten Claude-Session angenommen (`{"accepted":true,"state":"Zur Prüfung"}`), Abweisung fremder Session-ID und fremder Dateien gezeigt. Valibot-Prüfung gehört ins Gateway (der Spike prüft von Hand).
- Für Sessions ohne Studio-Start (Terminal) und für Antigravity bis zur Live-Prüfung bleibt der Dateiweg `## Ergebnis` (Q15).
- Haiku setzte die `sessionId` von sich aus in die Eingabe; das Gateway muss sie wie gezeigt nur abgleichen, nie als Autorisierung nutzen.

## 9. Gelaufen oder gelesen

- **Gelaufen:** `negative.mjs` (ohne Modell); fünf `claude -p`-Läufe (r1–r5); fünf `claude --bg`-Aufrufe in drei Läufen (Start und Fortsetzen mit ignorierter ID; Fortsetzen mit Flags = Kopie; Start und Fortsetzen ohne Flags mit Token-Tausch) plus `agents`, `stop`, `rm`; `codex mcp list` mit `-c` (ohne Modell); `codex app-server generate-json-schema` (auch `--experimental`); zwei Läufe von `codex-app-server.mjs` mit je einem Modellzug; zwei Läufe von `codex-twins.mjs` (ohne Modell, flüchtige Threads); Schnappschüsse. Nach den Läufen keine eigenen Prozesse und keine `minimap-studio-*`-Temp-Verzeichnisse übrig (geprüft).
- **Nur gelesen:** `claude --help`, `codex --help`, `codex mcp --help`, `codex app-server --help`, App-Server-Schema (`dynamicTools`, `item/tool/call`), ACP-Spezifikation, Antigravity-Doku (ACP, MCP), Minimap-Quellcode (`turns.ts`, `claude-cli.ts`, `resume.ts`, `claude-cli/index.ts`), PR 20 `spec.md`.
- **Offen geblieben:** zwei Codex-Threads aus `codex-app-server.mjs` (`01a26772-1f70-…`, `01a26773-623d-…`) stehen im Codex-Verlauf des Nutzers; der Spike-Ordner `spikes/` liegt nicht in den Lint-Ausnahmen (`eslint.config.js`, `.oxlintrc.json`), `npm run lint` auf diesem Branch würde die Spike-Skripte mitprüfen.
- **Nicht gemacht:** keine An- oder Abmeldung, kein `codex mcp add`, kein `--profile`, kein anderes `CODEX_HOME`, keine Vertrauensabfrage beantwortet, kein interaktives TUI gestartet.
