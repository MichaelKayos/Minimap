---
title: "Werkzeuge von Agenten"
description: "Agenten bauen Werkzeuge, die andere Agenten nutzen können. Ein Werkzeug bringt seine Rechte mit, gibt aber nie mehr, als der aufrufende Agent schon darf."
epic: "agentic-development"
---

# Werkzeuge von Agenten

Ein Agent soll ein Werkzeug bauen dürfen, das andere Agenten später nutzen, ähnlich wie der Code Mode von Claude Code. Das Werkzeug bringt seine eigenen Rechte mit. Die Idee kam am 18. Dezember 2026 vom Product Owner während der Harness-Recherche.

**Stand 23. Dezember 2026.** Idee mit Rechercheergebnis und Spike. Der Nutzer hat am 23. Dezember entschieden: Dass Agenten eigene Werkzeuge als deklarative Daten bauen, bleibt als eine offene Frage stehen ([02](issues/02-rechte-eines-werkzeugs-grillen.md)). [03](issues/03-werkzeugregister.md) und [04](issues/04-werkzeuge-in-nativen-sessions-ohne-safe-mode.md) entfallen. Die Grundsätze stehen in [Agent Harness](../agent-harness/spec.md).

## Was die Recherche zeigt

- **Code Mode ist etwas anderes.** Laut Doku (experimentell, nicht selbst geprüft) schreibt das Modell in Claude Code Wegwerf-Code, der vorhandene Werkzeuge unter deren Regeln aufruft. Gespeichert und geteilt wird nichts. Näher an der Idee sind Skills, die ein Agent anlegt, und Anthropics Muster „Code als Skill speichern“.
- **Mitgebrachte Rechte dürfen nicht erweitern.** Bringt ein Werkzeug Rechte mit, die der Aufrufer nicht hat, handelt ein eingeschränkter Agent mit fremden Rechten. Skills mit `allowed-tools` tun laut Doku genau das (noch nicht selbst geprüft, siehe [02](issues/02-rechte-eines-werkzeugs-grillen.md)). Beschreibungen und Ausgaben eines Werkzeugs sind zudem ein Kanal für eingeschleuste Anweisungen. Darum gilt: Das wirksame Recht ist die Schnittmenge aus Werkzeug und Aufrufer, wie ADR 0020 es für die Agent-Inbox schon festlegt.
- **Durchsetzbar nur über Minimap.** Ein Recht lässt sich nur prüfen, wo die Wirkung durch Minimaps Gateway läuft (Studio-Muster: stdio-MCP-Server je Lauf, Prüfung von Token, Freigabe und Session) oder wo Minimap das Werkzeug selbst ausführt.
- **Nur deklarativ.** Werkzeuge als Code liefen mit allen Rechten des Nutzers und widersprechen dem Grundsatz „Aus Projektdateien wird kein Code ausgeführt“. Deklarative Werkzeuge (Daten mit Schema, ausgeführt von Minimap) passen.
- **Erreichbar nur für Sessions, die Minimap startet.** Claude Code nimmt MCP-Server nur beim Start über `--mcp-config` und `--allowedTools`. Codex bekommt Host-Werkzeuge in Draft-PR #111 über `dynamicTools`, derzeit nur mit einer experimentellen API und einer festen Codex-Version.

## Gebaute Grundlage: das Werkzeugregister der Ollama-Schleife

Stand 19. Dezember 2026. Für Ollama führt Minimap die Schleife selbst ([ADR 0029](../../docs/adr/0029-ollama-als-eigener-anbieter.md)) und hat dafür ein Register gebaut ([ollama-integration](../ollama-integration/spec.md) G8, G28, Tickets 05, 10, 11). Es gilt nur für die eigene Schleife (G28). Minimaps eigene Werkzeuge stehen im Katalog der Agenten-API (ADR 0034).

