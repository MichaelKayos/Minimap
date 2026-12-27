# 08: Auf großen Whiteboards navigieren

**What to build:** Die vorhandene Navigation von CanvasSurface um eine Minimap, benannte Ansichten und eine gemeinsame Suche nach Elementen, Lesezeichen und Rahmen erweitern.

**Type:** task

**Blocked by:** 07, whiteboards/08

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 8, 14, 17, 28, 37.

## Abnahmekriterien

- [ ] Setzen und Entfernen eines Lesezeichens zeigen eine kurze Bestätigung und aktualisieren die Liste links und die Anzahl unten. Bei eingeklappter Seitenleiste bleibt der Zugriff über die Fußzeile erhalten.
- [ ] Bei starker Verkleinerung bleiben für vorhandene Canvas-Gruppenknoten die Rahmennamen und Elementzahlen lesbar und bieten einen Sprung zu den Details.
- [ ] Das Rad zoomt ohne Zusatztaste an der Zeigerposition. Die Ansicht lässt sich mit Leertaste und Ziehen, der mittleren Maustaste oder dem Handwerkzeug verschieben. Ein scrollbarer Text im Bearbeitungsmodus behält sein eigenes Scrollverhalten.
- [ ] Einpassen zeigt alle Karten, Rahmen und Freihandlinien. Werkzeuge und offene Seitenleisten verdecken keine Ziele.
- [ ] Die ausblendbare Minimap zeigt den aktuellen Ausschnitt. Klicken und Ziehen bewegen ihn ohne Änderungen am Board.
- [ ] Benannte Ansichten lassen sich speichern, aufrufen und entfernen. Sie stellen Position und Zoom wieder her.
- [ ] Lesezeichen folgen verschobenen Elementen und springen nach dem Löschen nie auf ein anderes Element.
- [ ] Die Suche erreicht auch Rahmen und Elemente außerhalb des sichtbaren Ausschnitts per Tastatur.
- [ ] Die Navigation verändert weder die Inhalte der Canvas-Datei noch deren Bearbeitungsverlauf.
- [ ] Ansichten und Lesezeichen bleiben je Board und Profil erhalten. Ein zweites Profil sieht sie nicht.

## Comments

[Großes Beispiel mit zwei Rahmen](../../whiteboards/prototype/bibliothek/clickdummy.html#navigation) · [Vorhandene Zeichenfläche](../../../src/renderer/src/components/canvas/CanvasSurface.vue)

15.12.2026 · Übergabe an den Autopilot. Navigation, Lesezeichen und Minimap.
