---
stage: verify
---
# 03: Erweiterungs-Host im Kern mit leerer Liste

**What to build:** Baut die Typen `definePlugin`, `defineMainPlugin`, `defineRendererPlugin` und den Host in Haupt und Renderer, der Vertrag, Routen, Seiten, Reiter, Befehle, Einstellungen und Texte aus der Liste der Kern-Erweiterungen ableitet; die Liste ist noch leer. Form nach [Spike 02](../research/spike-02.md): drei Listen (`corePlugins` in `src/shared/plugins/`, `mainPlugins` in `src/main/ipc/plugins/`, `rendererPlugins` in `src/renderer/src/plugins/`), die Haupt- und Renderer-Teile mit `satisfies` gegen die gemeinsame Liste.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), [Architektur](../specs/architektur.md).

## Abnahmekriterien

- [ ] Mit leerer Liste verhält sich die App wie vorher; `npm run check` grün ohne geänderte Tests oder Regeln.
- [x] Jede Erweiterung bekommt einen Kind-`Scope` im Haupt und einen Effekt-Bereich im Renderer; Abschalten gibt alles frei, was sie registriert hat (Unit-Test mit einer Probe-Erweiterung).
  - Beleg: test · tests/unit/main/ipc/plugins/define.test.ts („Abschalten gibt alles frei“), tests/unit/renderer/src/composables/use-plugin-scopes.node.test.ts grün im Endlauf · 0505645c5
- [x] Drei Listen in gleicher Reihenfolge; `mainPlugins` und `rendererPlugins` erfüllen `MainPartsOf<CorePlugins>` bzw. `RendererPartsOf<CorePlugins>` per `satisfies`: Fehlt ein Teil, scheitert die Übersetzung (Probe: `tsc` TS1360). Haupt- und Renderer-Teile importieren sich nicht gegenseitig.
  - Beleg: test · tests/unit/main/ipc/plugins/define.test.ts und tests/unit/renderer/src/plugins/define.node.test.ts („die Typprüfung verlangt jeden Teil“) grün im Endlauf · d34cc48e1
- [x] Haupt-Teile liegen unter `src/main/ipc/plugins/` (nicht `src/main/plugins/`), melden Routen mit `routes(router, parts)` und liefern je Bereich ein `Disposable`; `routeAll` ruft sie auf, `tests/unit/main/ipc/routes/coverage.test.ts` bleibt unverändert grün. `Parts` nennt, was der Teil braucht, und `routeAll` prüft es beim Übersetzen.
  - Beleg: test · tests/unit/main/ipc/plugins/define.test.ts; coverage.test.ts im Lauf nur durch den Merge von main geändert grün im Endlauf · 0505645c5
- [x] Neue fallow-Zone `renderer-plugins`: darf `components`, `composables`, `stores`, `app`, `renderer` und `shared` importieren, wird nur aus `components/frame` importiert; `npx fallow` ohne neue Grenzverletzung. Symbole der Befehle liegen im shared-Teil, `SearchIcon` zieht nach `src/shared`; Renderer-Teile typisieren Komponenten als `object`, das ESLint-Verbot für `vue` in reinen Modulen bleibt.
  - Beleg: befehl · fallow-Grenzen mit Zone renderer-plugins (.fallowrc.jsonc), quality:static ohne Befund; SearchIcon in src/shared/search-icon.ts · 82c35b2a3
- [x] Kern-Erweiterungen behalten Bereiche, Kanäle, Befehls-IDs und gespeicherte Einstellungsschlüssel (`inbox.*`, `monitor.*`, `system-monitor`); `ext.<id>.*`, `<id>.<befehl>` und `<id>.<key>` gelten nur für Nutzer-Erweiterungen (Test mit Probe-Erweiterung; `docs/breaking-changes.md` nennt die Regel).
  - Beleg: test · tests/unit/shared/plugins/registry.test.ts (Kern behält Namen, Nutzer bekommt Namensräume); Regel in docs/breaking-changes.md grün im Endlauf · baa8aaa3b
- [x] Titel eines Befehls lesen nur den eigenen Katalog (`title: (m) => m.<id>.menu`), kein Typ-Zyklus über `Messages` (TS2456).
  - Beleg: test · tests/unit/shared/plugins/registry.test.ts (@ts-expect-error TS2456) grün im Endlauf · baa8aaa3b
- [x] Seiten tragen Angaben `filter` (Strg+F nimmt den Filter der Seite) und `hidden` (Seite erfährt, ob sie verdeckt ist) und sind entweder gleich geladen (`component`) oder lazy (`load`).
  - Beleg: test · tests/unit/renderer/src/plugins/define.node.test.ts („gleich geladen oder lazy“); `filter`/`hidden` in src/shared/plugins/define.ts grün im Endlauf · d34cc48e1
- [x] Menü und Übersicht der Kürzel lesen die Folge der Schlüssel; ein Befehl einer Erweiterung nennt seinen Platz mit `before: '<Befehl des Kerns>'`, für Menü und für die Übersicht der Kürzel (`key-overview`). Eine unbekannte ID scheitert beim Start in `inMenuOrder`; ein Test fängt die Reihenfolge der Übersicht.
  - Beleg: test · tests/unit/shared/key-overview-order.test.ts und registry.test.ts (`before`, unbekannte ID scheitert) grün im Endlauf · baa8aaa3b
- [x] Disjunktheit: Kern gegen Erweiterung prüft eine Typprüfung `Disjoint<Kern, Erweiterungen>` (heute überschreibt der Spread still); Erweiterung gegen Erweiterung prüft `merged` weiter zur Laufzeit (`plugin-duplicate:<art>:<name>`). Typtest mit absichtlicher Kollision.
  - Beleg: test · tests/unit/shared/plugins/registry.test.ts (Disjoint mit @ts-expect-error, plugin-duplicate zur Laufzeit) grün im Endlauf · 5cd54a620
