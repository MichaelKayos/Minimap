# 48: Terminal: zieht um

**What to build:** Der Rahmen importiert nichts mehr aus dem Bereich Terminal; `EnvironmentTerminals.vue` entfällt.

**Type:** task

**Blocked by:** 31, 33, 35, 36, 39, 44

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 5 · Entscheidungen 1, 9, 10, 12, 27, 37, 57, 58, 62, 67, 95, 102

**Anforderungen:** A4, A6, A11, A17, A21

Größe: 36 Dateien im Bereich, dazu 1 Dialog. Muster: Ticket 31 (Explorer) und das Rezept in `docs/howto/neue-kern-erweiterung.md`. Der Umzug läuft ohne Umstellung auf Basis-Komponenten (Entscheidung 62): Aussehen und Markup bleiben.

**Geteilte Dateien:** Erlaubnisliste (Ticket 17), Zuordnung (Ticket 16) und Liste der Importeure (Ticket 18): nur die eigenen Zeilen ändern.

## Abnahmekriterien

- [ ] Die Erlaubnisliste aus Ticket 17 hat keine Zeile mehr, die in den Bereich Terminal zeigt: Komponenten, reine Module, Stores und Composables erreicht der Rahmen nur noch über die Beiträge der Erweiterung `terminal`.
  - Prüfung: standard · Diff der Erlaubnisliste zeigt nur Streichungen · test
- [ ] Die Dateien des Bereichs, die einen Rahmen-Store außer den vier Diensten (Entscheidung 97) und `plugin-slots` (bis Stufe 6, Entscheidung 118) importieren, nutzen die schmale API und sind von der Liste aus Ticket 18 gestrichen; eine Ansicht des Bereichs spricht keine andere direkt an.
  - Prüfung: standard · Diff der Liste zeigt die Streichungen · test
- [ ] `EnvironmentTerminals.vue` und die vier Bühnen-Props von `EnvironmentView.vue` gibt es nicht mehr; Terminal und Shell laufen über den Ansichts-Vertrag, wie im Versuch aus Ticket 12 gezeigt.
  - Prüfung: standard · Dateien und Props entfallen; kein Behälter eigens für das Terminal im Rahmen · manual
- [ ] Beim Umhängen zwischen Kachel, Feld und rechter Leiste bleibt dieselbe Instanz bestehen; nie schreiben zwei Prozesse in eine Session.
  - Prüfung: critical · Bestehende Tests des Terminals grün; E2E `--affected`; Film aus `npm run live` · test
- [ ] `use-terminal-slots` entfällt.
  - Prüfung: standard · Datei entfällt · manual
- [ ] `scripts/quality/plugin-removal.json` führt die Dateien des Bereichs als eigene der Erweiterung `terminal`, und `npm run probe:remove -- terminal` besteht oder scheitert nur an Importen, die noch als Zeile auf der Erlaubnisliste aus Ticket 17 stehen.
  - Prüfung: standard · Ausgabe der Probe im Kommentar; jede gemeldete Datei steht auf der Erlaubnisliste · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen, dazu die Ausnahmen unten (Entscheidung 95).
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile außer den genannten · manual

Ausnahmen von der Testregel:

- `tests/unit/renderer/src/components/frame/EnvironmentTerminals.test.ts`, `EnvironmentTerminals.tabs.test.ts` und `tests/unit/renderer/src/composables/use-terminal-slots.node.test.ts` entfallen mit ihrem Gegenstand. Der Kommentar nennt je Fall, wo er danach geprüft wird; kein Fall fällt ersatzlos weg.
- Der Versuch (Ticket 12) nennt sechs weitere Unit-Testdateien, die den alten Aufbau prüfen. Ihre Zeilen trägt dieses Ticket hier ein, und der Nutzer bestätigt sie, bevor es sie ändert (Entscheidung 116).

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, nachgezogen mit den Entscheidungen 95 bis 110 (dritte Prüfung, Ticket 15).
- 2026-12-25, nachgezogen mit den Entscheidungen 112 bis 118 (Nachprüfung, Ticket 15).
