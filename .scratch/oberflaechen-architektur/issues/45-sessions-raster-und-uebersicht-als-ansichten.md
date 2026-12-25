# 45: Sessions: Raster und Übersicht als Ansichten

**What to build:** Raster, Übersicht und Auswahl der Sessions sind Ansichten der Erweiterung `sessions`; der Rahmen importiert keine Komponente der Sessions mehr.

**Type:** task

**Blocked by:** 31, 33, 39, 44

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 5 · Entscheidungen 1, 9, 19, 26, 27, 58, 62

**Anforderungen:** A4, A6, A11, A17, A21

Größe: 327 Dateien im Bereich, 13 davon importieren den Store `view`. Muster: Ticket 31 (Explorer) und das Rezept in `docs/howto/neue-kern-erweiterung.md`. Der Umzug läuft ohne Umstellung auf Basis-Komponenten (Entscheidung 62): Aussehen und Markup bleiben.

**Geteilte Dateien:** Erlaubnisliste (Ticket 17), Zuordnung (Ticket 16) und Liste der Importeure (Ticket 18): nur die eigenen Zeilen ändern.

## Abnahmekriterien

- [ ] Die Erlaubnisliste aus Ticket 17 hat keine Zeile mehr, die in den Bereich Sessions zeigt: Komponenten, reine Module, Stores und Composables erreicht der Rahmen nur noch über die Beiträge der Erweiterung `sessions`.
  - Prüfung: standard · Diff der Erlaubnisliste zeigt nur Streichungen · test
- [ ] Die Dateien des Bereichs, die einen Rahmen-Store außer den vier Diensten (Entscheidung 97) und `plugin-slots` (bis Stufe 6, Entscheidung 118) importieren, nutzen die schmale API und sind von der Liste aus Ticket 18 gestrichen; eine Ansicht des Bereichs spricht keine andere direkt an.
  - Prüfung: standard · Diff der Liste zeigt die Streichungen · test
- [ ] `EnvironmentView.vue` importiert `SessionOverview` und `SessionPicker` nicht mehr; das Raster mit seinen Kacheln zeigt der Rahmen über `ViewHost`.
  - Prüfung: standard · Importe aus `components/frame` in Komponenten der Sessions: 0, außer den in Ticket 66 genannten · manual
- [ ] Die Invarianten aus Ticket 44 halten: Die dort genannten Tests sind grün.
  - Prüfung: critical · Tests aus Ticket 44 · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
