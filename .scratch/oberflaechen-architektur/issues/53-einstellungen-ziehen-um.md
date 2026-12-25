# 53: Einstellungen: ziehen um, mit Datei der Umgebung

**What to build:** Der Rahmen importiert nichts mehr aus den Einstellungen; die Datei der Umgebung (`environment-file`) gehört dazu, und fällt die Erweiterung aus, bleibt die Liste der Erweiterungen erreichbar.

**Type:** task

**Blocked by:** 31, 33, 39

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 5 · Entscheidungen 1, 9, 23, 27, 34, 52, 58, 61, 62, 67

**Anforderungen:** A4, A6, A11, A17, A21

Größe: 75 Dateien im Bereich, dazu 2 in `environment-file`. Muster: Ticket 31 (Explorer) und das Rezept in `docs/howto/neue-kern-erweiterung.md`. Der Umzug läuft ohne Umstellung auf Basis-Komponenten (Entscheidung 62): Aussehen und Markup bleiben. Kein Clickdummy für den Ausfall (Entscheidung 61).

**Geteilte Dateien:** Erlaubnisliste (Ticket 17), Zuordnung (Ticket 16) und Liste der Importeure (Ticket 18): nur die eigenen Zeilen ändern.
**Wartet auf:** app-rahmen/121 aus Pull Request #369 und den Abgleich danach: Das Ticket stellt die Quelle der Einstellungsseite auf die Definitionen um; der Umzug folgt ihm (Entscheidung 76). Die Schicht der Einstellungen bleibt im Kern; diese Erweiterung ist nur die Seite.


## Abnahmekriterien

- [ ] Die Erlaubnisliste aus Ticket 17 hat keine Zeile mehr, die in den Bereich Einstellungen zeigt: Komponenten, reine Module, Stores und Composables erreicht der Rahmen nur noch über die Beiträge der Erweiterung `settings`.
  - Prüfung: standard · Diff der Erlaubnisliste zeigt nur Streichungen · test
- [ ] Die Dateien des Bereichs, die einen Rahmen-Store außer den vier Diensten (Entscheidung 97) und `plugin-slots` (bis Stufe 6, Entscheidung 118) importieren, nutzen die schmale API und sind von der Liste aus Ticket 18 gestrichen; eine Ansicht des Bereichs spricht keine andere direkt an.
  - Prüfung: standard · Diff der Liste zeigt die Streichungen · test
- [ ] Fällt die Erweiterung `settings` aus, zeigt der Rahmen an ihrer Stelle „nicht verfügbar“ mit einem Weg zur Liste der Erweiterungen; die Liste läuft ohne jede Erweiterung.
  - Prüfung: standard · Komponententest mit fehlgeschlagener Erweiterung `settings` · test
- [ ] Der abgesicherte Start bleibt, was er ist: Keine Nutzer-Erweiterung läuft, Kern-Erweiterungen laufen.
  - Prüfung: standard · Bestehende Tests des abgesicherten Starts grün · test
- [ ] Abschnitte anderer Erweiterungen in den Einstellungen erscheinen wie vorher.
  - Prüfung: standard · Bestehende Tests der Abschnitte grün · test
- [ ] `scripts/quality/plugin-removal.json` führt die Dateien des Bereichs als eigene der Erweiterung `settings`, und `npm run probe:remove -- settings` besteht oder scheitert nur an Importen, die noch als Zeile auf der Erlaubnisliste aus Ticket 17 stehen.
  - Prüfung: standard · Ausgabe der Probe im Kommentar; jede gemeldete Datei steht auf der Erlaubnisliste · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
