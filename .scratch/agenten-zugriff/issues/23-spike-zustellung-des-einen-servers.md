---
stage: verify
---

# 23: Spike: Zustellung des einen Servers `minimap` je Anbieter messen

**What to build:** Mit den echten CLIs messen, was [ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md) voraussetzt: `minimap` über `mcp_set_servers` bei Claude nativ (mit und ohne `--safe-mode`), über `--mcp-config` im Terminal, über `config.mcp_servers` bei Codex, dazu `tools/list_changed` und lange Aufrufe mit Abbruch an der lokalen Tür.

**Type:** research

**Status:** ready-for-agent

Plan: [ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md) · übernimmt die offenen Live-Prüfungen aus [20](20-claude-nativ-bekommt-minimap-per-mcp-config.md). Ergebnis unter `research/ein-server/`. Baut auf #280 (`feature/agenten-zugriff`) auf.

## Abnahmekriterien

- [x] Claude nativ: Ein Turn mit `--strict-mcp-config`, leerer `--mcp-config` und `mcp_set_servers` mit genau `minimap` nennt `minimap` im `init` und ruft `view_show`, einmal ohne und einmal mit `--safe-mode`; das Token steht in keiner Befehlszeile. Geklärt, ob der MCP-Prozess `MINIMAP_AGENT_TOKEN` und `MINIMAP_AGENT_DOOR` aus der Umgebung des Turns erbt (dann trägt der Eintrag keinen Wert) oder der Eintrag sie in `env` braucht.
  - Prüfung: review · Aufzeichnung von `init` und Werkzeugaufruf je Fall im Ergebnis · manual
  - Beleg: manuell · research/ein-server/ergebnis.md, C1 (ohne) und C2 (mit `--safe-mode`): `init` nennt `minimap`, `view_show` läuft, Token in keinem Argument; der MCP-Prozess erbt beide Variablen, der Eintrag braucht kein `env` (C3: `${VAR:-}` wird dort nicht erweitert)
- [x] Claude nativ: `permissions.allow` mit `mcp__minimap__*` (in `--settings`) lässt die Werkzeuge ohne Rückfrage laufen; `--tools` lässt die MCP-Werkzeuge stehen. *(aus 20, aufgegangen 2026-12-22)*
  - Prüfung: review · Aufzeichnung ohne Rückfrage im Ergebnis · manual
  - Beleg: manuell · research/ein-server/ergebnis.md, C1 und C2 ohne Rückfrage, Gegenprobe C4 mit `can_use_tool`; `--tools Read,Glob,Grep` lässt die MCP-Werkzeuge stehen
- [x] Terminal: `claude --bg` mit eigener Datei für `--mcp-config` je Session bekommt `minimap`; geklärt, ob Claude Code `${VAR:-}` in `--mcp-config` erweitert oder die Datei das Token selbst tragen muss (wie heute `minimap-interactions`). *(aus 20, aufgegangen 2026-12-22)*
  - Prüfung: review · Messung je Variante im Ergebnis · manual
- [x] Codex: `minimap` über `config.mcp_servers` in `thread/start` und `thread/resume` (Befehl, Argumente, `env` mit Token, `cwd`) kommt an, `mcpServerStatus/list` mit `serverName: "minimap"` nennt ihn verbunden; verglichen mit dem heutigen Weg über `-c … env_vars`.
  - Prüfung: review · Aufzeichnung mit isoliertem `CODEX_HOME` im Ergebnis · manual
  - Beleg: manuell · research/ein-server/ergebnis.md, X1 bis X7: isoliertes `CODEX_HOME`, Ersatzmodell statt Anmeldung; `connected` nach `thread/start` und `thread/resume`, verglichen mit `-c … env_vars`
- [x] Geklärt, ob Claude Code und Codex `notifications/tools/list_changed` beachten (eine Operation verschwindet mitten in der Session) oder erst der nächste Turn die neue Liste sieht.
  - Prüfung: review · Messung je CLI im Ergebnis · manual
  - Beleg: manuell · research/ein-server/ergebnis.md, C1 bis C3, C6 (Claude: ab dem nächsten Turn) und X1, X2 (Codex: nie, erst ein neuer App Server)
- [x] Geklärt, ob die lokale Tür heute mehrere Aufrufe einer Verbindung nebeneinander und einen Abbruch trägt (Warten bis 30 s wie `wait_for_response`, MCP `notifications/cancelled`), und was am Rahmen (`door-frames.ts`) fehlt.
  - Prüfung: review · Fundstellen und Vorschlag im Ergebnis · manual
  - Beleg: manuell · research/ein-server/ergebnis.md, „Lokale Tür“: Fundstellen und Vorschlag (Verbindung schließen heißt Abbruch, `door-frames.ts` bleibt dafür gleich)
