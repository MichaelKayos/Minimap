---
stage: verify
---

# 06: Überwachung: Clients und Protokoll der Aufrufe

**What to build:** Der Endpunkt führt im Speicher die verbundenen Clients und die letzten rund 200 Aufrufe je Server und liefert sie über den Vertrag an die Einstellungen; dazu „Verbindungen trennen“.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q4, Q5.

## Abnahmekriterien

- [x] Je verbundenem Client: Name und Version aus `clientInfo` der Initialisierung (ohne `clientInfo` *unbekannter Client*), Server, seit wann verbunden, Zahl der Aufrufe.
  - Prüfung: standard · Unit-Test mit zwei Fake-Clients, einer ohne `clientInfo` · manual
  - Beleg: test · tests/unit/main/mcp-endpoint/monitor.test.ts „Verbundene Clients“ grün; Version aus `getClientVersion()` in http-host.test.ts grün; *unbekannter Client* ist `name: null`, das Wort setzt 07 aus dem Katalog · 7cfd12d
- [x] Je Server ein Ringpuffer der letzten 200 Aufrufe: Werkzeug, Zeit, Dauer, *ok* oder Grund aus der geschlossenen Menge. Ältestes fällt zuerst weg.
  - Prüfung: standard · Unit-Test mit 201 Aufrufen · manual
  - Beleg: test · monitor.test.ts „hält je Server die letzten 200 Aufrufe …“ grün (201 Aufrufe, t0 fällt weg, `callCount` 201); fester Ringpuffer in src/main/mcp-endpoint/monitor.ts · 7cfd12d
- [x] Keine Argumente, keine Ergebnisse, keine Inhalte im Protokoll; nichts wird auf die Platte geschrieben.
  - Prüfung: critical · Test prüft die Form eines Eintrags; Review: kein Dateizugriff im Protokoll · manual
  - Beleg: test · monitor.test.ts „ein Eintrag hat nur Werkzeug, Zeit, Dauer und ok oder Grund …“ grün (Schlüssel genau at/durationMs/outcome/tool, kein Argument, Ergebnis oder Ordner im Bild); monitor.ts importiert weder fs noch Logger · 7cfd12d
- [x] Der Vertrag liefert Stand und Änderungen (Ereignis oder Abo), gebündelt, damit viele Aufrufe die Fenster nicht fluten.
  - Prüfung: standard · Unit-Test: 100 Aufrufe in kurzer Zeit ergeben gebündelte Meldungen · manual
  - Beleg: test · monitor.test.ts „100 Aufrufe in kurzer Zeit ergeben eine Meldung“ und mcp-endpoint-parts.test.ts (ein `mcp-endpoint.monitor-changed` mit dem Bild) grün; Bündel 250 ms · 7cfd12d
- [x] „Verbindungen trennen“ schließt alle Verbindungen eines Servers (oder alle); Clients dürfen sich danach mit gültigem Token neu verbinden.
  - Prüfung: standard · Unit-Test · manual
  - Beleg: test · monitor.test.ts „Verbindungen trennen“ (je Server, alle, Endpunkt bleibt gebunden), routes/mcp-endpoint.test.ts und http-host.test.ts „nach dem Trennen verbindet sich ein Client neu“ grün · 7cfd12d
- [x] Gestoppter Endpunkt: Clients leer; das Protokoll bleibt bis zum Ende der App lesbar.
  - Prüfung: standard · Unit-Test · manual
  - Beleg: test · monitor.test.ts „Gestoppter Endpunkt“ grün; routes/mcp-endpoint.test.ts liest das Bild auch ungebunden · 7cfd12d

## Comments
- 2026-12-18: Gebaut im Lauf mcp-server, Prüfung am Ende. Commits 7cfd12d9e, eb5ed5e91. Vertrag `mcp-endpoint`: neu `monitor` (Bild), `monitorChanged` (gebündelt, 250 ms), `disconnect` (`{ server? }`). Port: `McpClient.version`. Geprüft: Unit-Tests der Änderung (mcp-endpoint, mcp-http, Route, Zusammenbau, compose) und alle unter tests/unit/main/ipc und tests/unit/shared/contract (1756 grün), `tsc -p tsconfig.node.json`, oxlint, ESLint und oxfmt auf den berührten Dateien, Lint-Tests kein-zustand-auf-modulebene, ergebnisformen, grenzen, ereignisse-des-kerns, ordner-des-hauptprozesses, marken-an-raendern; `npm run quality:change` ohne Befund. `npm run check` und E2E nicht gelaufen (Speicher). Offen: Die stdio-Server (studio, extensions, Inbox ohne App) laufen in eigenen Prozessen und sind nicht überwacht; das Ticket verlangt es nicht. Ein Client, der ohne DELETE geht, bleibt in der Liste, bis getrennt oder gestoppt wird (das SDK meldet sonst kein Ende). Gründe der Server aus 04 und 05 ergänzen `MCP_CALL_REASONS`, bis dahin sind sie `tool-failed`.
- 2026-12-18, Schlussprüfung vor der Übergabe (HEAD 21631e299, eine Schreiberin, seriell, NODE_ENV=test, MINIMAP_TEST_WORKERS=1): format:check, Typprüfung (node, web, e2e, scripts), oxlint, ESLint über alle Ordner (src, tests, scripts, packages, Wurzel), quality:static und quality:change ohne Befund; Vitest node 897 Dateien/10349 Tests (27 übersprungen), node-io 16/192, dom 509/4071, renderer-node 369/2935, ssr 31/167, clickdummy 5/44, lint 40/460; build, budget und build:e2e grün; E2E Stufe fake 180 von 182 im Lauf, die zwei Fehlschläge (jobs/02 ueber-den-session-baum, jobs/08 worktree-im-blick, beide ohne Bezug zum MCP-Endpunkt; parallel lief die Typprüfung einer anderen Session, der Speicher fiel auf 1,2 GB) einzeln wiederholt grün: Flakes. Live-Prüfung der Gruppe „MCP-Server“ (npm run live, eigenes Profil) bei 1280 und 700 px: kein Zustandswort abgeschnitten. Coverage (`npm test`) lokal nicht gemessen (Speicher), misst die CI. Main ist 119 Commits weiter; ein Merge hätte einen Konflikt in tests/e2e/run.mjs (PR #108), nicht gemergt. Von Hand zu prüfen: echte Clients (Claude Code, Codex, Gemini CLI) gegen den Endpunkt unter Windows und macOS; die Freigabe-Rückfrage von Claude Code für `.mcp.json`; der Hinweis zu `PWD` unter Windows (PowerShell, cmd); „Token erneuern“ mit zwei offenen Fenstern; Ablauf der Leerlauf-Frist nach 30 min. In die Prüfspalte (`stage: verify`), Status unverändert.
