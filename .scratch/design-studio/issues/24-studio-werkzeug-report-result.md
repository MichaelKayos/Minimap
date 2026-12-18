---
stage: verify
---

# 24: Studio-Werkzeug report_result

**What to build:** Das Gateway im Hauptprozess mit Identität je Start und ein Minimap-eigener Stdio-MCP-Server „studio“ mit dem Werkzeug `report_result`, über das der Agent sein Ergebnis je Rückmeldung meldet (N4, S4, S10). Die Prüftab-Freigabe baut Ticket 20 darauf.

**Type:** task

**Blocked by:** 06, 18

**Status:** ready-for-agent

Bezug: [Spec](../spec.md) (S4, S8, S10), [Recherche](../research/README.md), [Spike 06](../research/spikes/06-mcp-config.md) §3, §7, §8, [Spike 07](../research/spikes/07-ablage-studio.md) §3.1 und §7, Konzept „Native Agenten-Sessions“ (PR 20, `.scratch/native-agent-sessions/spec.md`).

## Abnahmekriterien

- [x] Ein Token je Start (32 zufällige Bytes) mit Grant (Umgebung, Session, Einlösefrist); es steht nur in der `env` der Konfigurationsdatei in einem privaten Verzeichnis der App-Daten (Modus 0600), nie in Argumenten oder im Projekt.
- [ ] Der MCP-Adapter löst das Token beim Start einmal über eine lokale Pipe ein (`\\.\pipe\minimap-studio-<uuid>` nur für den eigenen Nutzer, unter Unix Socket 0600), schickt `pid`, `ppid`, `cwd` und löscht das Token aus seiner Umgebung; die Verbindung ist danach die Autorität.
- [x] Abgewiesen mit Grund aus geschlossener Menge (`unknown-token`, `no-token`, `replay`, `already-bound`, `not-bound`, `expired`, `revoked`, `superseded`, `wrong-environment`, `foreign-session`, `outside-environment`, `invalid`, `unknown-tool`, `gateway-unreachable`, `gateway-gone`) und im Verlauf als Wort gezeigt; Tests wie `negative.mjs` aus Spike 06: zweites Einlösen, Aufruf nach Widerruf, Token nach Frist, Adapter in anderer Umgebung, Pipe ohne Einlösen, fremde `sessionId` in der Eingabe, Datei außerhalb der Umgebung.
- [x] Eine `sessionId` in der Werkzeug-Eingabe wird nur abgeglichen, autorisiert nie.
- [x] Die vom Adapter gemeldete `ppid` wird gegen die bekannte PID der Session geprüft (Plausibilität).
- [x] `report_result` nimmt Auftrag, Rückmeldung, Änderung, Dateien, offene Punkte und Prüfung entgegen, validiert im Gateway mit Valibot; es braucht nur die Identität, keine Prüftab-Freigabe; ohne gültige Freigabe während des Laufs steht die Prüfung auf „nicht geprüft“.
- [x] Der MCP-Prozess schreibt nie selbst unter `.minimap/studio/`; der Hauptprozess setzt die Rückmeldung auf „Zur Prüfung“ und schreibt `## Ergebnis` in die Auftragsdatei über `update` mit `expect`. Für einen Auftrag auf diesem Weg schreibt der Agent die Datei nicht (S8).
- [x] Claude im Terminal: Sessions, die das Studio startet, bekommen beim ersten Start `--mcp-config <fester Pfad je Session> --strict-mcp-config --allowedTools mcp__studio__…`; Fortsetzen ohne diese Flags; vor jedem Wecken schreibt Minimap nur den Inhalt der Datei mit neuem Token neu und widerruft den alten Grant (`superseded`) (E2E mit einer Fake-`claude` oder Test am Aufrufbau).
- [x] Terminal-Sessions, die nicht das Studio gestartet hat, und Antigravity bleiben auf dem Dateiweg `## Ergebnis` (Q15); der Grund steht als Wort (N15).
- [ ] Claude nativ: `--mcp-config` je Zug mit neuem Token, `--strict-mcp-config` bleibt, statt `--disallowedTools mcp__*` nur `mcp__studio__*` erlaubt (`src/main/adapters/claude-provider/turns.ts`); fremde Server bleiben gesperrt.
- [ ] Codex App Server: `config.mcp_servers.studio` in `thread/start` und `thread/resume`, mit `approval_mode: "approve"` für die Studio-Werkzeuge; kein `mcpServerStatus/list` ohne `serverName` während des Starts; der Server wird je Thread genau einmal eingelöst (Test).
- [ ] Keine Datei unter `~/.claude`, `.claude/` oder `~/.codex/config.toml` geändert (Hash vorher/nachher im E2E).

## Comments

- 2026-12-12: nach Spikes 03–07 überarbeitet und triagiert. Bindung und Anbieter aus Spike 06 (S4, S10), ein Schreiber aus Spike 07. Das Gateway mit Identität entsteht hier, weil `report_result` keine Prüftab-Freigabe braucht; Ticket 20 hängt deshalb an 24. Der Teil für Claude nativ und Codex braucht deren Anbieter aus PR 20 (N15: zuerst Terminal-Weg). Restrisiko aus Spike 06: Bis zum Einlösen kann jeder Prozess desselben Nutzers das Token lesen.
- 2026-12-12: gebaut in Welle 8 (Branch feature/design-studio-24, Commits 3109ad1ea, 36e843c0a, 2e035e260, 5af0231f5, 73ff8f287), Prüfung am Ende. Gateway, Pipe, Adapter, report_result, Claude-Terminal-Start/Fortsetzen/Wecken. Offen: im Paket kein Werkzeug (Fuse runAsNode aus, fällt auf den Dateiweg mit Grund „unavailable“); Windows-Pipe mit Standard-DACL statt nur eigener Nutzer; Claude nativ nur Argumente (TurnInput.studioMcpConfig), nichts setzt sie; Codex nach #34; compose.ts wächst über max-lines (415).
- 2026-12-13: zur Prüfung (Übergabe feature/design-studio, Stand nach Merge von main #40 und #43). `npm run check`: 9992 Tests bestanden, 2 Zeitüberschreitungen unter Last (setup.test.ts, lint/typbasiert.test.ts), beide allein grün; Build, Budget und fallow grün. `npm run quality:change -- --base acf3455b`: keine neuen Befunde. E2E fake: 216 bestanden, 1 übersprungen (Canvas-Fall einmal in CI Windows 1/3 rot, lokal grün). E2E real (`--stage=real`): 31/31 vor der Politur. Politur gegen den Clickdummy bei 1280 und 1030 px (ein Primärknopf je Ansicht, Fehler rot, Dialoge einheitlich). Offen: Windows-Pipe mit Standard-DACL, nicht nur eigener Nutzer (host.ts:6-12); deferred (Codex und Claude nativ nach PR 34); deferred (Codex und Claude nativ nach PR 34); Kein E2E mit Hash von ~/.claude, .claude/, ~/.codex/config.toml.
