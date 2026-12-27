---
stage: verify
---

# 11: Einrichtung in `.gemini/settings.json`

**What to build:** Die Einrichtung aus 08 auch für Gemini CLI: eigene Einträge `minimap-extensions` und `minimap-inbox` unter `mcpServers` in `.gemini/settings.json` mit `httpUrl` und `headers`, nach Diff und Bestätigung, mit denselben drei Zuständen.

**Type:** task

**Blocked by:** 08

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q11, Q13, Q17. [ADR 0028](../../../docs/adr/0028-eigene-eintraege-in-projektdateien-von-agenten.md).

## Abnahmekriterien

- [x] Der Eintrag nutzt `url` mit `"type": "http"` (Streamable HTTP) und `headers` mit `Authorization: Bearer …` und `X-Minimap-Folder`, über Variablen mit Vorgabe für den Port (Triage unter `## Comments`). Kein Token, kein Pfad.
  - Prüfung: critical · Unit-Test des erzeugten Eintrags; Review gegen die Doku von Gemini CLI · manual
  - Beleg: test · tests/unit/main/mcp-endpoint/project/gemini-settings.test.ts „ist je Server genau der Eintrag des Kriteriums …“ (`JSON.stringify` gleich dem Text aus der Triage) und „trägt kein Token, keinen Pfad und keinen stdio-Teil“; review · src/main/mcp-endpoint/project/gemini-settings.ts nutzt `jsonServersFormat` aus mcp-json.ts mit demselben `mcpJsonEntry`; Erweiterung von `${VAR:-default}` in `url` und `headers` wie in der Triage belegt (google-gemini/gemini-cli @d2cc59adf).
- [x] Zustände *nicht eingerichtet*, *eingerichtet*, *abweichend*; Diff vor dem Schreiben; nie still überschreiben (`entry-modified`); geänderte Datei nach dem Diff (`file-changed`); ungültiges JSON (`file-invalid`).
  - Prüfung: critical · Unit-Tests wie in 08 · manual
  - Beleg: test · gemini-settings.test.ts „Zustände der eigenen Einträge“ (ohne Datei/Eintrag, gleich, abweichend auch mit dem veralteten `httpUrl`, kaputtes JSON, `mcpServers` kein Objekt, Kommentare ungültig); mcp-json.test.ts läuft auf derselben Vorlage weiter grün; `entry-modified`, `file-changed` und Diff macht der gemeinsame Kern (setup.test.ts), der Ordner `.gemini/` entsteht vor einer neuen Datei wie bei Codex (`folder`, setup.test.ts „Dateien in einem Ordner des Agenten“). Bild projekt3-gemini-diff-1280.png.
- [x] Der Rest der Datei bleibt Byte für Byte, auch andere Einstellungen von Gemini CLI.
  - Prüfung: critical · Unit-Test mit fremden Schlüsseln und Servern · manual
  - Beleg: test · gemini-settings.test.ts „fügt hinter fremden Servern an; andere Einstellungen bleiben Byte für Byte“ (`general`, `ui`, `tools`, fremder Server `github`) und „Entfernen“ (Entfernen nach Einrichten gibt die Datei Byte für Byte zurück); Tabs, CRLF und BOM deckt mcp-json.test.ts für dieselbe Vorlage.

## Comments

