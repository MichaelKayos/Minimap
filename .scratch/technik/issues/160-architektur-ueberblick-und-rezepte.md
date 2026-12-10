---
stage: verify
---

# 160: Überblick über die Architektur und Rezepte für häufige Änderungen

**What to build:** `docs/architecture.md` auf einer Seite und `docs/howto/` mit Rezepten für häufige Änderungen, dazu ein Block „Konventionen“ in CLAUDE.md und veraltete Doku richtiggestellt.

**Type:** task

**Blocked by:** codebase-quality/71

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 0.5. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 7 (Docs) und 4. **Was:** `docs/architecture.md`, eine Seite: Schichten, Ordner, was wohin gehört, welche Regel welches Werkzeug prüft. Dazu `docs/howto/` mit je einer kurzen Datei: Anfrage oder Ereignis hinzufügen, Port mit Adapter, Ansicht im Hauptbereich, gespeicherte Einstellung, Menübefehl mit Kürzel, Dialog, E2E-Fall, Feld am Ticket. Jedes Rezept nennt die Dateien in der Reihenfolge, in der man sie ändert. In CLAUDE.md ein Block „Konventionen“: Bezeichner englisch; Kommentare, Testnamen und Tickets deutsch; ein Muster für Ergebnisse statt Ausnahmen (aus Paket 2.12, bis dahin der heutige Stand); wo Tests und Fixtures liegen. Veraltetes richtigstellen: `docs/review/spec.md` Abschnitt 2.2 als überholt kennzeichnen und auf den Überblick zeigen; README und `docs/electron-testing.md` (fallow blockiert; drei Vitest-Projekte; Fixtures unter `fixtures/`; sechs Bilder).

## Abnahmekriterien

- [x] Ein Unteragent ohne Vorwissen fügt nur mit `docs/architecture.md` und dem Rezept eine Probe-Anfrage hinzu (Arbeitsbaum, wird verworfen) und meldet, was fehlte; die Lücken sind geschlossen.
- [x] Jede Pfadangabe in den neuen Dateien zeigt auf eine vorhandene Datei (Skript oder Test).
- [x] CLAUDE.md verweist auf beide; es bleibt kurz.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.

### 2026-12-09, Umsetzung (Unteragent, ein Commit; nichts abgehakt)

**Angelegt:** `docs/architecture.md` (97 Zeilen), `docs/howto/README.md` (Übersicht) und acht Rezepte: `anfrage-oder-ereignis.md`, `port-mit-adapter.md`, `ansicht-im-hauptbereich.md`, `gespeicherte-einstellung.md`, `menuebefehl-mit-kuerzel.md`, `dialog.md`, `e2e-fall.md`, `feld-am-ticket.md` (je 23 bis 37 Zeilen).

**Geändert:** `CLAUDE.md` (Block „Conventions“ mit Verweisen auf beide, englisch wie die übrige Datei); `docs/review/spec.md` 2.2 als überholt gekennzeichnet, Verweis auf Ticket 135 und den Überblick; `README.md`, `README.de.md` (fallow blockiert bei totem Code, Zyklen, Grenzen und Budget; drei Vitest-Projekte; sechs Bilder statt vier); `docs/electron-testing.md` (fallow blockiert, auch in CI; drei Vitest-Projekte mit `ssr`; Fixtures unter `fixtures/<Bereich>/` statt neben dem Modul; `tests/unit/scripts/` gab es nicht, die Prüfungen der Skripte stehen in `tests/lint/`).

**Dateien je Änderung, nachgezählt (ohne Tests) gegen den Review, Abschnitt 4.** Gezählt am Code und an den genannten Commits; Abweichungen mit Grund:

