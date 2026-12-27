---
resolved_from: needs-triage
---

# 01: Spike: ein deklaratives Werkzeug hinter Minimaps Gateway

**What to build:** Ein Tag Spike, Wegwerf-Code: Ein deklaratives Werkzeug mit angegebenen Rechten läuft über einen stdio-MCP-Server von Minimap nach dem Studio-Muster. Lässt es sich von einer `--bg`-Session und einer nativen Session nutzen, ohne die Konfiguration von Claude Code zu ändern, und verweigert das Gateway einen Aufruf, für den der Aufrufer kein Recht hat?

**Type:** research

**Status:** resolved

[Spec](../spec.md) · `src/main/adapters/studio-tool/host.ts` · Story-Vorschlag STORY-04 und Experimente EXP-11, EXP-12 der Recherche ITER-01

## Abnahmekriterien

- ~~Beide Session-Arten erreichen das Werkzeug nur über Argumente beim Start (`--mcp-config`, `--allowedTools`). Weder Projekt- noch Nutzerkonfiguration von Claude Code ändern sich.~~
  - Übertragen (Triage vom 2026-12-20): Für `--bg` belegt (Answer); der Teil für native Sessions steht in [04](04-werkzeuge-in-nativen-sessions-ohne-safe-mode.md), Kriterien 4 (Konfiguration unverändert) und 5 (echte native Session).
- [x] Ein Aufruf ohne das passende Recht des Aufrufers wird im Hauptprozess mit einem Grund aus geschlossener Menge abgelehnt. Das wirksame Recht ist die Schnittmenge aus Werkzeug und Aufrufer.
  - Prüfung: critical · Ablehnung im Protokoll mit Grund · manual
  - Beleg: befehl · `node .scratch/agentenwerkzeuge/research/spike-01/probe.mjs` → 19/19 wie erwartet, Exit 0. Das Werkzeug hat `read:.scratch`. Ein Aufrufer mit `read:.scratch/agentenwerkzeuge` darf `.scratch/agentenwerkzeuge/notiz.md` lesen und bekommt für `.scratch/agent-harness/geheim.md` `caller-lacks-right`. Ein Aufrufer mit dem ganzen Projekt bekommt für `docs/b.md` `tool-lacks-right`. Protokoll: `research/spike-01/evidence/gateway-probe.log`. Das Gateway läuft im Treiberskript als Ersatz für den Hauptprozess, der MCP-Prozess hat keine eigenen Rechte. · ungecommittet
  - Beleg: befehl · `node .scratch/agentenwerkzeuge/research/spike-01/real-check.mjs` → In einem echten `claude -p` mit Haiku über `--mcp-config` und `--allowedTools` kam der erste Aufruf durch, der zweite endete mit `refused: caller-lacks-right`. Protokoll: `evidence/gateway-claude.log`. · ungecommittet
- [x] Das Ergebnis steht in der Spec, mit Aufwandsschätzung für eine echte Umsetzung und den Grenzen bei Codex.
  - Prüfung: standard · Abschnitt in der Spec · manual
  - Beleg: manuell · Abschnitt „Ergebnis des Spikes“ in [spec.md](../spec.md): etwa 12–19 Personentage für einen Aktionstyp; die Grenzen bei Codex sind geprüft mit `codex mcp list -c …` (`config.toml` blieb gleich)

## Answer

**Zum Teil ja.** Spike vom 19. Dezember 2026 mit Claude Code 2.1.353 und Codex CLI 0.175.0. Der Wegwerf-Code liegt unter [`research/spike-01/`](../research/spike-01/), das Ergebnis mit Aufwand und den Grenzen bei Codex unter „Ergebnis des Spikes“ in der [Spec](../spec.md).

