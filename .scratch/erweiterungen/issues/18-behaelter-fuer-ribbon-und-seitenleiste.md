---
stage: verify
---
# 18: Behälter für Ribbon, Seitenleiste und Dienste für den Kern

**What to build:** Die letzten Behälter, die die Inbox braucht, bevor Ticket 08 sie herausnehmbar macht: Ribbon-Bereiche mit Zählern, Listen der Seitenleiste und ein Beitrag, über den der Kern einen Dienst einer Erweiterung optional nutzt (Workflow-Zustellung über `inboxWriter`). Abgespalten aus Ticket 05 (Kriterien 3–5 dort teilweise).

**Type:** task

**Blocked by:** 05

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), [Architektur](../specs/architektur.md) §3, Kommentar in [05](05-routen-und-zusammenbau-je-erweiterung.md) („Anleitung für 08“).

## Entscheidungen

1. Ribbon-Bereiche stehen in den Daten (`ribbonAreas: { <bereich>: { overview, page, before, icon } }`); Seitenleisten-Liste und Zähler im Renderer-Teil (`sidebarLists`, `ribbonCount`). Gespeicherte `sidebarTabs` bleiben gültig.
2. Der Kern nutzt einen Dienst einer Erweiterung nur über einen Beitrag in `MainContributions` (z. B. `agentDelivery`), nie über einen Import. Fehlt die Erweiterung, ist der Beitrag leer und der Kern verhält sich wie ohne sie (Orchestrator, 2026-12-17).

## Abnahmekriterien

- [x] Ribbon-Bereiche, ihre Reihenfolge, Übersicht, Seite, Kürzel (`go-<bereich>`, `AREA_STEPS`) und Zähler (`attentionTotal`) kommen für Erweiterungen aus der Liste; Reihenfolge und Verhalten der App bleiben, bestehende Tests ohne geänderte Erwartung grün.
  - Beleg: test · tests/unit/shared/plugins/ribbon-areas.test.ts, tests/unit/shared/plugins/ribbon-probe.test.ts grün im Endlauf · 8a4c94e87
- [x] Listen der Seitenleiste (Panel, `focusers`, Überschrift) kommen für Erweiterungen aus dem Renderer-Teil.
  - Beleg: test · tests/unit/renderer/src/plugins/slots.node.test.ts, tests/unit/renderer/src/frame/plugin-areas.node.test.ts grün im Endlauf · 1c0cd61d5
- [x] Gespeicherte Bereiche (`STORED_RIBBON_AREAS`/`sidebarTabs`) eines entfernten Bereichs fallen beim Lesen still auf die Vorgabe zurück (Valibot, kein Fehler).
  - Beleg: test · tests/unit/shared/settings.test.ts („ein Bereich einer entfernten Erweiterung fällt still auf die Vorgabe zurück“) grün im Endlauf · 8a4c94e87
- [x] Der Kern nutzt die Workflow-Zustellung über einen Beitrag; ohne Beitrag läuft der Workflow wie ohne Inbox. Test mit und ohne Beitrag.
  - Beleg: test · tests/unit/main/app/workflow-actors.test.ts („ohne Beitrag zur Zustellung“), tests/unit/main/ipc/plugins/probe.test.ts (mit Beitrag) grün im Endlauf · 22e94723d
- [x] Eine Probe-Erweiterung (nur in Tests) mit Ribbon-Bereich, Liste, Zähler und Zustellungs-Beitrag kommt an und lässt sich ohne fremde Datei unter `src/` entfernen.
  - Beleg: test · ribbon-probe.test.ts und probe.test.ts; Probe „Entfernen“ typgeprüft grün im Endlauf · 35a4a6ffe
- [x] Rezept `docs/howto/neue-kern-erweiterung.md` und `docs/architecture.md` nennen die neuen Behälter.
  - Beleg: commit · docs/howto/neue-kern-erweiterung.md und docs/architecture.md nennen die Behälter · 39d1ac267

## Comments

2026-12-17 (Orchestrator): Neu angelegt im Lauf PR #49 aus dem Bericht zu Ticket 05; betroffene Dateien laut Schreiber: `frame/ribbon.ts` (`RIBBON_AREAS`, `STORED_RIBBON_AREAS`, `WITH_OVERVIEW`, `PAGE_AREAS`), `frame/go-commands.ts`, `ribbon-entries.ts`, `ribbon-counts.ts`, `use-ribbon-counts`, `SidePanel.vue`, `SidebarHeading`, `OverviewArea` in `use-sidebar-actions`, `src/main/app/workflow-actors.ts`.

2026-12-17 (Orchestrator): gebaut in Welle 6 (Lauf PR #49), Prüfung am Ende. Commits 22e94723d, 8a4c94e87, 1c0cd61d5, 39d1ac267, 35a4a6ffe, c06e48191, 817462a78. check:fast: Vitest 9532 grün; tsc, vue-tsc, oxlint einzeln grün; Lint-Tests gezielt 84; quality:change und fallow-Grenzen ohne Befund; Probe „Entfernen“ typgeprüft (fand einen echten Fehler in `go()`, behoben). Abweichungen: Daten zusätzlich `title(m)` und `focus?`; `overview: true` verlangt `page`; `sidebarLists` optional; Kopfzeilen von Erweiterungs-Bereichen noch ohne Aktionen. Zustellung: `agentDelivery` in `MainContributions`, ohne Beitrag `reject`.

2026-12-18 (Orchestrator): Übergabe in die Prüfspalte, 6 von 6 Kriterien abgehakt. Endergebnisse (lokal, Linux, seriell, HEAD 6be2c25db): format, typecheck (mit vue-tsc), oxlint und ESLint (in Teilen) sauber; quality:static sauber; quality:change --base origin/main ohne Befund; Vitest node 10042 (26 übersprungen), node-io 159, dom 4004, renderer-node 2927, ssr 167, clickdummy 44, lint 453; build mit Budget, build:e2e grün; E2E (Fake) 176/176. CI (Hilfszweig ci/erweiterungen-bau): Linux, macOS und ESLint grün; Windows grün, der Test des MCP-Server-Modus nach d705df8a7; letzter CI-Lauf 50238128742 auf 6be2c25db ganz grün (Linux, macOS, Windows mit MCP-Server-Modus, ESLint). Nicht gelaufen (Speicher): `npm run check` mit Coverage in einem Zug und `check:full` (gepackte Fuses). Flakes: preview-watch unter Windows (unverändert), Zeitpunkt der Zustellung der Inbox unter Windows (`delivery.test.ts`, im zweiten Lauf grün). Kopfzeilen von Bereichen der Erweiterungen noch ohne Aktionen. Von Hand prüfen: nichts Eigenes. Offene P2: keine nur für dieses Ticket.