- **Geschlossene Quellen:** `ToolSource = 'own' | 'extensions' | 'studio' | 'mail' | 'foreign-mcp'` (`src/shared/local-agent/tools.ts:17`). `own` sind die fünf eigenen Werkzeuge (G14), `extensions`, `studio` und `mail` Minimaps eigene MCP-Werkzeuge direkt im Prozess, ohne stdio-Server ([ollama-integration/10](../ollama-integration/issues/10-minimap-mcp-werkzeuge.md)), `foreign-mcp` die selbst eingetragener Server ([ollama-integration/11](../ollama-integration/issues/11-mcp-client-eigene-server.md)).
- **Freigabe je Quelle:** Ein Werkzeug aus `foreign-mcp` hat per Typ immer `approval: 'required'`, `readOnlyHint` zählt nicht (G13, `src/main/local-agent/registry.ts:14–17`). Bei gleichem Namen gilt das erste Werkzeug, die eigenen stehen vorn (`registry.ts:65–70`).
- **Erlaubnis für die Session:** „Für diese Session erlauben“ je Werkzeug, nur im Speicher, nie gespeichert (G15, `src/main/sessions/native-answers.ts:20`); bei fremden Werkzeugen gebunden an den Fingerabdruck des Servereintrags, der bei geändertem Befehl, Argumenten, Umgebung oder Adresse erlischt (G35, `src/shared/sessions/native-grants.ts:6–9`, `src/main/local-agent/foreign-tools.ts:15`).
- **Rechteregel:** Für fremde Werkzeuge gilt die Schnittmenge aus Werkzeug und Session wie oben (G28). Fremde MCP-Server laufen trotzdem mit den Rechten des Nutzers und sind nicht auf den Arbeitsordner begrenzt (G38).
- **Studio:** `report_result` ist als Quelle `studio` verdrahtet, aber erst erreichbar, wenn das Studio Ollama-Sessions startet ([ollama-integration/18](../ollama-integration/issues/18-studio-freigabe-im-prozess.md), [19](../ollama-integration/issues/19-studio-startet-ollama.md); G38).

## Seither entschieden

- **Katalog und ein Server** ([ADR 0034](../../docs/adr/0034-agenten-api-nach-anwendungsfaellen.md), [ADR 0047](../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)): Minimaps Werkzeuge sind Operationen der Agenten-API und erreichen Sessions über den Server `minimap`. Das Recht eines Aufrufers ist seine Stufe.
- **Kern-Erweiterungen** sollen Operationen beitragen ([agenten-zugriff/24](../agenten-zugriff/issues/24-operationen-aus-kern-erweiterungen.md), noch nicht gebaut). Für Erweiterungen von Nutzern ist das nicht vorgesehen.
- **#49, #75 und #111** sind gemergt. Keiner davon lässt Agenten eigene Werkzeuge für andere Agenten anlegen.

## Offene Fragen

- Wie kommt ein von einem Agenten gebautes Werkzeug in den Katalog der Agenten-API? Was dafür schon feststeht, nennt [02](issues/02-rechte-eines-werkzeugs-grillen.md). Der Spike unten zeigt, dass ein deklaratives Werkzeug hinter einem Gateway geht.

## Ergebnis des Spikes

Spike [01](issues/01-spike-deklaratives-werkzeug.md) vom 19. Dezember 2026, Wegwerf-Code unter [`research/spike-01/`](research/spike-01/), Claude Code 2.1.353, Codex CLI 0.175.0, Windows 11. Nichts davon liegt unter `src/`.

**Aufbau.** Der Aufbau folgt dem Studio-Muster, in Node ohne Pakete:

- `tools/read_scratch_file.json` ist ein Werkzeug als Daten. Es bringt Name, Beschreibung, Eingabeschema, die Rechte `["read:.scratch"]` und eine Aktion aus geschlossener Menge mit (`read-text`). Ausführbaren Code enthält es nicht.
- `gateway.mjs` steht für den Hauptprozess. Es lauscht an einer benannten Pipe und gibt je Aufrufer ein Einmal-Token mit dessen Rechten aus. Jeden Aufruf prüft und führt es selbst aus und schreibt ein JSONL-Protokoll.
- `server.mjs` ist der MCP-Prozess über stdio. Er hat keine eigenen Rechte, löst das Token einmal ein und reicht `tools/list` und `tools/call` nur weiter.

