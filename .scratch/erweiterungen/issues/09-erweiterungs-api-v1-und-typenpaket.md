---
stage: verify
---
# 09: Erweiterungs-API v1, Manifest und Typenpaket

**What to build:** Legt die API v1 für Haupt- und Renderer-Teile fest (Q21) mit den Sicherheitsgurten (Q6), das Schema von `extension.json` (Q15) und das Typenpaket `@minimap/extension-api` mit einer Vorlage für Autoren.

**Type:** task

**Blocked by:** 05, 15

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), [Architektur](../specs/architektur.md).

## Abnahmekriterien

- [x] API v1: `files` (`read`, `update` nur mit `expect`, `follow`, `poll`), `sessions` (`list`, `status`, `start` mit Vorlage), `tickets` (lesen, `writeTicket`), `commands`, `settings`, `data` (`loadData`/`saveData`), `logger`, `environment`, `events` (`on`, `since`, aus 14 und 15); Ergebnisse mit `reason` aus geschlossener Menge.
  - Beleg: test · tests/unit/shared/extension-api/client.test.ts, tests/unit/main/ipc/routes/extension-api.test.ts; `sessions.start` öffnet den Dialog „Neue Session“ mit Vorlage (new-session.extension-api.test.ts) grün im Endlauf · ad6c7e0c4
- [x] Gurte mit Unit-Tests: `update` ohne `expect` verweigert; Schreiben unter `.claude/`, in `.mcp.json` und `CLAUDE.md` verweigert; kein Terminal-Schreiben, keine Benachrichtigung, kein Ton in der API.
  - Beleg: test · tests/unit/shared/extension-api/guards.test.ts (update ohne expect, .claude/, .mcp.json, CLAUDE.md); tests/unit/packages/extension-api.test.ts (ohne Terminal, Benachrichtigung, Ton) grün im Endlauf · 81992bcee
- [x] Valibot-Schema für `extension.json` (id, Name, Version, `minAppVersion`, `renderer`, `main`, Beiträge, `provides`/`uses`, Einstellungen, Texte); Fixtures gültiger und ungültiger Manifeste unter `fixtures/erweiterungen/`.
  - Beleg: test · tests/unit/shared/extension-api/manifest.test.ts mit fixtures/erweiterungen/manifeste/ grün im Endlauf · 2ae5d6cb1
- [x] Typenpaket und Vorlage bauen eine Beispiel-Erweiterung zu ESM-Bündeln; Doku der API sagt ausdrücklich, dass die Gurte kein Sicherheitsrand sind.
  - Beleg: test · tests/unit/packages/extension-api.test.ts („die Vorlage baut die Beispiel-Erweiterung zu ESM-Bündeln“); docs/erweiterungs-api.md: „kein Schutz vor böswilligem Code“ grün im Endlauf · 71ca29a4b
- [x] `docs/breaking-changes.md` führt die API ab hier.
  - Beleg: commit · docs/breaking-changes.md führt die API v1 · 21ade66eb

## Comments

Die Sperrliste für Claude-Code-Dateien vorher aus der Doku von Claude Code ergänzen (Research FU-02).

2026-12-17 (Orchestrator): Aus Ticket 03 übernommen: Q17 „Code startet beim ersten Gebrauch“ ist im Host nur für Seiten (lazy) erfüllt; die Fabriken der Renderer-Befehle laufen beim Setup der Umgebung. Die API v1 löst das mit einem Kontextobjekt statt Composables im Setup, sodass Befehle und Haupt-Teile erst beim ersten Aufruf starten.

2026-12-17 (Orchestrator): Aus Ticket 07 übernommen: Einstellungen je Ordner (Q18, `.minimap/`) – die API v1 legt fest, wie eine Erweiterung eine Einstellung als „je Ordner“ erklärt (z. B. `scope: 'folder'` am Schema), in welcher Datei sie steht (Vorschlag `.minimap/extensions/<id>.json` bzw. ein Abschnitt der vorhandenen Ordner-Einstellungen) und dass nur der Kern schreibt. Die Liste in 07 zeigt heute nur app-weite Einstellungen (`core-entries.ts`, `settingChange`).

