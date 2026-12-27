---
stage: verify
---
# 05: Routen und Zusammenbau je Erweiterung

**What to build:** Verdrahtet Routen und Teile im Zusammenbau je Kern-Erweiterung über `uses`/`provides` statt über die Sammelstellen `src/main/ipc/routes/all.ts` und `src/main/app/compose.ts`, damit parallele Arbeit dort nicht mehr kollidiert. Schafft außerdem die Behälter, die die Inbox braucht, damit sie sich in Ticket 08 ganz herausnehmen lässt ([Spike 02](../research/spike-02.md), Abweichung 8): Heute hängen 12 fremde Dateien unter `src/` und 13 Tests an ihr.

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), [Architektur](../specs/architektur.md).

## Abnahmekriterien

- [x] Eine neue Kern-Erweiterung ändert `routes/all.ts` und `compose.ts` nicht; nachgewiesen mit einer Probe-Erweiterung im Test.
  - Beleg: test · tests/unit/main/ipc/plugins/probe.test.ts (Probe-Erweiterung ohne Änderung an all.ts und compose.ts) grün im Endlauf · c8ad93c1b
- [x] Abhängigkeiten zwischen Erweiterungen sind typisiert, starten in Abhängigkeitsfolge, Zyklen scheitern (Q22); fehlt eine, steht die Erweiterung als „braucht X“.
  - Beleg: test · tests/unit/shared/plugins/order.test.ts (Startfolge, „braucht X“, Zyklus) grün im Endlauf · 36a8ec293
  - Beleg: test · tests/unit/main/ipc/plugins/uses.test.ts grün im Endlauf · 77d35b091
- [x] Behälter für Beiträge einer Erweiterung, aus der Liste gelesen und mit Typprüfung wie in 03: `uiCommands` (heute `inbox-search` in `shared/commands.ts`), Ribbon-Bereiche (`go-inbox`, `ribbon.ts`, `ribbon-counts.ts`, `STORED_RIBBON_AREAS`), Listen der Seitenleiste (`SidebarInboxList`), Einträge der Statusleiste, Suchquellen (`chats.ts`, `chat-text.ts`, `use-environment-search-sources.ts`), Tray (`app-tray.ts`), Follower in `useEnvironmentFollowers`, Einstellungen im Ordner (`SettingsFolder.vue`, `use-native-options.ts`) und Beispieldaten für `tests/web/` samt Fake-API (`tests/unit/fake-api.ts`).
  - Beleg: test · tests/unit/shared/plugins/containers.test.ts, tests/unit/renderer/src/plugins/slots.node.test.ts; Ribbon-Bereiche und Listen der Seitenleiste kamen mit Ticket 18 grün im Endlauf · 8a4c94e87
- [x] Beiträge zu Sessions, Autopilot und Beenden laufen über `uses`/`provides` (Q22), nicht über feste Aufrufe in `src/main/app`, `quit`, `sessions` und `windows` (heute 23 Dateien); der Zusammenbau startet die Dienste einer Erweiterung nur, wenn sie in der Liste steht.
  - Beleg: test · tests/unit/main/ipc/plugins/contributions.test.ts (closing, Sessions, keepsAlive); Namen im Kern allgemein seit 08 Teil 3 grün im Endlauf · 6c48f005e
- [x] Probe: Eine Probe-Erweiterung mit Beiträgen zu allen genannten Behältern lässt sich aus der Liste nehmen, ohne dass eine fremde Datei unter `src/` ändert (Test).
  - Beleg: test · tests/unit/main/ipc/plugins/probe.test.ts („aus der Liste genommen“) und tests/unit/shared/plugins/ribbon-probe.test.ts grün im Endlauf · 8a4c94e87
- [x] Der Haupt-Teil bekommt, was er braucht, über `Parts` und `uses`; kommt ein Port hinzu, ändert nur der Eintrag der Erweiterung etwas, nicht `all.ts` und `compose.ts` (Form `routes(router, parts)` aus 03, Vorstufe der Form für API v1, siehe 09).
  - Beleg: test · tests/unit/main/ipc/plugins/system-monitor.test.ts (Ports aus `parts.ports`, `pluginPortsOn`) grün im Endlauf · 77d35b091
- [x] Schnitt-Typen mit allen Kandidaten (Systemmonitor, Inbox, Canvas, Worktrees, Probe) nachgemessen: Dauer der Typprüfung und Instanziierungen notiert (Spike maß nur zwei Erweiterungen).
  - Beleg: befehl · tsc --extendedDiagnostics mit 5 Erweiterungen: +2,15 % Instanziierungen, Laufzeit im Rauschen · fd8af5dbe