Ein Recht heißt `<verb>:<bereich>`, mit `read` oder `write` und einem relativen Pfad ohne `..`. Das wirksame Recht ist die Schnittmenge: Je Paar mit gleichem Verb gilt der engere Bereich, wenn einer im anderen liegt. Der Pfad wird vor der Prüfung aufgelöst, auch `..` und Links. `.scratch-x/` liegt nicht in `.scratch`. Ein Werkzeug, dessen Schnittmenge mit den Rechten des Aufrufers leer ist, erscheint nicht in `tools/list`.

Für eine Ablehnung gibt es diese Gründe: `token-missing`, `token-invalid`, `gateway-unreachable`, `gateway-gone`, `tool-unknown`, `input-invalid`, `path-outside-environment`, `tool-lacks-right`, `caller-lacks-right`, `not-found`, `too-large`.

**Was funktioniert hat.**

- **Gateway und Ablehnung.** `node probe.mjs` spricht MCP über stdio: `initialize`, `tools/list` und `tools/call`. Alle 19 Fälle gingen wie erwartet aus. Ein Aufrufer mit `read:.scratch/agentenwerkzeuge` darf das Werkzeug mit `read:.scratch` nur in seinem engeren Bereich nutzen. Für `.scratch/agent-harness/…` bekommt er `caller-lacks-right`. Ein Aufrufer mit dem ganzen Projekt bekommt für `docs/…` `tool-lacks-right`, auch über `.scratch/../package.json` und `.scratch-x/`. Ohne Leserecht ist die Liste leer, und ein Aufruf endet mit `caller-lacks-right`. Ein zweites Einlösen desselben Tokens endet mit `token-invalid`. Belege: `evidence/gateway-probe.log` und `evidence/probe-transcript.jsonl`.
- **`--bg`-Session, echter Lauf mit Haiku.** Gestartet wurde mit `claude -p`, nicht mit `claude --bg`, damit kein Hintergrundjob in der Liste des Nutzers zurückbleibt. Für MCP zählen dieselben drei Argumente wie bei `studioStartArguments` (`shared/studio/studio-tool.ts`), mit denen `newSessionArguments` eine `--bg`-Session startet: `--mcp-config <datei> --strict-mcp-config --allowedTools mcp__spike__read_scratch_file`. `mcpArgs` in `claude-provider/turns.ts` nutzt sie ebenso. Dazu kamen `--permission-mode dontAsk --no-session-persistence`. `--safe-mode` steht in keinem der beiden Argumentsätze. Beim init meldet Claude den Server `spike` als `connected` (`source: dynamic`). Das Modell holt das Werkzeug über `ToolSearch` (zurückgestellte MCP-Werkzeuge) und ruft es zweimal auf. Der erste Aufruf wird erlaubt, der zweite mit `refused: caller-lacks-right` abgelehnt. Das Gateway-Protokoll zeigt beide Aufrufe mit Werkzeugrecht, Aufruferrecht, Schnittmenge und Grund. Beleg: `evidence/real-check.json` und `evidence/gateway-claude.log`.
- **Keine Konfiguration geändert.** Vor und nach allen Läufen von `real-check.mjs` wurden verglichen:
  - `~/.claude/settings.json`: Hash und Größe gleich. `settings.local.json` gibt es nicht, vorher wie nachher. `CLAUDE_CONFIG_DIR` ist nicht gesetzt.
  - `~/.claude.json`: Die MCP-Felder (`mcpServers`, `enabledMcpjsonServers`, `disabledMcpjsonServers`, `allowedTools`) sind gleich, oben und in allen 117 Projekteinträgen. Ein Projekteintrag kam nicht dazu. Die Datei als Ganzes hat sich geändert, aber nur im obersten Schlüssel `pluginUsage`, einem Nutzungszähler von Claude Code. Ob ihn diese Läufe oder parallele Sessions geschrieben haben, ist offen.
  - `~/.claude/projects`: Es kam kein Ordner dazu, denn alle Läufe nutzten `--no-session-persistence`.
  - `~/.codex/config.toml`: Hash und Größe gleich.
  - `.mcp.json`, `.claude/` und `.codex/` in der Temp-Umgebung und im Worktree: gleich.

  Die Datei für `--mcp-config` lag in einem eigenen Temp-Ordner und wurde danach gelöscht. `studio-tool/host.ts` legt sie stattdessen in einen privaten Ordner der App-Daten. Werte vorher und nachher stehen in `evidence/real-check.json` unter `snapshots`.

