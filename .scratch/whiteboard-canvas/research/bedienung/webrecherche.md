# Bedienung des Whiteboard-Editors

Stand 15.12.2026 · [Bedienbeispiel](../../../whiteboards/prototype/bibliothek/clickdummy.html#bedienung) · [Unabhängige Designprüfung](impeccable.md)

## Entscheidung für die Maus

Im Auswahlmodus markiert Ziehen auf freier Fläche. Das Mausrad zoomt ohne Zusatztaste um den Zeiger. Für eine vorübergehende Kamerabewegung dienen Leertaste und Ziehen oder die mittlere Maustaste. Die Hand ist ein dauerhaftes Werkzeug. Diese Trennung verhindert, dass die erste Auswahl das gesamte Board verschiebt.

| Referenz | Beobachtung | Anwendung in Minimap |
|---|---|---|
| [Miro · Typwechsel](https://help.miro.com/hc/en-us/articles/360017572314-Switch-type) | Das Objektmenü wandelt unter anderem Haftnotizen, Text und Formen um. | Die Leiste an der Auswahl ändert den Typ. Text, Farbe, Position und verbundene Karten bleiben erhalten. |
| [tldraw · Snapping](https://tldraw.dev/sdk-features/snapping) | Objektgrenzen, Mittelachsen und Griffe haben unterschiedliche Fangpunkte. Rasterfang ist separat konfiguriert. | Hilfslinien, Objektfang und Rasterfang trennen. Im Entwurf gelten sechs Bildschirmpixel Toleranz. Bei aktivem Raster und Objektfang hat ein nahes Objekt auf der jeweiligen Achse Vorrang. |
| [AutoCAD · Auswahlfenster und Kreuzen](https://help.autodesk.com/cloudhelp/2021/ENG/AutoCAD-Core/files/GUID-531FB60D-833B-4813-927A-42275CF6777D.htm) | Von links nach rechts gilt vollständiger Einschluss, in Gegenrichtung reicht eine Überschneidung. | Die Richtung entscheidet beim Ziehen. Kontur und Wort zeigen den Zustand. Ein Rechteck vollständig innerhalb eines großen Rahmens markiert dessen Inhalt, ohne den umgebenden Rahmen mitzunehmen. |
| [Miro · Maus und Trackpad](https://help.miro.com/hc/en-us/articles/360017731053-Using-Miro-with-a-mouse-trackpad-or-touchscreen) | Mausradzoom und Auswahlrechteck sind kombiniert. Die Hand und die Leertaste bieten getrennte Navigationswege. Trackpads haben ein eigenes Modell. | Das Mausmodell passt zu den gewünschten Gesten. Trackpad-Gesten separat auf Hardware testen. |
| [Obsidian Canvas](https://obsidian.md/help/plugins/canvas) | Ein Doppelklick startet die Kartenbearbeitung. Die mittlere Taste und die Leertaste bewegen die Ansicht. Vertikales Scrollen bewegt die Kamera. | Doppelklick und Verschieben übernehmen. Beim Mausrad hat die explizite Zoomentscheidung Vorrang. |
| [Miro · Verbindungen](https://help.miro.com/hc/en-us/articles/360017730733-Connection-lines) | Sichtbare Punkte an ausgewählten Objekten zeigen, wo Verbindungen beginnen. | Vier Anschlüsse erscheinen bei Hover, Auswahl oder Fokus. Eine Vorschau zeigt die Zielseite. Zwei Klicks sind eine Alternative zum Ziehen. |
| [Vue Flow · Viewport](https://vueflow.dev/learn/concepts/the-viewport) und [React Flow · Viewport](https://reactflow.dev/learn/concepts/the-viewport) | Kartenartige Navigation und Zeichenwerkzeuge belegen dieselbe Geste unterschiedlich. Beide Bibliotheken trennen Auswahl, Scrollen und Ziehen. | Für Whiteboards die Belegung explizit setzen. Die gemeinsame Fläche auch mit Datei- und Workflow-Editor testen. |
| [W3C · Ziehbewegungen](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) und [Mindestgröße von Zielen](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) | Wo Ziehen nicht wesentlich ist, braucht es eine Alternative mit einfachem Zeiger. Die Zielgröße beträgt grundsätzlich mindestens 24 × 24 CSS-Pixel, mit definierten Ausnahmen. | Für Anschlüsse 26 × 26 CSS-Pixel Trefferfläche um einen 12-Pixel-Punkt. Der Klickweg funktioniert ohne gedrückte Taste. Die Prüfung umfasst keine vollständige WCAG-Abnahme. |

## Bestehender Editor und Umsetzung

Das Projekt bindet `@xyflow/vue` 2.0.3 ein. Im installierten Paket sind `zoomOnScroll` und `panOnDrag` aktiv, `selectionOnDrag` ist aus. Die Auswahl verlangt standardmäßig Umschalt. Der Modus für den Auswahlrahmen ist `Full`. Die [gemeinsame CanvasSurface](../../../../src/renderer/src/components/canvas/CanvasSurface.vue) deaktiviert Doppelklickzoom und begrenzt die Vergrößerung auf 5 bis 400 Prozent.

Für den Whiteboard-Einstieg den vorhandenen Controller nutzen. `selectionOnDrag` aktivieren, Linkszug zum Verschieben im Auswahlmodus deaktivieren und die Mitteltaste über `panOnDrag` erhalten. Die Leertaste nutzt die vorhandene Aktivierung der Hand. Wheel-Ereignisse über aktiven, scrollbaren Textfeldern müssen beim Text bleiben. Den HTML-Prototyp nicht als zweite Gesten-Engine in die App übernehmen.

[CanvasView](../../../../src/renderer/src/components/canvas/CanvasView.vue) unterscheidet bereits Doppelklick auf freie Fläche und auf Textknoten. [CanvasTextBody](../../../../src/renderer/src/components/canvas/CanvasTextBody.vue) hält Eingabe und Anzeige getrennt. Escape und Fokusverlust beenden die Eingabe, Rückgängig korrigiert Änderungen. [CanvasNode](../../../../src/renderer/src/components/canvas/CanvasNode.vue) hat bereits Anschlüsse je Seite und 12-Pixel-Punkte bei Hover und Auswahl. Fokus, Trefferfläche bei kleinem Zoom und der Tastaturweg sind gesondert zu prüfen.

## Prüffälle

1. Zeiger auf eine Karte setzen, ein- und auszoomen. Der Kartenpunkt unter dem Zeiger bleibt an derselben Bildschirmposition.
2. Auswahl über mehrere Karten ziehen und gemeinsam verschieben. Umschalt ergänzt die Auswahl. Ein Rückgängig stellt die gesamte Bewegung wieder her.
3. Über einen Punkt ziehen und die Vorschau am Ziel prüfen. Dieselbe Verbindung per Klick und Tastatur versuchen. Der bestehende Pfeil bleibt eindeutig.
4. Text auswählen, bearbeiten und mit Escape verlassen. Pfeiltasten innerhalb des Textes bewegen den Cursor. Längere Notizen scrollen separat.
5. In der Gesamtansicht eines Epics zu einem Rahmen springen und mit der Tastatur zurück zur Bearbeitung wechseln.

## C4-Architekturdiagramme

Die [C4-Abstraktionen](https://c4model.com/abstractions) beschreiben Personen, Softwaresysteme, Container, Komponenten und Code. Anwendungen und Datenspeicher gehören zur Container-Ebene. Die [Notationshinweise](https://c4model.com/diagrams/notation) empfehlen verständliche Typen und Beschreibungen, Technologieangaben für Container und Komponenten sowie gerichtete, beschriftete Beziehungen mit Protokoll. Die [Deployment-Sicht](https://c4model.com/diagrams/deployment) ergänzt Ausführungsknoten, Instanzen und Infrastruktur.

Der Entwurf nutzt die Minimap-Gestaltung mit ausgeschriebenen Typen und einem Kennzeichen für externe Systeme. Die Umrisse sind eine lokale Darstellungsentscheidung. Die Palette ist ein Zeichenwerkzeug. Modellvalidierung, automatisches Zerlegen einer Ebene und Export in ein C4-Austauschformat sind nicht Bestandteil des Clickdummys.