- [x] Ableitungen über die Vereinigung sind distributiv (`PagesOf` und jedes `keyof L[number][…]`); Test mit zwei Erweiterungen, die verschiedene Schlüssel tragen.
  - Beleg: test · tests/unit/shared/plugins/registry.test.ts („distributiv: zwei Erweiterungen“) grün im Endlauf · baa8aaa3b
- [x] Die Typprüfung dauert gegenüber vorher nicht messbar länger (Spike: 36,8 s gegen 36,7 s; Instanziierungen +0,5 %); ESLint lädt `contract` über `runnerImport`, daher kein Import mit Node oder Vue in `src/shared/plugins/`.
  - Beleg: befehl · tsc --extendedDiagnostics: +0,6 % Typen, Dauer im Rauschen; kein Import von vue, node: oder electron in src/shared/plugins/ (grep) · 82c35b2a3
- [ ] Beiträge werden aus den Daten der Erweiterung gelesen, bevor ihr Code läuft; Code startet beim ersten Gebrauch (Q17).
- [x] Befehle bekommen namensräumige IDs `<id>.<befehl>`, die für die CLI taugen (Q24); Einstellungsschlüssel `<id>.<key>`, Kollisionen scheitern an der Typprüfung.
  - Beleg: test · tests/unit/shared/plugins/registry.test.ts (IDs für die CLI, Kollision an der Typprüfung) grün im Endlauf · baa8aaa3b
- [x] Texte: Kern-Erweiterungen ohne de oder en scheitern an der Typprüfung (Q19).
  - Beleg: test · tests/unit/shared/plugins/registry.test.ts („ohne de oder en scheitern an der Typprüfung“) grün im Endlauf · baa8aaa3b
- [x] `docs/architecture.md` beschreibt den Host; ein Rezept „Neue Kern-Erweiterung“ unter `docs/howto/`.
  - Beleg: commit · docs/architecture.md (Erweiterungs-Host) und docs/howto/neue-kern-erweiterung.md · 5b8a4555f

## Comments

2026-12-17 (Orchestrator): angepasst an Spike 02 ([spike-02.md](../research/spike-02.md), Abweichungen 1 bis 7, 9 bis 11) und an die Entscheidung des Nutzers (Systemmonitor zuerst, Inbox in Ticket 08).

2026-12-17 (Orchestrator): gebaut in Welle 3 (Lauf PR #49), Prüfung am Ende. Commits 2613d5853, baa8aaa3b, 0505645c5, d34cc48e1, 82c35b2a3, 5b8a4555f, 5cd54a620, d89310d74. check:fast: Typen grün, Vitest 9446 grün, oxlint einzeln grün (im Verbund SIGKILL); Lint-Tests gezielt 223/223; quality:change und fallow-Grenzen ohne Befund; Typprüfung +0,6 % Typen, im Rauschen. Abweichungen: zusätzliche fallow-Zone `renderer-frame`; `origin: 'user'` schaltet die Namensräume für Nutzer-Erweiterungen ein. Kriterium Q17 (Code beim ersten Gebrauch) nur teilweise: Beiträge kommen aus Daten, Seiten laden lazy, aber Fabriken der Renderer-Befehle laufen beim Setup der Umgebung; echtes Starten beim ersten Gebrauch geht an Ticket 09 (API v1, Kontextobjekt statt Composables).

2026-12-18 (Orchestrator): Übergabe in die Prüfspalte, 14 von 16 Kriterien abgehakt. Endergebnisse (lokal, Linux, seriell, HEAD 6be2c25db): format, typecheck (mit vue-tsc), oxlint und ESLint (in Teilen) sauber; quality:static sauber; quality:change --base origin/main ohne Befund; Vitest node 10042 (26 übersprungen), node-io 159, dom 4004, renderer-node 2927, ssr 167, clickdummy 44, lint 453; build mit Budget, build:e2e grün; E2E (Fake) 176/176. CI (Hilfszweig ci/erweiterungen-bau): Linux, macOS und ESLint grün; Windows grün, der Test des MCP-Server-Modus nach d705df8a7; letzter CI-Lauf 50238128742 auf 6be2c25db ganz grün (Linux, macOS, Windows mit MCP-Server-Modus, ESLint). Nicht gelaufen (Speicher): `npm run check` mit Coverage in einem Zug und `check:full` (gepackte Fuses). Flakes: preview-watch unter Windows (unverändert), Zeitpunkt der Zustellung der Inbox unter Windows (`delivery.test.ts`, im zweiten Lauf grün). Offen: Kriterium 1 bleibt offen, weil `npm run check` als Ganzes mit Coverage nicht gelaufen ist (die Teile liefen einzeln grün, siehe oben). Kriterium 13 (Q17) bleibt offen: Nutzer-Erweiterungen starten über `lazyExtension` erst beim ersten Gebrauch (09), Kern-Erweiterungen laufen weiter über `parts` und die Fabriken der Renderer-Befehle beim Setup; das übernimmt Ticket 19 (Backlog). Von Hand prüfen: nichts Eigenes. Offene P2: keine nur für dieses Ticket.

2026-12-18 (Orchestrator): Weitere wackelnde Tests aus der CI am PR (Lauf 50248830857): `jobs/07-backlog-steuern/studio-vergleich` (aus main; Fokus nach „Freigabe fehlt“ beim ersten Lauf nicht auf „Entwurf vergleichen“, im Neustart grün).