| Rezept | Review | gezählt | Abweichung |
|---|---|---|---|
| Anfrage mit Ein- und Ausgabe | 4 bis 9 | 4 bis 10 | 10, wenn die Komponente selbst ruft: Store fällt weg, beide Erlaubnislisten (`eslint.config.js`, `tests/lint/komponenten-ohne-schreiben.test.ts`) kommen dazu. Der Zähler in `contract-manifest.test.ts` ist mitgezählt. |
| Port mit Adapter | 7 bis 9 | 4 bis 10 | 4 für Weg B (Import in `compose.ts`), 6 für `AppParts`, 8 mit Route, 10 mit Lint-Regel für die Bibliothek. `GitFiles` heute: 9. |
| Ansicht im Hauptbereich | 6 bis 8, mit „Gehe zu“ etwa 13 | 5 bis 8, mit „Gehe zu“ 12 bis 15 | Spanne genauer; dazu die feste Liste in `tests/unit/main/menu/menu-template.test.ts`. |
| Gespeicherte Einstellung | 6 bis 7 | 8 bis 9 | Seit technik/123 und 124 entsteht das Modul in `compose.ts` und geht über `RouteDependencies` (`all.ts`) an `routes/app.ts`: zwei Dateien mehr. Zähler im Manifest mitgezählt. |
| Menübefehl mit Kürzel | 8 | 8, dazu 1 bis 2 Tests mit festen Listen | Quelltext stimmt; der Review zählt die festen Listen in `menu-template.test.ts` (Aktionen, `ENVIRONMENT_ONLY`) und den Zähler des Vertrags nicht. |
| Dialog mit Kürzel und Menü | 10 bis 12 | 12, dazu 2 Tests mit festen Listen | ohne Menü 4 bis 6. |
| E2E-Fall | – | 1 bis 7 | nicht im Review. |
| Feld am Ticket | 8 bis 10, keine im Hauptprozess | 6 bis 10, dazu bis zu 17 Dateien mit Testdaten | Nur lesen und zeigen braucht 6; ändern bis 10. Ein Pflichtfeld bricht die Typprüfung in `tests/unit/builders.ts`, `tests/web/sample-data.ts` und 15 Testdateien mit vollständigen Tickets. Hauptprozess: bestätigt keine. |

**Pfadprüfung:** Skript im Scratchpad (nicht im Repo): jede Angabe in Backticks mit `/` oder Dateiendung, relativ zur Wurzel, und jeder relative Markdown-Link, relativ zur Datei, mit `test -e`. Platzhalter mit `<…>`, `*` oder `…` ausgenommen. Ergebnis für `docs/architecture.md` und `docs/howto/*.md`: 349 Angaben geprüft, 0 fehlen.

**Nicht ausgeführt:** `npm run check` und `npm test` (Auftrag, Speicher). `npm run format` scheitert im Arbeitsbaum, weil `oxfmt` im gemeinsamen `node_modules` des Hauptbaums fehlt (`sh: oxfmt: not found`; nach codebase-quality/71 dort noch kein `npm install`). Geändert sind nur Markdown-Dateien, die oxfmt nicht formatiert. `npm run lint` entfällt, kein Code geändert.

**Offen:** Kriterium 1 (Probe ohne Vorwissen) macht der Koordinator.
- 2026-12-09, Probe ohne Vorwissen (Kriterium 1), durch den Koordinator: Ein frischer Agent (sonnet) bekam nur `docs/architecture.md` und `docs/howto/anfrage-oder-ereignis.md` und fügte in einem Wegwerf-Arbeitsbaum die Anfrage `app.windowCount` hinzu (Vertrag, Route, Store, Zähler; dazu zwei Tests). Typprüfung, Lint, die betroffenen Tests und das Projekt `lint` waren grün; 4 Dateien ohne Tests, in der Spanne des Rezepts. Gemeldete Lücken, im Rezept behoben: Schlüssel camelCase gegen Kanal kebab-case; vorhandenes Teil hinter einem `Pick<…>` der Route samt Fake im Test; welcher Store; Zähler „um 1 erhöhen“; Beispiel für einen Router-Fake mit `handle`; Store-Tests nutzen `vi.mock` auf `app/api` (13 von 13), nicht die Fake-API (das Rezept war hier falsch). Der Arbeitsbaum ist gelöscht.
- 2026-12-09, Koordinator, Abschluss Welle 0: `npm run check` grün (482 Testdateien, 5357 Tests), `npm run test:e2e` grün (fake 103, real 3, sprache 1, englisch 1), `quality:change` gegen den Stand nach der Formatierung (ff364354) ohne neuen Befund mit Gate; Reviews Standards und Spezifikation eingearbeitet (bc36e9fb). CI auf PR 20, Stand e553c8be: Prüfungen grün unter Windows, macOS und macOS mit Node 26 (https://github.com/MichaelKayos/Minimap/actions/runs/48414495281), Electron E2E grün unter Windows und macOS (https://github.com/MichaelKayos/Minimap/actions/runs/48414495287; macOS im zweiten Versuch, der erste bekam keinen Runner). Kriterien abgehakt, in die Prüfspalte.
