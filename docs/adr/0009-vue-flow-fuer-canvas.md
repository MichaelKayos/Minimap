# Vue Flow für die Canvas-Ansicht

Die Ansicht für `.canvas`-Dateien baut auf Vue Flow (`@xyflow/vue` mit `NodeResizer`, `Background` und `MiniMap`; früher die einzelnen Pakete `@vue-flow/*`). Eine eigene Fläche aus SVG/DOM wäre ein Vielfaches der Arbeit: Zoom, Auswahl, Größe ändern, Kanten ziehen und Tastatur kämen alle von Hand. React-Bibliotheken (React Flow, tldraw, Excalidraw) scheiden aus, weil der Renderer dann zwei UI-Frameworks hätte. `json-canvas-viewer` zeigt nur an, ist nicht für Vue gemacht und kennt Advanced Canvas nicht.

Das Dateiformat gehört Vue Flow nicht: Schema, Lesen, Schreiben und Zusammenführen entstehen selbst in `src/shared/canvas/` und kennen Vue Flow nicht. Zwischen beiden liegt eine Übersetzungsschicht. So bleibt die Datei, nicht das Modell der Bibliothek, die Wahrheit, und unbekannte Felder aus Obsidian gehen beim Speichern nicht verloren.

Grundlage: [Spec](../superpowers/specs/2026-12-04-canvas-design.md), Abschnitt „Ansätze“; entschieden am 4. Dezember 2026.
