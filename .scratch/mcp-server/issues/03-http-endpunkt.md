---
stage: verify
---

# 03: HTTP-Endpunkt: Sicherheit, Port, Token, Lebensdauer

**What to build:** Ein lokaler MCP-Endpunkt im Hauptprozess (Streamable HTTP aus `@modelcontextprotocol/sdk`) auf `127.0.0.1` mit festem Port, Token je Rechner, Prüfung von `Host` und `Origin`, Start und Stopp und der Einstellung „Mit der App starten“; noch ohne Server dahinter.

**Type:** task

**Blocked by:** erweiterungen/17

**Status:** ready-for-agent — Bau erst nach dem Merge von PR #49 (Q8)

Plan: [spec.md](../spec.md), Q1, Q3, Q9, Q10, Q16, Q20. ADR 0024 (kein Dienst über das Beenden hinaus).

## Abnahmekriterien

- [x] Ein Port im Hauptprozess (`src/main/ports/`) mit Adapter für den Endpunkt; Zustand als geschlossene Menge `off`, `starting`, `running` (mit Port), `port-in-use`, `stopped`, im Katalog als *aus*, *startet*, *läuft auf Port n*, *Port belegt*, *gestoppt* (de und en).
  - Prüfung: standard · Unit-Test je Übergang gegen einen Fake des Ports · manual
  - Beleg: test · tests/unit/main/mcp-endpoint/endpoint.test.ts (je Übergang gegen fakeMcpHttpHost) grün · 5d600ff
  - Beleg: commit · Zustand hat zusätzlich `bind-failed` (*fehlgeschlagen*) für andere Bindefehler, Spec „Gründe“ und Q27 · 5d600ff
- [x] Der Endpunkt bindet nur an `127.0.0.1`, nie an `0.0.0.0` oder `::`.
  - Prüfung: critical · Test liest die gebundene Adresse; Review der Bind-Stelle · manual
  - Beleg: test · tests/unit/main/adapters/mcp-http/http-host.test.ts „bindet nur an 127.0.0.1“ grün (liest server.address()) · 5d600ff
- [x] Anfragen mit `Host` außer `127.0.0.1:<port>` oder `localhost:<port>` werden mit 403 abgewiesen (`forbidden-host`); Anfragen mit `Origin`-Header werden mit 403 abgewiesen (`forbidden-origin`). Keine CORS-Header, auch nicht auf `OPTIONS`.
  - Prüfung: critical · Unit-Tests für DNS-Rebinding (fremder Host), Browser-Origin und Preflight · manual
  - Beleg: test · guard.test.ts (Rebinding, Origin, Preflight) und http-host.test.ts (Status, kein access-control-*, auch OPTIONS) grün · 5d600ff
- [x] Ohne oder mit falschem `Authorization: Bearer <token>` antwortet der Endpunkt 401 ohne Körper mit Einzelheiten (`unauthorized`). Der Vergleich läuft in konstanter Zeit (`crypto.timingSafeEqual` über gleich lange Hashes).
  - Prüfung: critical · Unit-Tests: fehlender, falscher, abgeschnittener Token; Review des Vergleichs · manual
  - Beleg: test · guard.test.ts fehlend/falsch/abgeschnitten, Vergleich sha256 + timingSafeEqual in src/main/mcp-endpoint/guard.ts; Körper nur {"reason":"unauthorized"} · 5d600ff
- [x] Token: 32 Zufallsbytes, beim ersten Start erzeugt, als Datei in den Nutzerdaten mit Rechten 0600 (macOS, Linux), nie unter dem Ordner einer Umgebung. „Token erneuern“ schreibt einen neuen und trennt alle offenen Verbindungen.
  - Prüfung: critical · Test prüft Dateirechte und dass nach dem Erneuern der alte Token 401 bekommt · manual
  - Beleg: test · token-file.test.ts (0600, Ordner 0700) und endpoint.test.ts („Token erneuern“: disconnect, alter Token 401) grün · 5d600ff