- [x] Sicherheitsprüfung: Festgehalten ist, was in einem Turn von Claude nativ ohne `--safe-mode` zusätzlich wirkt (`CLAUDE.md`, Skills, Plugins, Agenten, Hooks, Slash-Befehle, verwaltete Richtlinien) und welche Argumente den Schutz ersetzen (`--setting-sources ''`, `--strict-mcp-config`, Hooks aus). Jeder Rest ist geschlossen oder als Risiko benannt. *(aus agentenwerkzeuge/04, umgezogen 2026-12-23)*
  - Prüfung: critical · Messung mit eigenen Dateien unter `~/.claude/commands` und `~/.claude/agents`, vom Nutzer gelesen und bestätigt · manual
  - Beleg: manuell · gemessen am 2026-12-25 (Kommentar unten), vom Nutzer am 2026-12-25 bestätigt, mit den Lücken Firmenrichtlinien, `AGENTS.md`, macOS und Linux

## Comments

- 2026-12-23: Das letzte Kriterium kommt aus [agentenwerkzeuge/04](../../agentenwerkzeuge/issues/04-werkzeuge-in-nativen-sessions-ohne-safe-mode.md), das entfällt. Es betrifft den heutigen Stand, denn native Turns laufen seit dem 21. Dezember ab Werk ohne `--safe-mode`. Ein Teil ist gemessen ([Messung](../research/codex-messung/ergebnis.md)): Mit `--setting-sources ""` und `--strict-mcp-config` luden weder `CLAUDE.md` noch Skills, Plugins oder Hooks des Nutzers. Nicht gemessen sind eigene Dateien unter `~/.claude/commands` und `~/.claude/agents` und verwaltete Richtlinien. Ob die Wege von Claude angeglichen werden, entscheidet [cli-aufrufe/12](../../cli-aufrufe/issues/12-grilling-wege-angleichen.md).
- 2026-12-24 (Messung): Ergebnis und Skripte unter [research/ein-server](../research/ein-server/ergebnis.md), Claude Code 2.1.355 und codex-cli 0.175.0 unter Windows. Fünf von sechs Kriterien erfüllt.
  - **Offen, Kriterium 3 (`claude --bg`):** Der Start bricht im leeren Messordner mit „Workspace not trusted“ ab. Die Zustimmung schriebe in die Konfiguration des Nutzers, darum nicht gemessen. Belegt ist nur mit `claude -p`: Claude Code erweitert `${VAR:-}` in der Datei für `--mcp-config`, und dieser Eintrag gewinnt vor `.mcp.json`. Ob eine `--bg`-Session das Token aus der Umgebung des Aufrufs bekommt (ADR 0047, Entscheidung 9), bleibt offen.
  - **Widersprüche zur ADR 0047:** Codex übernimmt eine geänderte `tools/list` auch beim nächsten Turn nicht (Entscheidung 4). Codex mischt gleichnamige Einträge Schlüssel für Schlüssel; ein `minimap` mit `url` in `.codex/config.toml` eines vertrauten Ordners, wie Ticket 12 ihn plant, verhindert den Start (Entscheidung 8).
  - **Grenzen:** Codex lief gegen ein Ersatzmodell, ohne Anmeldung; der echte Server von Minimap lief nicht mit; macOS und Linux nicht gemessen.