**Was nicht ging: native Sessions.** Mit dem heutigen Argumentsatz aus `claude-native/request.ts` lädt Claude den Server nicht. `mcp_servers` bleibt leer, das Modell sieht das Werkzeug nicht. `bisect-native.mjs` zeigt die Ursache: `--safe-mode` lässt auch Server aus `--mcp-config` weg. `--restricted` und `--setting-sources ""` stören nicht (`evidence/bisect-native.txt`). Ohne `--safe-mode` ging derselbe Satz mit Freigabe über `--settings` (`permissions.allow`) wie der `--bg`-Lauf aus: erlaubt, dann `caller-lacks-right`. Geprüft ist das nur als Argumentsatz mit `-p`, nicht als native Session mit `--input-format stream-json` und Steuerprotokoll. Für native Sessions bräuchte es:

- **`--safe-mode` aufgeben.** Dann ersetzen `--setting-sources ""`, `--restricted`, `--settings {"disableAllHooks":true}` und `--disable-slash-commands` den Schutz. Offen bleibt, was `--safe-mode` sonst abschaltet: CLAUDE.md, Skills, Plugins, Agenten. Das ist eine Sicherheitsentscheidung und gehört ins Grilling ([02](issues/02-rechte-eines-werkzeugs-grillen.md)). Alternativ wartet man, bis die CLI Server aus `--mcp-config` im Safe Mode zulässt.
- **Die Prüfung beim init anpassen.** `claude-native/activities.ts` verlangt heute `mcp_servers` leer und lässt nur bekannte Werkzeuge zu. Eine Session mit dem Werkzeug würde dort abgelehnt.
- **Das Werkzeug freigeben.** Das geht über `--settings` mit `permissions.allow` oder über `--allowedTools`. Beides wird beim Start übergeben, und keine Datei ändert sich.

**Codex.**

- `codex mcp list -c 'mcp_servers.spike.command="…"' -c 'mcp_servers.spike.args=["…/server.mjs"]'` listet den Server (Zeile `spike … enabled Unsupported`), nur für diesen Aufruf. `config.toml` blieb gleich. Ein Lauf mit Modell (`codex exec`) war nicht Teil des Spikes. Grenzen:
- **`-c` gilt in 0.175.0 als veraltet** („Deprecated. Override a legacy configuration key“) und kann wegfallen. Die anderen Wege sind schlechter:
  - `-p <profil>` liest laut `--help` `$CODEX_HOME/<name>.config.toml`, also eine Datei in den Nutzerdaten von Codex (nicht geprüft).
  - Ein eigenes `CODEX_HOME` verliert die Anmeldung, die dort liegt.
- **Kein Gegenstück zu `--strict-mcp-config`.** Die Server des Nutzers aus `config.toml` laden mit. Nur `--ignore-user-config` hält sie fern, und dann fehlt die ganze Nutzerkonfiguration. Die Anmeldung bleibt laut `--help` erhalten (nicht geprüft).
- **Freigabe je Werkzeug nicht geprüft.** Das Programm `codex.exe` 0.175.0 enthält die Schlüssel `enabled_tools`, `disabled_tools` und `default_tools_approval_mode`, gefunden mit einer Textsuche im Programm. Ob sie sich per `-c` je Server setzen lassen und wie `codex exec` MCP-Aufrufe freigibt, ist offen.
- **Draft-PR #111** nutzt statt MCP `dynamicTools`. Das ist eine experimentelle API mit fester Codex-Version.

Das Gateway selbst hängt nicht vom Anbieter ab: Pipe, Token und Prüfung bleiben gleich, nur die Argumente beim Start unterscheiden sich.

**Grenzen des Spikes.**