- [x] Port: Vorgabe 47615, in den Einstellungen änderbar (1024–65535). Belegter Port ergibt *Port belegt* (`port-in-use`), kein Ausweichen auf einen anderen Port.
  - Prüfung: standard · Test belegt den Port vorher und erwartet `port-in-use` ohne zweiten Bind-Versuch · manual
  - Beleg: test · settings.test.ts (Grenzen), endpoint.test.ts und http-host.test.ts (port-in-use, genau ein listen) grün · 5d600ff
- [x] Ab Werk aus; Start und Stopp über den Vertrag; „Mit der App starten“ (Vorgabe aus) in den Einstellungen der App gespeichert. Mit der App endet der Endpunkt immer.
  - Prüfung: standard · Unit-Test für Vorgabe und Start beim App-Start; E2E-Eigenschaft: nach dem Beenden ist der Port frei · manual
  - Beleg: test · endpoint.test.ts und app/mcp-endpoint-parts.test.ts (Vorgabe, Start mit der App, Schritt beim Beenden) grün · 5d600ff
  - Beleg: test · tests/e2e/eigenschaften/mcp-endpunkt-endet-mit-der-app.e2e.mjs grün (Stufe fake, Linux): mit `mcpEndpointAutoStart` und freiem Port nimmt der Hauptprozess nach dem Start an, nach dem Beenden der App ist der Port frei · a9df0e7f5
- [x] Ist „Mit der App starten“ an und der Port belegt, erscheint einmal beim Start ein ruhiger Hinweis in der App (keine Systemmeldung, kein Ton); sonst kein Zeichen außerhalb der Einstellungen (Q20).
  - Prüfung: review · Test: genau ein Hinweis je Start, keiner ohne die Einstellung · manual
  - Beleg: test · endpoint.test.ts (genau ein Hinweis je Start, keiner ohne Einstellung) und stores/startup.test.ts (ruhiger Hinweis, calm) grün · 5d600ff
- [x] Minimap setzt `MINIMAP_MCP_TOKEN` und `MINIMAP_MCP_PORT` in der Umgebung der Terminals und Sessions, die es startet. Eigene Sessions behalten `--mcp-config` und `--strict-mcp-config` über stdio (Q6).
  - Prüfung: standard · Unit-Test der Umgebungsvariablen; bestehende Tests der Startargumente bleiben grün · manual
  - Beleg: test · mcp-endpoint/environment.test.ts und app/mcp-endpoint-parts.test.ts grün; claude-provider- und terminal-Tests (199) grün · 5d600ff
  - Beleg: test · Nachtrag für Prozesse ohne PTY: `claude -p`-Turns, Hintergrund-Sessions (`runClaude`), Claude-native und Gemini CLI über `withAgentEnvironment` bzw. die Turns von Gemini, der Codex App Server über `localServer`; tests/unit/main/mcp-endpoint/agent-environment.test.ts und claude-print-process.test.ts („reicht die Variablen des MCP-Endpunkts am Filter vorbei“) grün · 71ba699ea
- [x] Unbekannter Pfad: 404 (`unknown-server`); Pfade `/mcp/extensions` und `/mcp/inbox` sind reserviert und liefern 404 (`server-disabled`), solange kein Server dahinter hängt.
  - Prüfung: standard · Unit-Tests der Pfade · manual
  - Beleg: test · guard.test.ts und endpoint.test.ts (mount/unmount → server-disabled) grün · 5d600ff

