# Canvas-Bestand auf main

Geprüft am 15.12.2026 gegen [6c1711875](https://github.com/MichaelKayos/Minimap/commit/6c1711875dd9c13f7d1b64452706a43da74130a1). Dieser Merge übernimmt PR 65. Sein Dateibaum stimmt mit dem PR-Stand 4364c6c2c überein.

| Bereich | Bereits implementiert | Erweiterung für Whiteboards |
| --- | --- | --- |
| Einstieg | [FilePreview](../../../src/renderer/src/components/preview/FilePreview.vue) öffnet .canvas im [CanvasView](../../../src/renderer/src/components/canvas/CanvasView.vue). | Eigene [Ribbon-Ansicht](../../../src/shared/ribbon-areas.ts), Bibliothek und direkter Einstieg in denselben Editor. |
| Fläche | [CanvasSurface](../../../src/renderer/src/components/canvas/CanvasSurface.vue) stellt Vue Flow, Punktraster, Auswahl, Zoom, Verschieben, Verbinden und schwebende Leisten bereit. [WorkflowCanvas](../../../src/renderer/src/components/workflows/WorkflowCanvas.vue) nutzt sie ebenfalls. | Die Whiteboard-Ansicht füllt den [Arbeitsbereich](../../../src/renderer/src/components/frame/environment-view.css). Beim Einpassen der Knoten bleibt der Hintergrund randlos. |
| Elemente | [Toolbar](../../../src/renderer/src/components/canvas/CanvasToolbar.vue) für Text, Datei, Link und Gruppe. [Stile](../../../src/renderer/src/canvas/style-choices.ts) und [Modell](../../../src/shared/canvas/model.ts) mit acht Formen, Farben, Rahmenlinien, Textausrichtung, Kantenbeschriftung, Pfeilspitzen und Wegführung. | Haftnotiz als Voreinstellung prüfen, Freihandstriche ergänzen, Rahmenverhalten gegenüber Gruppen klären. |
| Quellen | [Dateiknoten](../../../src/renderer/src/components/canvas/CanvasFileBody.vue) öffnen Quellen und zeigen Bild, Markdown mit Sprung zur Überschrift oder Text. [Dateiwächter](../../../src/main/explorer/canvas-watch.ts) verfolgen Änderungen. | Fachliche Verweise auf Tickets und Sessions mit Status und verfügbaren Aktionen. |
| Bearbeitung | [Dokument](../../../src/renderer/src/composables/use-canvas-document.ts) mit Rückgängig, Wiederholen, automatischem Schreiben und [Zusammenführung](../../../src/shared/canvas/merge.ts). [Verlassen](../../../src/renderer/src/composables/use-canvas-leave.ts) schützt offene Änderungen. | Dieselbe Datei über beide Einstiege konsistent halten. Vorschläge mit dem aktuellen Boardstand abgleichen. |
| Speicher | [Canvas-Dateizugriff](../../../src/main/explorer/canvas-file.ts) prüft Umgebungsgrenzen und Dateiversionen. | Getrennter Profilzugriff für persönliche Boards. Projektgrenzen erhalten. |
| Agent | Externe Änderungen an der Datei werden übernommen. | Auswahl, Auftrag, Vorschau, Freigabe und Rückmeldung für Änderungen an Board, Tickets, Sessions und Dateien. |

## Prüfumfang

Vitest mit Filter `canvas` in den Projekten node, dom und ssr ergab 397 bestandene Tests in 41 Dateien. Drei Tests für Dateisymlinks wurden unter Windows wegen fehlender Rechte übersprungen. Die [E2E-Fälle](../../../tests/e2e/fake/08-vorschau-und-canvas.e2e.mjs) für Öffnen, Verschieben, externe Änderungen, Dateivorschauen, Textknoten und Kanten wurden gelesen. Die Browserprüfung des Clickdummys läuft getrennt vom Vue-Editor.