- 2026-12-18, Grilling: Welche Schreibweise von Variablen Gemini CLI in `httpUrl` und `headers` erweitert und ob eine Vorgabe (`:-47615`) geht, ist nicht belegt. Vor dem Bau klären; deshalb `needs-triage`.
- 2026-12-18, Triage (Belege aus google-gemini/gemini-cli @d2cc59adf): Workspace-Einstellungen gelten nur in vertrauten Ordnern (`packages/cli/src/config/settings.ts:286-288`). Beim Laden erweitert Gemini CLI jeden Text mit `$VAR`, `${VAR}` und `${VAR:-default}` (`packages/cli/src/utils/envVarResolver.ts:29`, Aufruf `settings.ts:1042`), also auch `url` und `headers`. `httpUrl` ist veraltet; `url` mit `"type": "http"` ist Streamable HTTP (`packages/core/src/tools/mcp-client.ts:2597-2635`). Entschieden: Eintrag je Server `{"type":"http","url":"http://127.0.0.1:${MINIMAP_MCP_PORT:-47615}/mcp/<server>","headers":{"Authorization":"Bearer ${MINIMAP_MCP_TOKEN}","X-Minimap-Folder":"${PWD}"}}`, gleich wie in `.mcp.json` (08). Der Abschnitt *Im Projekt* nennt, dass Gemini CLI die Datei nur in vertrauten Ordnern liest.
- 2026-12-18: Gebaut im Lauf mcp-server, Prüfung am Ende. Commit f409a9e53 und der Ticket-Commit (Clickdummy in 2e59a6808). `mcp-json.ts` ist jetzt die Vorlage `jsonServersFormat({ file, entry, folder })`; `.mcp.json` und `.gemini/settings.json` sind zwei Aufrufe davon, `sameJson` liegt in `json-members.ts`. Der Abschnitt *Im Projekt* nennt unter der Datei „Gemini CLI liest die Datei nur in vertrauten Ordnern.“ (de/en, McpProject.test.ts). Kommentare: Gemini CLI liest die Einstellungen mit `strip-json-comments` (packages/cli/src/config/settings.ts:1778 auf `main`, 2026-12-18), Kommentare sind dort also erlaubt. Minimap liest streng als JSON: Eine Datei mit Kommentaren gilt als `file-invalid` („Datei ungültig“), und Minimap schreibt nicht hinein, statt Kommentare zu verlieren oder an der falschen Stelle einzufügen (Abweichung; ein Leser, der Kommentare Byte für Byte hält, wäre ein eigenes Ticket). Geprüft wie in 10 (dieselben Läufe). `npm run check`, E2E und `npm run live` nicht gelaufen (Speicher). Nicht geprüft: ein echtes Gemini CLI gegen den Endpunkt.
- 2026-12-18, Schlussprüfung vor der Übergabe (HEAD 21631e299, eine Schreiberin, seriell, NODE_ENV=test, MINIMAP_TEST_WORKERS=1): format:check, Typprüfung (node, web, e2e, scripts), oxlint, ESLint über alle Ordner (src, tests, scripts, packages, Wurzel), quality:static und quality:change ohne Befund; Vitest node 897 Dateien/10349 Tests (27 übersprungen), node-io 16/192, dom 509/4071, renderer-node 369/2935, ssr 31/167, clickdummy 5/44, lint 40/460; build, budget und build:e2e grün; E2E Stufe fake 180 von 182 im Lauf, die zwei Fehlschläge (jobs/02 ueber-den-session-baum, jobs/08 worktree-im-blick, beide ohne Bezug zum MCP-Endpunkt; parallel lief die Typprüfung einer anderen Session, der Speicher fiel auf 1,2 GB) einzeln wiederholt grün: Flakes. Live-Prüfung der Gruppe „MCP-Server“ (npm run live, eigenes Profil) bei 1280 und 700 px: kein Zustandswort abgeschnitten. Coverage (`npm test`) lokal nicht gemessen (Speicher), misst die CI. Main ist 119 Commits weiter; ein Merge hätte einen Konflikt in tests/e2e/run.mjs (PR #108), nicht gemergt. Von Hand zu prüfen: echte Clients (Claude Code, Codex, Gemini CLI) gegen den Endpunkt unter Windows und macOS; die Freigabe-Rückfrage von Claude Code für `.mcp.json`; der Hinweis zu `PWD` unter Windows (PowerShell, cmd); „Token erneuern“ mit zwei offenen Fenstern; Ablauf der Leerlauf-Frist nach 30 min. In die Prüfspalte (`stage: verify`), Status unverändert.