- **Gateway.** Das Werkzeug ist eine JSON-Datei mit `rights: ["read:.scratch"]`. Ein MCP-Prozess über stdio ohne eigene Rechte reicht jeden Aufruf über eine Pipe mit Einmal-Token an das Gateway weiter. Das Gateway bildet die Schnittmenge aus Werkzeug und Aufrufer und lehnt mit einem Grund aus geschlossener Menge ab (`caller-lacks-right`, `tool-lacks-right`, `path-outside-environment` usw.). Das ist belegt, über stdio und in einem echten `claude -p` mit Haiku.
- **`--bg`-Session.** Gestartet wurde mit `claude -p`, nicht mit `claude --bg`, mit denselben MCP-Argumenten wie `studioStartArguments`: `--mcp-config <datei> --strict-mcp-config --allowedTools mcp__spike__read_scratch_file`. Der Server war verbunden. Ein Aufruf wurde erlaubt, einer abgelehnt. `~/.claude/settings*.json`, die MCP-Felder in `~/.claude.json`, `~/.codex/config.toml` sowie `.mcp.json` und `.claude/` in Projekt und Worktree blieben unverändert. Nur der Zähler `pluginUsage` in `~/.claude.json` hat sich geändert, siehe Comments.
- **Native Session: so nicht.** Den heutigen Argumentsatz aus `claude-native/request.ts` hält `--safe-mode` vom Server fern: Auch `--mcp-config` wird dann ignoriert (`evidence/bisect-native.txt`). Ohne `--safe-mode` ging derselbe Satz, mit Freigabe über `--settings`. Dazu müsste Minimap aber `--safe-mode` aufgeben und die Prüfung beim init in `claude-native/activities.ts` lockern, die heute leere `mcp_servers` verlangt. Geprüft ist nur der Argumentsatz mit `-p`, keine native Session mit Steuerprotokoll.
- **Codex.** Ein Server lässt sich nur über `-c mcp_servers.<name>.…` für einen einzelnen Aufruf setzen. In 0.175.0 gilt `-c` als veraltet. Ein Gegenstück zu `--strict-mcp-config` gibt es nicht. Ein Lauf mit Modell war nicht Teil des Spikes.

## Comments

- 2026-12-19, Spike: Der Status bleibt, weil zwei Kriterien `critical` sind und ein Mensch sie bestätigen muss. Bitte prüfen:
  1. **Kriterium 1, nicht abgehakt.** Für `--bg` ist es belegt. Bei nativen Sessions geht es nur, wenn Minimap `--safe-mode` aufgibt. Ist das akzeptabel, oder bleibt das Werkzeug zunächst bei `--bg`-Sessions? Die Entscheidung gehört ins Grilling [02](02-rechte-eines-werkzeugs-grillen.md).
  2. **Vergleich der Konfiguration.** In `~/.claude.json` waren die MCP- und Rechtefelder gleich. Die Datei als Ganzes hat sich aber geändert, nur im Zähler `pluginUsage`. Den schreibt Claude Code selbst, ob bei diesen Läufen oder durch parallele Sessions, ist offen. Bitte bestätigen, dass das nicht als Änderung der Konfiguration zählt: `evidence/real-check.json`, Felder `config` und `snapshots`.
  3. **Kriterium 2, abgehakt.** Das Gateway lief im Treiberskript als Ersatz für den Hauptprozess, nicht in Electron. Bitte bestätigen, dass das für den Spike genügt, und `evidence/gateway-claude.log` lesen.
  4. **Anbieter und Kosten.** `real-check.mjs` ruft den Anbieter auf: drei Haiku-Läufe. `bisect-native.mjs` macht sechs kurze Haiku-Läufe.
- 2026-12-19, Entscheidung des Nutzers zu Punkt 1: **`--safe-mode` wird für native Sessions aufgegeben**, wenn Minimap Werkzeuge mitgibt; die Rechte kommen über `--settings` mit `permissions.allow`. Das braucht eine eigene Sicherheitsprüfung. Umsetzung und Prüfung: [04](04-werkzeuge-in-nativen-sessions-ohne-safe-mode.md). **Kriterium 1 bleibt offen, bis 04 gebaut ist.**
- 2026-12-20, Triage: geschlossen. Kriterium 1 ist nach [04](04-werkzeuge-in-nativen-sessions-ohne-safe-mode.md) übertragen (dort Kriterien 4 und 5); der Spike selbst ist fertig.