2026-12-17 (Orchestrator): Hinweise aus 15: `api.events.since(cursor)` und `eventsApi` (src/shared/contract/events/subscribe.ts, mit Quittung) lassen sich übernehmen; für alle Arten freigeschaltet sind `events.subscribe`, `events.ack`, `events.since`. Nach `slow-consumer` muss der Host neu verbinden und mit der letzten id nachlesen – `connectToCore` reagiert auf `closed` noch nicht.

2026-12-17 (Orchestrator): gebaut in Welle 16 (Lauf PR #49), Prüfung am Ende. Commits 81992bcee, 2ae5d6cb1, b34936629, ad6c7e0c4, 236b60553, 71ca29a4b, 21ade66eb, 174de7ed5, 06562627c. API v1 (`src/shared/extension-api/`, Vertrag `extension-api.*` für window und extension-host), Gurte mit Sperrliste, Manifest mit Fixtures, Typenpaket `packages/extension-api` mit Vorlage, `lazyExtension` (Q17), Einstellungen je Ordner unter `.minimap/extension-settings/<id>.json` (Q18), `catchUp`. Referenz docs/erweiterungs-api.md. check:fast: Vitest 16019 grün, 2 Zeitüberschreitungen unter Last (NativeHandoff, einzeln 45/45); tsc, vue-tsc, oxlint einzeln grün; quality:change und fallow-Grenzen ohne neuen Befund. Abweichungen: Kern-Erweiterungen bleiben auf `parts`/Fabriken (`@unstable`); `index.d.ts` importiert relativ aus src (vor npm bündeln); `sessions.start` öffnet den Dialog „Neue Session“ mit Vorlage statt direkt zu starten (nie zwei Prozesse in eine Session); Neuverbinden nach slow-consumer gehört zu 12.

2026-12-18 (Orchestrator): Übergabe in die Prüfspalte, 5 von 5 Kriterien abgehakt. Endergebnisse (lokal, Linux, seriell, HEAD 6be2c25db): format, typecheck (mit vue-tsc), oxlint und ESLint (in Teilen) sauber; quality:static sauber; quality:change --base origin/main ohne Befund; Vitest node 10042 (26 übersprungen), node-io 159, dom 4004, renderer-node 2927, ssr 167, clickdummy 44, lint 453; build mit Budget, build:e2e grün; E2E (Fake) 176/176. CI (Hilfszweig ci/erweiterungen-bau): Linux, macOS und ESLint grün; Windows grün, der Test des MCP-Server-Modus nach d705df8a7; letzter CI-Lauf 50238128742 auf 6be2c25db ganz grün (Linux, macOS, Windows mit MCP-Server-Modus, ESLint). Nicht gelaufen (Speicher): `npm run check` mit Coverage in einem Zug und `check:full` (gepackte Fuses). Flakes: preview-watch unter Windows (unverändert), Zeitpunkt der Zustellung der Inbox unter Windows (`delivery.test.ts`, im zweiten Lauf grün). Abweichungen wie im Bau vermerkt: Kern-Erweiterungen bleiben auf `parts` (`@unstable`, Ticket 19); `sessions.start` öffnet den Dialog statt direkt zu starten. Von Hand prüfen: nichts Eigenes. Offene P2: keine nur für dieses Ticket.

2026-12-18 (Review der Erweiterungs-Architektur): Das Feld `provides` im Manifest liest niemand; Ticket 23 streicht es aus dem Schema (`provides` der Haupt-Teile und Q22 bleiben). Ein Manifest, das es noch trägt, ist danach ungültig (`invalid-manifest`, Stelle `provides`); Weg in `docs/breaking-changes.md`.