## Comments
- 2026-12-18: Gebaut im Lauf mcp-server, Prüfung am Ende. Commits a74f4b9bf, aaeb0ff31, 5b55f1afb, 5d600ff40. Geprüft: Unit-Tests der Änderung (node, renderer-node/dom), `tsc -p tsconfig.node.json`, `vue-tsc -p tsconfig.web.json`, oxlint und ESLint auf den berührten Dateien, Lint-Tests feste-texte, grenzen, kein-zustand-auf-modulebene, komponenten-ohne-schreiben, ergebnisformen, marken-an-raendern, umgebungsvariablen, ordner-des-hauptprozesses, ereignisse-des-kerns, luecken-der-regeln; Vertrag, Manifest, Abdeckung der Routen; `npm run quality:change` ohne neuen Befund. `npm run check` und E2E nicht gelaufen (Speicher). Offen: Kriterium „Ab Werk aus …“ ist im Verhalten erfüllt und unit-getestet (Vorgabe, Start mit der App, Schritt beim Beenden), die E2E-Eigenschaft „nach dem Beenden ist der Port frei“ fehlt noch, darum nicht abgehakt. Abweichung: Zustand `bind-failed` zusätzlich. „Mit der App starten“ bindet direkt nach dem Zusammenbau, nicht erst nach „bereit“.
- 2026-12-18, Prüfung des integrierten Zweigs (eine Schreiberin, seriell, NODE_ENV=test, MINIMAP_TEST_WORKERS=1): format:check, Typprüfung (node, web, e2e, scripts), oxlint, ESLint über alle Ordner, quality:static und quality:change ohne Befund; Vitest node 896 Dateien/10317 Tests, node-io 16/192, dom 509/4069, renderer-node 369/2933, ssr 31/167, clickdummy 5/44, lint 40/460 (nach eef17712c, Typenpaket); build und budget grün; E2E Stufe fake 182 von 182 bestanden, keine Wiederholung. Coverage (`npm test`) lokal nicht gemessen (Speicher), misst die CI.
  Nachtrag 03: Die Variablen gehen jetzt auch an Prozesse ohne PTY (71ba699ea). Der Endpunkt entsteht dafür vor den Anbietern; `AppParts.logged` und `native.codex/claude` nehmen `environment`. E2E-Eigenschaften mcp-endpunkt-endet-mit-der-app und (für 04) mcp-extensions-ueber-http (a9df0e7f5); Hilfen `freePort`, `accepts`, `endpointToken` in tests/e2e/support/mcp-endpoint.mjs (neu). Die Journey mcp-endpunkt-starten nimmt im ersten Schritt „aus“ oder „gestoppt“: Die Eigenschaft davor startet und stoppt den Endpunkt in derselben App des Workers.
- 2026-12-18, Schlussprüfung vor der Übergabe (HEAD 21631e299, eine Schreiberin, seriell, NODE_ENV=test, MINIMAP_TEST_WORKERS=1): format:check, Typprüfung (node, web, e2e, scripts), oxlint, ESLint über alle Ordner (src, tests, scripts, packages, Wurzel), quality:static und quality:change ohne Befund; Vitest node 897 Dateien/10349 Tests (27 übersprungen), node-io 16/192, dom 509/4071, renderer-node 369/2935, ssr 31/167, clickdummy 5/44, lint 40/460; build, budget und build:e2e grün; E2E Stufe fake 180 von 182 im Lauf, die zwei Fehlschläge (jobs/02 ueber-den-session-baum, jobs/08 worktree-im-blick, beide ohne Bezug zum MCP-Endpunkt; parallel lief die Typprüfung einer anderen Session, der Speicher fiel auf 1,2 GB) einzeln wiederholt grün: Flakes. Live-Prüfung der Gruppe „MCP-Server“ (npm run live, eigenes Profil) bei 1280 und 700 px: kein Zustandswort abgeschnitten. Coverage (`npm test`) lokal nicht gemessen (Speicher), misst die CI. Main ist 119 Commits weiter; ein Merge hätte einen Konflikt in tests/e2e/run.mjs (PR #108), nicht gemergt. Von Hand zu prüfen: echte Clients (Claude Code, Codex, Gemini CLI) gegen den Endpunkt unter Windows und macOS; die Freigabe-Rückfrage von Claude Code für `.mcp.json`; der Hinweis zu `PWD` unter Windows (PowerShell, cmd); „Token erneuern“ mit zwei offenen Fenstern; Ablauf der Leerlauf-Frist nach 30 min. In die Prüfspalte (`stage: verify`), Status unverändert.
