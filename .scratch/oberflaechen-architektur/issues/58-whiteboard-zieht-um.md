# 58: Whiteboard: zieht um

**What to build:** Der Rahmen importiert nichts mehr aus dem Bereich Whiteboard.

**Type:** task

**Blocked by:** 31, 33, 39, 41

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 5 · Entscheidungen 1, 9, 27, 28, 35, 58, 62, 67, 83

**Anforderungen:** A4, A6, A11, A17, A21

Größe: 16 Dateien im Bereich; 1 Store unter den Importen des Rahmens. Muster: Ticket 31 (Explorer) und das Rezept in `docs/howto/neue-kern-erweiterung.md`. Der Umzug läuft ohne Umstellung auf Basis-Komponenten (Entscheidung 62): Aussehen und Markup bleiben.

**Geteilte Dateien:** Erlaubnisliste (Ticket 17), Zuordnung (Ticket 16) und Liste der Importeure (Ticket 18): nur die eigenen Zeilen ändern.

## Abnahmekriterien

- [ ] Die Erlaubnisliste aus Ticket 17 hat keine Zeile mehr, die in den Bereich Whiteboard zeigt: Komponenten, reine Module, Stores und Composables erreicht der Rahmen nur noch über die Beiträge der Erweiterung `whiteboard`.
  - Prüfung: standard · Diff der Erlaubnisliste zeigt nur Streichungen · test
- [ ] Die Dateien des Bereichs, die einen Rahmen-Store außer den vier Diensten (Entscheidung 97) und `plugin-slots` (bis Stufe 6, Entscheidung 118) importieren, nutzen die schmale API und sind von der Liste aus Ticket 18 gestrichen; eine Ansicht des Bereichs spricht keine andere direkt an.
  - Prüfung: standard · Diff der Liste zeigt die Streichungen · test
- [ ] Das Whiteboard öffnet auch ohne Umgebung wie vorher, als Überlagerung über `windowParts` (Entscheidung 83); `App.vue` importiert weder `WhiteboardHost.vue` noch `stores/whiteboard`.
  - Prüfung: standard · Bestehende Tests des Whiteboards grün; Erlaubnisliste ohne diese Zeilen · test
- [ ] `scripts/quality/plugin-removal.json` führt die Dateien des Bereichs als eigene der Erweiterung `whiteboard`, und `npm run probe:remove -- whiteboard` besteht oder scheitert nur an Importen, die noch als Zeile auf der Erlaubnisliste aus Ticket 17 stehen.
  - Prüfung: standard · Ausgabe der Probe im Kommentar; jede gemeldete Datei steht auf der Erlaubnisliste · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, seit #79 gibt es daneben die Whiteboard-Bibliothek (`components/whiteboards/`, `renderer/src/whiteboards/`, Seite und Ribbon-Bereich `whiteboards`). Sie gehört zur Kern-Erweiterung `canvas`, nicht zu `whiteboard`. Zwei Wege verbinden beide: der Beitrag `boardEditor`, den `WhiteboardHost.vue` und `use-whiteboard-to-editor` aus dem Rahmen-Store `plugin-slots` lesen (Ticket 62), und sechs direkte Importe der Canvas in den Bereich `whiteboard`: in `WhiteboardPreviewDrawing.vue`, `CanvasInkLayer.vue`, `CanvasPenPanel.vue` und `stores/whiteboard-library.ts` je einer, in `use-whiteboard-settled.ts` zwei (RAHMEN79-2). Ohne eigenen Weg dafür würde die Probe „Entfernen“ für `whiteboard` scheitern (gelesen, nicht gefahren).
- 2026-12-25, Weg für `WhiteboardHost` nach Entscheidung 83 nachgetragen (Ticket 13).
- 2026-12-25, Abgleich mit `main`: Die Whiteboard-Bibliothek (`components/whiteboards/`) gehört zu `canvas` und damit in den Umfang von Ticket 84, nicht hierher.