- 2026-12-24 (Orchestrator): Kriterium 3 nachgeholt (B2 im Ergebnis): Die Datei kommt an, auch nach dem Wecken; die Umgebung des Aufrufs nicht. Offene Entscheidungen beantwortet, siehe Nachtrag in ADR 0047.
- 2026-12-25 (Messung, letztes Kriterium; vom Nutzer am 2026-12-25 bestätigt): Einzelheiten unter [Was ohne `--safe-mode` wirkt](../research/ein-server/ergebnis.md#was-ohne---safe-mode-wirkt) (S0 bis S11). Echte CLI 2.1.355 mit den aufgezeichneten Argumenten von `lesen` und `voll`, Marken in einem eigenen `CLAUDE_CONFIG_DIR` statt unter `~/.claude`, Ersatz-API statt Modell. Die Kontrolle ohne Schutz zeigte jede Marke außer `AGENTS.md`.

  **Ergebnis:** Mit den heutigen Argumenten wirkt keine der Marken, auch ohne `--safe-mode`. Die erste Anfrage ans Modell ist mit und ohne `--safe-mode` gleich; im `init` fehlt mit ihm nur der eingebaute Agent `statusline-setup`.

  | Art (Nutzer und Projekt) | ohne jeden Schutz | nur `--safe-mode` | heute, ohne `--safe-mode` | geschlossen durch |
  | --- | --- | --- | --- | --- |
  | `CLAUDE.md`, `CLAUDE.local.md`, `rules/` | wirkt | nein | nein | `--setting-sources ''`; `--restricted` allein ebenso (S11; fehlt im Profil `full`) |
  | Slash-Befehle | wirkt | nein | nein | `--setting-sources ''` und `--disable-slash-commands`, jedes allein |
  | Skills | wirkt | nein | nein | wie Slash-Befehle; dazu fehlt in `--tools` das Werkzeug `Skill` |
  | Agenten | wirkt | nein | nein | `--setting-sources ''`; dazu fehlt in `--tools` das Werkzeug `Agent` |
  | Plugins des Nutzers | wirkt | nur im `init` genannt | nein | `--setting-sources ''` |
  | Hooks (Nutzer, Projekt, lokal, Plugin) | laufen | nein | nein | `--setting-sources ''` und `disableAllHooks`, jedes allein |
  | MCP-Server (Nutzer, lokal, `.mcp.json`, Plugin) | starten | nein | nein | `--setting-sources ''` und `--strict-mcp-config`, jedes allein; ein fremder Server im `init` beendet den Turn |
  | Regeln `allow`/`deny`, Modell aus `settings.json` | wirkt | **wirkt** | nein | `--setting-sources ''`, `--restricted` |
  | Ausgabestil | wirkt | nur der Name | nein | `--setting-sources ''`, `--restricted` |
  | Automatisches Gedächtnis (`MEMORY.md`) | wirkt | nein | nein | nur `autoMemoryEnabled: false`; `--setting-sources ''` hält es nicht fern |
  | Verwaltete Richtlinien | nicht gemessen | gelten laut `--help` | gelten laut `--help` | **nichts: Risiko 1** |

  **Risiken, die bleiben:**
  1. Verwaltete Richtlinien (Einstellungen, Hooks verwalteter Plugins) gelten laut `--help` mit und ohne `--safe-mode`. Nicht gemessen, das bräuchte Systemordner oder Registrierung; auf diesem Rechner gibt es keine.
  2. Im Profil `full` fehlt `--restricted`; `CLAUDE.md`, Regeln, Modell und Ausgabestil hält dort nur `--setting-sources ''` fern. Wer diesen Eintrag in `cli-calls.json` entfernt, lässt sie herein. Hooks brauchen dazu noch das Entfernen von `disableAllHooks`.
  3. `AGENTS.md`: Die CLI bringt ein Plugin `cc-plugin-agents-md` mit, das hier nichts lud. Ob die Argumente sie fernhalten, sobald es lädt, ist offen.
  4. Mit Anmeldung nicht eigens gemessen: Konnektoren aus claude.ai. In C1 und C2 (eigener Login) stand nur `minimap` im `init`.
  5. Gemessen unter Windows mit `lesen` und `voll`; `freigabe` und `arbeitsordner` unterscheiden sich davon nur in Werkzeugen, Modus und Regeln. macOS und Linux nicht gemessen.

  **Widersprüche:**
  - Entschieden am 2026-12-25 (Nutzer): Der Schalter bleibt ohne Hinweis. Die Entscheidung vom 21. Dezember will die Vorgabe „aus“ „with a notice about the consequences“. Der Satz zur Folge ist seit 27 weg (er nannte den fehlenden Server `minimap`, das stimmte nicht mehr); die Zeile hat keinen Hinweis.
  - Behoben am 2026-12-25: Die Vorschau nannte als Folge eines entfernten `--setting-sources` nur „liest Hooks“ (`cliCalls`, `reads-hooks`). Gemessen laufen Hooks dann noch nicht, dafür wirken `CLAUDE.md`, Regeln, Modell und Ausgabestil (S5). Chat, werkzeuglose Prüfung und Agenten-Turn sagen jetzt „liest Claude-Konfiguration“ (`reads-config`); `reads-hooks` bleibt bei Proben und Kontingent, dort steht kein `disableAllHooks`.
  - Behoben am 2026-12-25: Der Katalog führte `auto-memory` als Eintrag, dessen Änderung nichts lockert (`loosens: false` in `src/shared/cli-calls/claude.ts`). Gemessen ist er der einzige Schutz vor dem Gedächtnis: Ohne ihn kommt `MEMORY.md` ans Modell (S9). Die Folge heißt jetzt „liest Gedächtnis“ (`reads-memory`).
  - Behoben am 2026-12-25 (Entscheidung des Nutzers): Der Agenten-Turn (`claude.turn`, Inbox und Prüfungen des Autopiloten) setzte `autoMemoryEnabled` nicht. Gemessen mit seinen Argumenten kam `MEMORY.md` ans Modell (S13); mit `autoMemoryEnabled: false` wirkt keine Marke mehr (S12). Ticketläufe des Autopiloten (`claude --bg`) laufen weiter mit der Konfiguration des Nutzers, also auch mit dem Gedächtnis.
  - Kein Widerspruch: ADR 0034 und 0047, `docs/architecture.md`, die Kommentare in `access.ts` und `claude.ts`.

  Prüfen: `SPIKE_DIR=<leerer Ordner, nicht im Scratchpad> node .scratch/agenten-zugriff/research/ein-server/ohne-safe-mode.mjs` (je nach Last 5 bis 15 Minuten).
