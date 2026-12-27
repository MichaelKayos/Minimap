# 18: Auswahl und Bearbeitung im Canvas

**What to build:** Die vorhandenen Gesten von CanvasSurface, CanvasNode und CanvasTextBody für Whiteboards abstimmen. Auswahl, Verschieben, Verbinden und Textbearbeitung haben jeweils einen klar erkennbaren Zustand.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 14–16, 21.

## Abnahmekriterien

- [ ] Im Auswahlmodus zieht die linke Maustaste auf freier Fläche ein sichtbares Rechteck auf. Die Kamera bleibt stehen. Umschalt ergänzt die Auswahl, ein Klick auf freie Fläche hebt sie auf.
- [ ] Links nach rechts erfasst vollständig umschlossene Karten, rechts nach links auch angeschnittene. Ein Richtungswechsel während des Ziehens aktualisiert Auswahl, Kontur und Statuswort sofort, unabhängig von Zoom und Ausschnitt.
- [ ] Mehrere ausgewählte Karten lassen sich gemeinsam bewegen. Inhalte vorhandener Canvas-Gruppenknoten bewegen sich genau einmal. Abbruch und Rückgängig behandeln die Bewegung als einen Schritt.
- [ ] Die vier Anschlüsse erscheinen bei Hover, Auswahl und Tastaturfokus. Die Trefferfläche bleibt bei üblichen Zoomstufen mindestens 24 CSS-Pixel groß. Die Vorschau zeigt die gewählte Zielseite.
- [ ] Ziehen, zwei Klicks und Tastatur führen zu derselben Verbindung. Der Startpunkt selbst ist kein Ziel. Ein identischer Pfeil wird nicht unsichtbar verdoppelt.
- [ ] Ein Klick wählt eine Textkarte. Doppelklick, Enter oder F2 öffnen den Inhalt. Escape beendet die Bearbeitung mit Fokus auf der Karte. Textauswahl, Leerzeichen und Cursorbewegung lösen keine Boardaktionen aus.
- [ ] Ein Doppelklick auf freie Fläche legt eine Textkarte mit Eingabefokus an. Beim Verbinden bleiben Ausschnitt und Zoom erhalten.
- [ ] Der Whiteboard-Einstieg verwendet die bestehende Vue-Flow-Fläche. Datei- und Workflow-Editor sowie Änderungen durch externe Schreibvorgänge sind auf Regressionen geprüft.

## Comments

[Bedienbeispiel](../../whiteboards/prototype/bibliothek/clickdummy.html#bedienung) · [Recherche](../research/bedienung/webrecherche.md) · [Review](../research/bedienung/impeccable.md)

15.12.2026 · Übergabe an den Autopilot. Auswahl, Verbinden und Textgesten.
