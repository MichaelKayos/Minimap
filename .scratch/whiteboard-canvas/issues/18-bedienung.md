# 18: Auswahl und Bearbeitung im Canvas

**What to build:** Die vorhandenen Gesten von CanvasSurface, CanvasNode und CanvasTextBody für Whiteboards abstimmen. Auswahl, Verschieben, Verbinden und Textbearbeitung haben jeweils einen klar erkennbaren Zustand.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 14–16, 21.

Pull Request: [Kachelaktionen, Vorlagen ordnen und Bedienung im Editor](../../whiteboards/specs/bibliothek-und-editor.md)

## Abnahmekriterien

- [ ] Im Auswahlmodus zieht die linke Maustaste auf freier Fläche ein sichtbares Rechteck auf. Die Kamera bleibt stehen. Umschalt ergänzt die Auswahl, ein Klick auf freie Fläche hebt sie auf.
  - Prüfung: standard · Rechteck sichtbar, Ausschnitt gleich; Umschalt ergänzt, Klick ins Freie hebt auf · manual
- [ ] Links nach rechts erfasst vollständig umschlossene Karten, rechts nach links auch angeschnittene. Ein Richtungswechsel während des Ziehens aktualisiert Auswahl, Kontur und Statuswort sofort, unabhängig von Zoom und Ausschnitt.
  - Prüfung: standard · Beide Richtungen und ein Wechsel im Zug bei Zoom 50 und 200 Prozent, mit Statuswort · manual
- [ ] Mehrere ausgewählte Karten lassen sich gemeinsam bewegen. Inhalte vorhandener Canvas-Gruppenknoten bewegen sich genau einmal. Abbruch und Rückgängig behandeln die Bewegung als einen Schritt.
  - Prüfung: review · Gruppeninhalt einmal bewegt; Escape und ein Rückgängig stellen alle Positionen her · manual
- [ ] Die vier Anschlüsse erscheinen bei Hover, Auswahl und Tastaturfokus. Die Trefferfläche bleibt bei üblichen Zoomstufen mindestens 24 CSS-Pixel groß. Die Vorschau zeigt die gewählte Zielseite.
  - Prüfung: standard · Anschlüsse bei Hover, Auswahl und Fokus; Trefferfläche bei Zoom 50 bis 200 Prozent gemessen · manual
- [ ] Ziehen, zwei Klicks und Tastatur führen zu derselben Verbindung. Der Startpunkt selbst ist kein Ziel. Ein identischer Pfeil wird nicht unsichtbar verdoppelt.
  - Prüfung: standard · Drei Wege, gleiche Kante in der Datei; zweiter gleicher Pfeil entsteht nicht · manual
- [ ] Ein Klick wählt eine Textkarte. Doppelklick, Enter oder F2 öffnen den Inhalt. Escape beendet die Bearbeitung mit Fokus auf der Karte. Textauswahl, Leerzeichen und Cursorbewegung lösen keine Boardaktionen aus.
  - Prüfung: standard · Doppelklick, Enter und F2 öffnen; Escape lässt den Fokus auf der Karte; Tasten im Text ohne Wirkung am Board · manual
- [ ] Ein Doppelklick auf freie Fläche legt eine Textkarte mit Eingabefokus an. Beim Verbinden bleiben Ausschnitt und Zoom erhalten.
  - Prüfung: standard · Textkarte mit Cursor am Klickpunkt; Ausschnitt nach dem Verbinden gleich · manual
- [ ] Der Whiteboard-Einstieg verwendet die bestehende Vue-Flow-Fläche. Datei- und Workflow-Editor sowie Änderungen durch externe Schreibvorgänge sind auf Regressionen geprüft.
  - Prüfung: review · Tests von Explorer-Canvas, Workflow-Editor und fremden Schreibvorgängen unverändert grün · manual

## Comments

[Bedienbeispiel](../../whiteboards/prototype/bibliothek/clickdummy.html#bedienung) · [Recherche](../research/bedienung/webrecherche.md) · [Review](../research/bedienung/impeccable.md)

15.12.2026 · Übergabe an den Autopilot. Auswahl, Verbinden und Textgesten.
