---
stage: verify
---
# 04: Systemmonitor als erste Kern-Erweiterung

**What to build:** Registriert den Systemmonitor als erste Kern-Erweiterung mit eigenen Registrierungsdateien (Vertrag, Route, Seite, Befehl, Einstellungen, Texte); seine Dateien bleiben, wo sie sind. Er ist die Probe ohne Querbezüge: Der Spike ([02](02-spike-registries-aus-einer-liste.md)) zeigte, dass sich sein Eintrag ohne fremde Datei unter `src/` entfernen lässt. Die Inbox kommt später ([08](08-canvas-und-worktrees-als-kern-erweiterungen.md)).

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), [Architektur](../specs/architektur.md), [Spike 02](../research/spike-02.md).

## Abnahmekriterien

- [x] Bereich `monitor`, Route, Seite `monitor`, Befehl `system-monitor` mit Kürzel, Einstellungen und Texte kommen aus seinem Eintrag in den drei Listen und verhalten sich wie vorher (bestehende Unit- und E2E-Tests grün; `monitor.test.ts`, `menu-template.test.ts`, `key-overview.test.ts` unverändert).
  - Beleg: test · monitor.test.ts, menu-template.test.ts, key-overview.test.ts; später nur um Fälle aus 07 und 12 ergänzt, Erwartungen zum Systemmonitor gleich grün im Endlauf · f2f359221
  - Beleg: test · E2E (Fake) 176/176 · 6be2c25db
- [x] Kanal-, Befehls- und Einstellungsnamen bleiben (`monitor.*`, `system-monitor`).
  - Beleg: test · tests/unit/shared/plugins/system-monitor.test.ts, tests/unit/shared/plugins/registry.test.ts grün im Endlauf · f2f359221
- [x] Der Befehl behält seinen Platz im App-Menü und in der Übersicht der Kürzel (`before` für beide; nicht als erste Zeile von „Allgemein“).
  - Beleg: test · tests/unit/shared/key-overview-order.test.ts; `before: 'diagnostics-start'` und `overview.before` in src/shared/plugins/system-monitor/ grün im Endlauf · f2f359221
- [x] Die Seite wird gleich geladen (Fokus auf die Überschrift) und nutzt `hidden`; sie öffnet über das allgemeine `openPage` statt eines eigenen `systemMonitor` in `use-sidebar-actions.ts`. Der Menütext liegt im eigenen Katalog.
  - Beleg: test · tests/unit/renderer/src/plugins/system-monitor.node.test.ts; Seite mit `component`, kein `systemMonitor` mehr in use-sidebar-actions.ts; Menütext `systemMonitor.menu` grün im Endlauf · f2f359221
- [x] Der Haupt-Teil baut den Dienst selbst aus den Ports `processMetrics` und `systemProcesses`; `routes/all.ts` und `compose.ts` reichen nur diese Ports durch.
  - Beleg: test · tests/unit/main/ipc/plugins/system-monitor.test.ts; Ports über `parts.ports` (src/main/ipc/plugins/system-monitor/index.ts) grün im Endlauf · 77d35b091
- [x] Entfernen des Eintrags entfernt den Bereich, ohne eine fremde Datei unter `src/` zu ändern (Probe im Test oder dokumentierter Lauf: Eintrag und eigene Dateien raus, `npm run typecheck` grün; bekannte Ausnahmen unter `tests/`: `tests/web/sample-data.ts` und das Beispiel in `request-context.test.ts`).
  - Beleg: befehl · Probe „Entfernen“: drei Listen-Einträge und 21 eigene Dateien raus, typecheck mit 0 Fehlern unter src/ (Lauf des Schreibers) · 18a5309bc
- [x] Der Systemmonitor nutzt nur die API der Erweiterungen, wo diese reicht; was fehlt, ist als `unstable` in der API ergänzt und in `docs/breaking-changes.md` genannt.
  - Beleg: commit · `unstable`-Stellen (`parts`, Fabriken der Fensterbefehle) in docs/breaking-changes.md · e76412549

## Comments

2026-12-17 (Orchestrator): angepasst an Spike 02 und Entscheidung des Nutzers: Der Systemmonitor ersetzt die Inbox als erste Kern-Erweiterung (Inbox: Ticket 08). Datei umbenannt von `04-inbox-als-erste-kern-erweiterung.md`.

2026-12-17 (Orchestrator): gebaut in Welle 4 (Lauf PR #49), Prüfung am Ende. Commits f2f359221, 18a5309bc, e76412549. check:fast: Typen grün, Vitest 9430 grün, oxlint einzeln grün (im Verbund SIGKILL); Lint-Tests gezielt 215/215; quality:change und fallow-Grenzen ohne Befund. Probe „Entfernen“ (3 Listen-Einträge + 21 eigene Dateien): 0 Fehler unter src/, nur eigene Tests plus die bekannten Ausnahmen request-context.test.ts und tests/web/sample-monitor.ts; die Zone `system-monitor` in .fallowrc.main.jsonc bliebe leer. Abweichungen: drei Tests aus 03 mit leerer Liste und der Lücken-Fall in key-overview-order.test.ts angepasst. Menütext jetzt unter `systemMonitor.menu` (breaking-changes).

2026-12-18 (Orchestrator): Übergabe in die Prüfspalte, 7 von 7 Kriterien abgehakt. Endergebnisse (lokal, Linux, seriell, HEAD 6be2c25db): format, typecheck (mit vue-tsc), oxlint und ESLint (in Teilen) sauber; quality:static sauber; quality:change --base origin/main ohne Befund; Vitest node 10042 (26 übersprungen), node-io 159, dom 4004, renderer-node 2927, ssr 167, clickdummy 44, lint 453; build mit Budget, build:e2e grün; E2E (Fake) 176/176. CI (Hilfszweig ci/erweiterungen-bau): Linux, macOS und ESLint grün; Windows grün, der Test des MCP-Server-Modus nach d705df8a7; letzter CI-Lauf 50238128742 auf 6be2c25db ganz grün (Linux, macOS, Windows mit MCP-Server-Modus, ESLint). Nicht gelaufen (Speicher): `npm run check` mit Coverage in einem Zug und `check:full` (gepackte Fuses). Flakes: preview-watch unter Windows (unverändert), Zeitpunkt der Zustellung der Inbox unter Windows (`delivery.test.ts`, im zweiten Lauf grün). Von Hand prüfen: nichts Eigenes. Offene P2: keine nur für dieses Ticket.