- Das Gateway lief im Treiberskript als Ersatz für den Hauptprozess, nicht in Electron.
- Die Rechte des Aufrufers waren fest vorgegeben. Woher sie in Minimap kommen (Profil, Rolle, Auftrag), ist offen.
- Unter Windows schützt die Pipe allein nicht. Es zählt das Token, wie bei `host.ts`.
- Das ausgelieferte Paket kann kein Node-Skript als MCP-Prozess starten, weil die Fuse `runAsNode` aus ist. Eine echte Umsetzung bräuchte ein eigenes Programm wie `resources/bin/minimap-inbox(.exe)` aus `turn-settings.ts` oder einen Unterbefehl davon.
- Das Werkzeug kann nur lesen. `write` ist in der Rechtesprache vorgesehen, aber nicht gebaut.

**Entscheidung des Nutzers (2026-12-19): `--safe-mode` aufgeben.** (Am 21. Dezember weiter gefasst: `--safe-mode` ist nur noch eine Einstellung, ab Werk aus, auch ohne Werkzeuge; [agenten-zugriff/11](../agenten-zugriff/issues/11-native-sessions-blick-und-werkzeuge.md). Die Sicherheitsprüfung steht jetzt in [agenten-zugriff/23](../agenten-zugriff/issues/23-spike-zustellung-des-einen-servers.md).) Für native Sessions, denen Minimap Werkzeuge mitgibt, wird `--safe-mode` nicht mehr übergeben; die Rechte kommen über `--settings` mit `permissions.allow`. Das braucht eine eigene Sicherheitsprüfung (kritisches Kriterium in [04](issues/04-werkzeuge-in-nativen-sessions-ohne-safe-mode.md)). Kriterium 1 des Spikes bleibt offen, bis 04 gebaut ist. Die Sicherheitsfrage aus [02](issues/02-rechte-eines-werkzeugs-grillen.md) ist damit für diesen Punkt beantwortet.

**Aufwand für eine echte Umsetzung** (grob, ein Aktionstyp `read-text`, ohne Register und ohne UI):

| Teil | Aufwand |
|---|---|
| Schema der Werkzeugdatei mit Valibot, Loader, Rechtesprache und Schnittmenge, Gründe als `Refused<…>` | 2–3 Tage |
| Gateway im Hauptprozess: Pipe, Token und Einlösen aus `studio-tool` verallgemeinern, Prüfung, Journal | 2–3 Tage |
| MCP-Prozess: `answerMcp` mit dynamischer Liste; Programm für das Paket (Build und Signatur je System) | 3–5 Tage |
| `--bg`-Turns: `mcpArgs` erweitern | 1 Tag |
| Native Sessions: Entscheidung zu `--safe-mode`, Prüfung beim init, Freigabe | 2–4 Tage nach Grilling |
| Tests: Einheiten, Konformität des Ports, E2E mit Fake | 2–3 Tage |

Zusammen sind das etwa 12–19 Personentage. Jeder weitere Aktionstyp, etwa Schreiben oder Suchen, kostet 1–3 Tage plus eine Sicherheitsprüfung. Codex kommt mit 2–3 Tagen hinzu, sobald ein stabiler Weg ohne `-c` feststeht.

**Was das für die offenen Fragen heißt.**

- Die Liste der Werkzeuge steht beim Start fest. Das Gateway kann sie aber je Aufrufer filtern.
- Ein Werkzeug, das während der Session entsteht, ist erst in der nächsten Session da, außer der Server meldet `notifications/tools/list_changed`. Das wurde nicht geprüft.

## Tickets

- [01 · Spike: ein deklaratives Werkzeug hinter Minimaps Gateway](issues/01-spike-deklaratives-werkzeug.md)
- [02 · Wie kommt ein von einem Agenten gebautes Werkzeug in den Katalog?](issues/02-rechte-eines-werkzeugs-grillen.md) (offen, später)
- [03 · Ein Register für Agentenwerkzeuge](issues/03-werkzeugregister.md) (entfällt, ersetzt durch ADR 0034 und 0047)
- [04 · Werkzeuge in nativen Sessions ohne `--safe-mode`](issues/04-werkzeuge-in-nativen-sessions-ohne-safe-mode.md) (entfällt, weiter in agenten-zugriff/11, 23 und 27)
