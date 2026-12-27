# Messung: Zustellung des einen Servers `minimap` (agenten-zugriff/23)

24. Dezember 2026, Windows 11 (10.0.26300) · Claude Code 2.1.355 (eigener Login, Modell Haiku 5.5, 14 Turns) · codex-cli 0.175.0 (eigenes leeres `CODEX_HOME`, ohne Anmeldung, Ersatzmodell) · Grundlage: [ADR 0047](../../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)

## Antworten

| Frage                                                                            | Antwort                                                                                                                                                                                             | Beleg                                     |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Claude nativ: kommt `minimap` über `mcp_set_servers` an, auch mit `--safe-mode`? | **Ja, beides.** `init` nennt genau `minimap` als `connected`, `view_show` läuft.                                                                                                                    | [C1, C2](#claude-nativ)                   |
| Erbt der MCP-Prozess Token und Tür aus der Umgebung des Turns?                   | **Ja.** Der Eintrag braucht kein `env`. `${VAR:-}` im Eintrag wird über `mcp_set_servers` **nicht** erweitert, der Server bekäme den Text selbst.                                                   | C1, C2, C3                                |
| Steht das Token in einer Befehlszeile?                                           | **Nein** (die Argumente jedes Laufs geprüft).                                                                                                                                                       | C1 bis C6                                 |
| `permissions.allow` mit `mcp__minimap__*`: ohne Rückfrage?                       | **Ja**, auch mit `--safe-mode`. Ohne die Regel kommt `can_use_tool` (Gegenprobe).                                                                                                                   | C1, C2, C4                                |
| Lässt `--tools` die MCP-Werkzeuge stehen?                                        | **Ja.** `--tools Read,Glob,Grep` ergibt diese drei und alle vier von `minimap`.                                                                                                                     | C1                                        |
| Erweitert Claude Code `${VAR:-}` in einer Datei für `--mcp-config`?              | **Ja**, gemessen mit `claude -p`.                                                                                                                                                                   | [P3](#datei-für---mcp-config-und-mcpjson) |
| Bekommt `claude --bg` `minimap` aus der Datei, und mit welchem Token? | **Ja, auch nach dem Wecken**, aber nur mit einem Token, das in der Datei steht. Die Umgebung des Aufrufs erreicht die Session nicht: `${VAR:-}` wird leer. | [B2](#claude---bg) |
| Gleicher Name in `.mcp.json` und `--mcp-config` (Claude)?                        | **Der Eintrag aus `--mcp-config` gewinnt ganz**; der des Projekts startet nicht. Gemessen mit `claude -p`, nicht mit `--bg`.                                                                        | P1, P2                                    |
| Codex: `config.mcp_servers` in `thread/start` und `thread/resume`?               | **Ja.** `mcpServerStatus/list` nennt `connected`, der Aufruf läuft, nach `resume` mit neuem Token.                                                                                                  | [X1](#codex)                              |
| Vergleich mit `-c … env_vars`?                                                   | Kommt genauso an. Der Unterschied liegt beim gleichen Namen im Projekt, siehe nächste Zeile.                                                                                                        | X2, X4                                    |
| Gleicher Name in `.codex/config.toml` des Projekts (Codex)?                      | **Codex mischt Schlüssel für Schlüssel.** Minimaps Schlüssel gewinnen, die übrigen des Projekts bleiben. Mit `url` im Projekt scheitert `thread/start`.                                             | X3 bis X7                                 |
| Beachtet Claude Code `tools/list_changed`?                                       | **Ja, ab dem nächsten Turn** desselben Prozesses. Die Liste holt es sofort, im laufenden Turn nannte das Modell das neue Werkzeug nicht (eine Beobachtung, C1). Ohne Meldung bleibt die alte Liste. | C1, C2, C3, C6                            |
| Beachtet Codex `tools/list_changed`?                                             | **Nein, auch nicht im nächsten Turn.** Die Liste gilt, bis der App Server neu startet.                                                                                                              | X1, X2                                    |
| Trägt die lokale Tür Aufrufe nebeneinander und einen Abbruch?                    | Nebeneinander **ja** (je Aufruf eine Verbindung), Abbruch **nein**. Am Rahmen fehlt dafür nichts.                                                                                                   | [Tür](#lokale-tür)                        |

## Widersprüche zur ADR 0047

1. **Entscheidung 4 („die neue `tools/list` beim nächsten Turn reicht, kein `list_changed`“) stimmt für Codex nicht.** Codex fragt `tools/list` einmal je App Server und ignoriert die Meldung. Minimap hält einen App Server je Unterhaltung (`src/main/adapters/codex/interactions.ts:3-6`). Schaltet jemand eine Erweiterung ab, bleiben ihre Werkzeuge dort sichtbar; ein Aufruf endet dann erst am Tor mit `extension-off`. Schaltet jemand sie ein, fehlen sie bis zum Neustart. Für Claude nativ stimmt die Entscheidung, weil jeder Turn einen neuen Prozess startet (`startPrint` in `src/main/adapters/claude-native/index.ts:173`). Eine lebende Terminal-Session von Claude dürfte `list_changed` brauchen (gefolgert aus C3, für `--bg` nicht gemessen).
2. **Entscheidung 8 („der eigene Eintrag gewinnt“) stimmt für Claude (gemessen mit `claude -p`), für Codex nur je Schlüssel.** Ein Eintrag `minimap` mit `url` in `.codex/config.toml` eines vertrauten Ordners verhindert den Start. Genau diesen Eintrag soll [Ticket 12](../../issues/12-einrichtung-minimap-app.md) schreiben.
3. **Entscheidung 9 trägt nicht.** Claude Code erweitert `${VAR:-}` in der Datei (P3), aber eine Session aus `claude --bg` sieht die Umgebung des Hintergrunddienstes, nicht die des Aufrufs (B2). Die Datei muss Token und Tür selbst tragen.

Die ADR nennt die Erweiterung von `${VAR:-}` in `--mcp-config` „unbelegt“ (Warum, Verworfen). Sie ist jetzt belegt. Der Grund gegen `--mcp-config` bei Claude nativ bleibt `--safe-mode`.

## Aufbau

- `server.mjs`: falscher Server `minimap` über stdio mit `view_show`, `extra_tool`, `slow_wait` (25 s, abbrechbar) und `swap_tools` (nimmt `extra_tool` weg, bringt `new_tool`, mit oder ohne `list_changed`). Er protokolliert Namen von Variablen und ob das Token einem Testwert gleicht, nie Werte. Testwert 1 gilt beim Start, Testwert 2 beim Fortsetzen.
- `claude-nativ.mjs`: Argumente wie `claude.chat` (`src/shared/cli-calls/claude.ts:95`), `mcp_set_servers` als erste Zeile auf stdin. Abweichungen: Modell Haiku, `--no-session-persistence`, ohne `--include-partial-messages`.
- `claude-datei.mjs`: Datei für `--mcp-config` ohne `--strict-mcp-config`, mit und ohne `.mcp.json`.
- `claude-bg.mjs`: der Terminal-Weg mit Wecken. Nur bis zur Abweisung gelaufen.
- `codex.mjs`: App Server mit eigenem `CODEX_HOME`. Ein lokaler Endpunkt spielt das Modell, hält je Anfrage die angebotenen Werkzeuge fest und ruft das gewünschte auf. So ist zu sehen, was ein Modell bekäme, ohne Anmeldung und Kontingent.

Aufruf: `SPIKE_DIR=<leerer Ordner> node claude-nativ.mjs …`; für Codex dazu `CODEX_JS=<…>/@openai/codex/bin/codex.js`. Die Köpfe der Skripte nennen die Schalter. Die Läufe C1 bis C5, P1 bis P3 und der erste Lauf von X1 beantworteten die unbekannte Anfrage `server/discover` mit `{}` statt mit `-32601` wie das SDK. X1 wurde danach vollständig wiederholt, für Claude `list_changed` (C6); die Ergebnisse waren gleich.

## Aufzeichnungen

### Claude nativ

**C1, ohne `--safe-mode`, Eintrag ohne `env`:**

```text
control_response  success  added: [minimap], errors: {}
init   mcp_servers: [{ name: minimap, status: connected, source: dynamic }]
       tools: Glob, Grep, Read, mcp__minimap__{extra_tool, slow_wait, swap_tools, view_show}
Server start   token = Testwert 1, Tür = Testwert, Variablen: MINIMAP_AGENT_DOOR, MINIMAP_AGENT_TOKEN
Turn 1  mcp__minimap__view_show → „view_show ok, mark=app“, keine Rückfrage
Turn 2  08:06:49.264 list_changed gesendet · .274 <- tools/list
        im selben Turn nach new_tool gefragt → „NONE“
```

**C2, mit `--safe-mode`, Eintrag ohne `env`:** `init` und Server wie C1, `view_show` ohne Rückfrage.

```text
Turn 2  swap_tools(notify) → 08:07:12.674 list_changed · .679 <- tools/list
Turn 3  init: … new_tool, slow_wait, swap_tools, view_show (extra_tool fehlt)
        mcp__minimap__new_tool → „new_tool ok“
```

**C3, Eintrag mit `env: { MINIMAP_AGENT_TOKEN: "${MINIMAP_AGENT_TOKEN:-}" }`:** Der Server meldet `token = nicht erweitert`. Dazu die stille Änderung: `swap_tools` ohne Meldung, kein neues `tools/list`; das `init` von Turn 2 nennt weiter `extra_tool`, `new_tool` fehlt.

**C4, ohne `permissions.allow`:** `control_request can_use_tool mcp__minimap__view_show`; abgelehnt, kein Aufruf am Server.

**C5, Abbruch:** `slow_wait` läuft, der Treiber schickt `interrupt`.

```text
08:07:40.099 interrupt · .134 <- notifications/cancelled { requestId: 2, reason: "AbortError: remote-cancel" } · .181 Server beendet
```

**C6, Wiederholung mit `-32601` auf `server/discover`:** `list_changed` → 27 ms später `tools/list`; Turn 2 nennt und ruft `new_tool`.

### Was ohne `--safe-mode` wirkt

25. Dezember 2026, Claude Code 2.1.355, Windows 11. Skript: [`ohne-safe-mode.mjs`](ohne-safe-mode.mjs). Eigenes Zuhause und eigenes `CLAUDE_CONFIG_DIR` voller Marken, Wegwerf-Projekt mit denselben Arten in `.claude/`, als vertraut eingetragen. Die Argumente sind die Aufzeichnungen `lesen-server.json` und `voll-server.json` (`fixtures/cli-aufrufe/claude-chat/`). Ein Ersatz für die Messages-API auf `127.0.0.1` zeichnet jede Anfrage auf: kein Modell, keine Anmeldung. Alle Pfade des Nutzerprofils zeigten in den Messordner; unter `~/.claude/projects` entstand kein Ordner für das Wegwerf-Projekt. Je Lauf 14 Turns (Text, sieben Lesezugriffe, sechs Slash-Befehle), Ende mit Code 0.

Abweichungen vom echten Start: `ANTHROPIC_BASE_URL` und ein ausgedachter Schlüssel, `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` und `DISABLE_AUTOUPDATER`. Der Messordner darf nicht im Scratchpad einer Session liegen: Von dort lädt Claude Code nie eine `CLAUDE.md`.

| Lauf | Was von den Marken wirkt |
| --- | --- |
| S0 Kontrolle: nur `-p` mit stream-json | alles: `CLAUDE.md` (Nutzer, Projekt, lokal, Ober- und Unterordner), `rules/`, Gedächtnis, Befehle, Skills, Agenten, Plugin, Ausgabestil, Modell, Regeln `allow` und `deny`, 16 Hooks (4 Quellen × 4 Ereignisse), 4 fremde MCP-Server |
| S1 Kontrolle mit `--safe-mode` | aus `settings.json` weiter: Regeln `allow` und `deny`, Modell, Name des Ausgabestils (sein Text nicht). Das Plugin steht noch im `init`, wirkt aber nicht. Sonst nichts |
| S2 Kontrolle mit `--setting-sources ''` | nur das Gedächtnis (`MEMORY.md`) |
| S3 `lesen` und `voll`, wie heute | **nichts** |
| S4 `lesen` und `voll` mit `--safe-mode` | nichts. Erste Anfrage ans Modell zeichengleich mit S3 (ohne IDs); im `init` fehlt nur der eingebaute Agent `statusline-setup` |
| S5 `voll` ohne `--setting-sources ''` | `CLAUDE.md` (alle fünf), `rules/`, Ausgabestil, Modell, Regeln `deny`; Agenten und Plugin im `init`, aber ohne Werkzeug `Agent` und `Skill` nicht beim Modell |
| S6 `voll` ohne `--setting-sources ''` und ohne `disableAllHooks` | wie S5, dazu alle 16 Hooks |
| S7 `voll` ohne `--setting-sources ''` und ohne `--disable-slash-commands` | wie S5, dazu ersetzt die CLI `/befehl` und `/skill` durch den Inhalt der Datei |
| S8 `voll` ohne `--strict-mcp-config`, ohne `disableAllHooks` oder ohne `--disable-slash-commands` (je einzeln) | nichts; ohne den letzten nennt `init` 44 eingebaute Befehle und 16 eingebaute Skills |
| S9 `voll` ohne `autoMemoryEnabled: false` | das Gedächtnis |
| S10 `lesen` ohne `--setting-sources ''`, auch ohne `disableAllHooks` | nichts |
| S11 `lesen` ohne `--setting-sources ''` und ohne `--restricted` | wie S5; `--restricted` hält es in S10 also allein fern |
| S12 `turn`: Agenten-Turn (`claude-turn/lesen.json`, ohne `--json-schema`, Eingabe als stream-json) | nichts |
| S13 `turn` ohne `autoMemoryEnabled: false`, der Stand davor | das Gedächtnis |

In S5 bis S7 startet kein fremder MCP-Server: `--strict-mcp-config` hält sie allein fern, `--setting-sources ''` ebenso (S2, S8).

`AGENTS.md`: 2.1.355 nennt ein eingebautes Plugin `cc-plugin-agents-md`. Eine `AGENTS.md` kam in keinem Lauf ans Modell, auch nicht in der Kontrolle ohne `CLAUDE.md` im Projekt. Damit ist nicht belegt, welches Argument sie fernhielte, sobald die CLI sie liest.

Verwaltete Richtlinien: nicht gemessen. Die Variable `CLAUDE_CODE_MANAGED_SETTINGS_PATH` steht im Programm, wirkte in zwei Versuchen (Ordner, Datei) aber nicht; Systemordner und Registrierung blieben unberührt. Laut `claude --help` gelten sie mit `--safe-mode` und mit `--restricted` weiter, die Hooks verwalteter Plugins mit `--safe-mode` auch.

### Datei für `--mcp-config` und `.mcp.json`

`claude -p` ohne `--strict-mcp-config`; `.mcp.json` freigegeben mit `enableAllProjectMcpServers` in `--settings` dieses Aufrufs. Ohne `--strict-mcp-config` standen im `init` auch 21 MCP-Server des Nutzers; das gilt ebenso für den Terminal-Weg.

| Lauf | Quellen               | Gestartet                                                                          | Antwort        |
| ---- | --------------------- | ---------------------------------------------------------------------------------- | -------------- |
| P1   | nur `.mcp.json`       | `projekt` (`source: project`)                                                      | `mark=projekt` |
| P2   | `.mcp.json` und Datei | nur `app` (`source: dynamic`)                                                      | `mark=app`     |
| P3   | nur Datei             | `app` mit `${VAR:-}` → Testwert 1; zweiter Server ohne `env` → Testwert 1 (geerbt) | `mark=app`     |

### `claude --bg`

**B1:** `claude --bg --model=haiku --name=… --allowedTools mcp__minimap__* --mcp-config=<Datei> -- <Prompt>` endet mit Code 1: `Workspace not trusted. Run claude in <Ordner> once and accept the trust prompt, then retry.` Es entstand keine Session.

**B2, nachgeholt am 2026-12-24** in einem leeren, von Git ignorierten Ordner dieses Projekts, dem der Nutzer schon vertraut (`node claude-bg.mjs b1-datei`, zwei Turns, Session danach beendet und entfernt):

```text
Start     app (${VAR:-} in env)  connected · token = leer · view_show gerufen
          app-ohne-env           connected · token = fehlt, Tür = fehlt
Wecken    claude --bg --resume mit anderem Testwert in der Umgebung
          „woke session … with its saved options (--name, --allowedTools, --mcp-config, --model)“
          app: token = leer · view_show gerufen · app-ohne-env: token = fehlt
```

Beide Server sahen `MINIMAP_MCP_PORT` und `MINIMAP_MCP_TOKEN`, die der Treiber aus der Umgebung des Aufrufs entfernt hatte: Die Session erbt die Umgebung des Hintergrunddienstes.

### Codex

Der App Server startet mit `app-server --listen stdio://` wie in `src/main/adapters/codex/process.ts`. Abweichungen: eigener Modellanbieter in `config.toml` statt `openai_chatgpt_plan`, keiner der übrigen `-c`-Einträge des Chats (`src/shared/cli-calls/codex.ts:188-206`). Thread `approvalPolicy: never`, `sandbox: read-only`.

**X1, `config.mcp_servers` im Thread** (`command`, `args`, `env` mit Token und Tür, `cwd`, `default_tools_approval_mode: approve`):

```text
thread/start ok · mcpServerStatus/list { serverName: minimap } → connected, 4 Werkzeuge
Server start   token = Testwert 1, cwd = Arbeitsordner
Turn  view_show → completed „view_show ok, mark=app“, keine Rückfrage
swap_tools still          → nächster Turn bietet weiter extra_tool an, kein new_tool; Status ebenso
swap_tools + list_changed → kein tools/list am Server; nächster Turn und Status unverändert
slow_wait, turn/interrupt 08:10:58.750 → .811 <- notifications/cancelled { reason: "MCP request cancelled by caller" }
config/mcpServer/reload   → kein Neustart des Servers, kein tools/list
neuer App Server, thread/resume mit neuem config → connected, token = Testwert 2, „mark=app-resume“
```

**X2, `-c mcp_servers.minimap.{command,args,env_vars}` (heute):** dieselben Ergebnisse, auch bei `list_changed`, Abbruch, `reload` und `thread/resume`. In beiden Fällen steht kein Token in den Argumenten, und keine Datei im `CODEX_HOME` enthielt danach den Testwert.

**`minimap` auch in `.codex/config.toml` eines vertrauten Ordners:**

| Lauf | Eintrag des Projekts                                        | Thread-`config`                                                | `-c`                                                 |
| ---- | ----------------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------- |
| X3   | stdio, `env.MINIMAP_PROJEKT_EXTRA`                          | `mark=app`, die fremde Variable kommt dazu                     | gleich                                               |
| X4   | stdio, `env.MINIMAP_AGENT_DOOR = "fremde-tuer"`             | Tür = Testwert (Minimap gewinnt)                               | **Tür fremd, Token von Minimap** (der Weg von heute) |
| X5   | `url = …`                                                   | **`thread/start` scheitert:** `url is not supported for stdio` | **ebenso**                                           |
| X6   | stdio, `enabled = false`                                    | Status `disabled`, keine Werkzeuge                             | ebenso                                               |
| X7   | wie X6 oder X5, Thread mit `enabled: true` bzw. `url: null` | `enabled: true` hilft (`connected`), `url: null` hilft nicht   | –                                                    |

- X4 setzt einen vertrauten Ordner voraus, und dessen Konfiguration darf ohnehin Befehle starten. Trotzdem soll das Token nicht an eine fremde Tür gehen.
- Ist der Ordner in `CODEX_HOME` nicht vertraut, zählt die Datei des Projekts nicht (X5 wiederholt: `connected`, `mark=app`).
- `codex mcp get minimap --json -c …` zeigt dieselbe Mischung ohne App Server. Mit `-c mcp_servers.minimap.env.MINIMAP_AGENT_DOOR="…"` gewinnt Minimaps Tür. Mit `url` im Projekt endet schon `codex mcp list` mit demselben Fehler.

## Lokale Tür

Gelesen am Stand `5af760762`, nicht gemessen.

- **Nebeneinander geht es heute, über mehrere Verbindungen.** `ask` öffnet je Aufruf eine eigene Verbindung (`src/main/adapters/agent-api-door/client.ts:60-85,97-101`), und `serve.ts:71-79` wartet auf keinen anderen Aufruf. Auf einer Verbindung antwortet die Tür der Reihe nach: `host.ts:95-101` übergibt kein `ordered: false`, die Vorgabe ist geordnet (`src/main/adapters/pipe-lines.ts:86-98,159`). Die Pipe der Interaktionen setzt `ordered: false` (`src/main/adapters/interactions-mcp/host.ts:13`).
- **Ein Abbruch kommt nirgends an.** Beide CLIs schicken `notifications/cancelled` (C5, X1), aber der Server nutzt das Signal des SDK nicht (`src/main/adapters/agent-api-stdio/serve.ts:41-43`). `ask(frame)` nimmt keins (`src/main/ports/agent-api-door.ts:44`). Schließt eine Verbindung, ruft `pipe-lines.ts:79` zwar `peer.closed`, die Tür gibt aber nur `receive` (`host.ts:100`). `door.ts:30` und `gate.ts:49-52,128` kennen kein Signal: Ein Handler liefe bis zum Ende weiter.
- **Die Fristen sind gleich.** Der Client wartet 30 s (`client.ts:19`), `wait_for_response` ebenso lang (`src/shared/interactions/interaction.ts:39`). Eine volle Wartezeit kann als `no-answer` enden.

**Vorschlag:** Bei einer Verbindung je Aufruf bleiben; **die Verbindung zu schließen ist der Abbruch.** Dann braucht `door-frames.ts` weder Kennung noch einen Rahmen `cancel`, und auch ein beendeter MCP-Prozess bricht seine Aufrufe ab.

1. `serve.ts:41`: `extra.signal` an `answer` und weiter an `door.ask(frame, signal)`.
2. `client.ts:60-85`: Bei `abort` den Socket schließen. Die Frist je Aufruf ist die längste Wartezeit der Operation plus Reserve.
3. `host.ts:100`: Je Verbindung ein `AbortController`, `closed` bricht ihn ab; `AgentDoorAnswer` (`src/main/ports/agent-api-door.ts:18`) bekommt das Signal.
4. `door.ts:24-30`, `gate.ts:49-52,128,135`: Signal bis zum Handler, zusammengeführt mit dem Ende des Tokens und dem Abschalten der Erweiterung.
5. Konformitätssuite `tests/agent-door/conformance.ts`: zwei Aufrufe zugleich, der kurze antwortet zuerst; Schließen bricht den Handler ab.

Der Nachtrag zu ADR 0024 braucht dazu einen Satz (Schließen heißt Abbruch), die Fassung steigt dafür nicht.

## Nicht gemessen

- **`list_changed` in einer lebenden Session aus `claude --bg`:** B2 prüft Datei, Umgebung und Wecken, nicht die geänderte Liste.
- **Codex mit echtem Modell und Anmeldung:** Gemessen ist, was Codex anbietet und ausführt, nicht, ob ein Modell das Werkzeug wählt.
- **Codex im Terminal (TUI):** nur über `codex mcp get` und `mcp list` mit `-c`.
- **Codex mit `workspace-write`:** ob Codex den Ordner dabei selbst als vertraut einträgt; dann zählte `.codex/config.toml` auch im Chat von Minimap.
- **macOS und Linux:** Vererbung der Umgebung nur unter Windows gemessen.
- **Der echte Server** (`--minimap-mcp-server=minimap`) lief nicht mit.

## Folgen für die Tickets

**25 (ein Token je Session)**

- Claude nativ: Das Token bleibt nur in der Umgebung des Turns, der Eintrag trägt keins.
- Codex: Mit dem Weg über den Thread steht das Token in `env` des `config`, je `thread/start` und `thread/resume` neu. Heute vergibt `src/main/adapters/codex/process.ts:91-92` es je App Server. Ob die Shell von Codex es weiter für die CLI `minimap` braucht, muss 27 festlegen; dann bleibt es zusätzlich in der Umgebung.
- `lasting`/`bind` für `claude --bg` bleibt nötig. Das Token kommt nicht über die Umgebung an (B2), es steht in der Datei.

**26 (Interaktionen als Operationen)**

- `src/main/adapters/agent-api-stdio/serve.ts:34-40` berechnet die Werkzeuge einmal je Prozess. Für Claude nativ genügt das, wenn die Liste beim Start vom Aufrufer abhängt.
- Codex sieht eine geänderte Liste erst mit neuem App Server. Vorschlag: Ändert sich die Wahl für den Ordner, beendet Minimap den App Server vor dem nächsten Turn und setzt mit `thread/resume` fort (`src/main/adapters/codex/runtime.ts:204-212`). Bis dahin hält `extension-off` am Tor.
- Für lebende Terminal-Sessions von Claude sollte der Server `listChanged` erklären und die Meldung schicken. Das widerspricht Entscheidung 4 und braucht eine Entscheidung.

**27 (ein Zustellweg je Anbieter)**

- Claude nativ: `serversRequest` (`src/main/adapters/claude-native/request.ts:90`) bekommt `minimap` **ohne `env`**. `claudeSessionServerConfig` (`src/shared/agent-api/session-server.ts:59-64`) mit `${VAR:-}` darf nicht in diese Anfrage; sie passt nur für Dateien. `--mcp-config` bleibt immer leer (`src/shared/cli-calls/claude.ts:204`).
- `permissions.allow` (`claude.ts:148,203`) genügt; `--allowedTools` (`claude.ts:127,205`) kann weg.
- `src/main/app/session-servers.ts:32`: Die Ausnahme für `claudeSafeMode` kann weg.
- Codex: `codexThreadConfig` (`src/shared/cli-calls/codex.ts:95-114`) für `minimap`, mit Token **und Tür** in `env` und mit `enabled: true`. Damit gewinnt Minimap gegen X4 und X6. Die Einträge `codex.ts:207-209` können danach weg; der neue Weg ist belegt.
- Codex im Terminal (`-c`): die Tür als `-c mcp_servers.minimap.env.MINIMAP_AGENT_DOOR=…` (kein Geheimnis), nur das Token über `env_vars`, dazu `enabled=true`.
- `url` im Projekt lässt sich nicht überschreiben (X5). Entweder heißt der Eintrag aus Ticket 12 in `.codex/config.toml` anders, wie `minimap-extensions` und `minimap-inbox` (`src/main/mcp-endpoint/project/codex-toml.ts:3`), oder Minimap erkennt ihn vor dem Start und nennt den Grund. Empfohlen: anderer Name. **Das braucht eine Entscheidung vor 12 und 27.**
- Terminal-Weg von Claude: Token und Tür stehen in der Datei je Session (B2, Entscheidung des Nutzers vom 2026-12-24).

**30 (Einzelheit, Abbruch, Wartezeit)**

- Beide CLIs melden den Abbruch als `notifications/cancelled`; die fünf Schritte unter [Lokale Tür](#lokale-tür) sind der Umfang. Am Rahmen ändert sich nur `detail`: `doorReplySchema` (`src/shared/agent-api/door-frames.ts:73`), `envelopeOfReply` (`:86-90`), `refusedReply` (`:93`), `doorReplyOf` (`:100`) und `answerOfDoorReply` (`:124`).