- [x] fallow: eine Zone je Erweiterung, keine neuen Zyklen; `npm run quality:change` ohne neuen Befund.
  - Beleg: befehl · eine fallow-Zone je Kern-Erweiterung und Teil; quality:static und quality:change --base origin/main ohne Befund · b0081da95

## Comments

2026-12-17 (Orchestrator): angepasst an Spike 02 und Entscheidung des Nutzers: Ticket 05 schafft die Behälter, die die Inbox braucht (Abweichung 8, Risiken des Spikes); die Inbox zieht in Ticket 08 um.

2026-12-17 (Orchestrator): Hinweise aus 04: (1) Die fallow-Zone `system-monitor` in `.fallowrc.main.jsonc` ist fest; Zone je Erweiterung ableiten oder regeln (architektur.md §3). (2) `RouteDependencies` trägt Ports für nur einen Verwender; mit `uses`/`provides` reicht der Host Ports je Erweiterung. (3) Dienste einer Erweiterung haben kein eigenes `dispose`; für Abschalten zur Laufzeit (Q11) müssen laufende Polls mit dem Scope der Erweiterung enden, nicht nur mit dem Fenster-Scope.

2026-12-17 (Orchestrator): gebaut in Welle 5 (Lauf PR #49), Prüfung am Ende. Commits 36a8ec293, 77d35b091, 30587280d, c8ad93c1b, 626827e7d, 49090921c, 8218c5ce2, 6ee154576, fd8af5dbe. check:fast: Vitest 9521 grün; tsc, vue-tsc, oxlint einzeln grün (im Verbund Speicher); Lint-Tests gezielt 225; quality:change und fallow-Grenzen ohne Befund; Schnitt-Typen mit 5 Erweiterungen: +2,15 % Instanziierungen (tsc), Laufzeit im Rauschen. Gebaut: uses mit Startfolge (`needs`/`cycle` als Zustand), `provides`/`contributes` im Haupt-Teil, `MainContributions` (running, keepsAlive, ownSessions, environmentOpened, tray), Ports je Erweiterung (`parts.ports`, `pluginPortsOn`), uiCommands, Renderer-Behälter (followers, searchSources, statusItems, folderSettings, Store `plugin-slots`), Beispieldaten je Erweiterung unter tests/web/plugins/. Abweichungen: `provides` nicht in den Daten (die id nennt den Dienst); Tray-Port auf `sections` umgestellt. **Kriterien 3–5 teilweise:** Ribbon-Bereiche, Seitenleisten-Listen und die Nutzung eines Erweiterungs-Dienstes durch den Kern (Workflow-Zustellung) gehen an das neue Ticket [18](18-behaelter-fuer-ribbon-und-seitenleiste.md). Anleitung für den Umzug der Inbox steht im Bericht des Schreibers und ist in Ticket 08 übernommen.

2026-12-18 (Orchestrator): Übergabe in die Prüfspalte, 8 von 8 Kriterien abgehakt. Endergebnisse (lokal, Linux, seriell, HEAD 6be2c25db): format, typecheck (mit vue-tsc), oxlint und ESLint (in Teilen) sauber; quality:static sauber; quality:change --base origin/main ohne Befund; Vitest node 10042 (26 übersprungen), node-io 159, dom 4004, renderer-node 2927, ssr 167, clickdummy 44, lint 453; build mit Budget, build:e2e grün; E2E (Fake) 176/176. CI (Hilfszweig ci/erweiterungen-bau): Linux, macOS und ESLint grün; Windows grün, der Test des MCP-Server-Modus nach d705df8a7; letzter CI-Lauf 50238128742 auf 6be2c25db ganz grün (Linux, macOS, Windows mit MCP-Server-Modus, ESLint). Nicht gelaufen (Speicher): `npm run check` mit Coverage in einem Zug und `check:full` (gepackte Fuses). Flakes: preview-watch unter Windows (unverändert), Zeitpunkt der Zustellung der Inbox unter Windows (`delivery.test.ts`, im zweiten Lauf grün). Die in Welle 5 offenen Teile von Kriterium 3 bis 5 (Ribbon, Seitenleiste, Zustellung) hat Ticket 18 gebaut. Von Hand prüfen: nichts Eigenes. Offene P2: keine nur für dieses Ticket.
