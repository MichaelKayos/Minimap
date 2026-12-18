# 03: Zeichnen und strukturieren

**What to build:** Haftnotizen und Freihandlinien ergänzen. Formen, Farben und Pfeile aus der vorhandenen Stilleiste nutzen. Die Erweiterung der Gruppenknoten folgt in [09](09-rahmen.md).

**Type:** task

**Blocked by:** 07, whiteboard-vorlagen/01

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 1, 4, 35, 41.

## Abnahmekriterien

- [ ] Werkzeuge, Auswahl, Zoom und Verschieben funktionieren auch bei schmaler Ansicht. Für die Bedienung gibt es Tastaturwege.
- [ ] Die neuen Zeichenelemente verändern keine Gruppenzuordnungen der Bibliothek.
- [ ] Rückgängig, Wiederholen, Vorlagen und erneutes Öffnen erhalten Haftnotizen und Striche. JSON Canvas und unbekannte Erweiterungen bleiben erhalten.
- [ ] Ein Roundtrip-Test und ein Beispiel dokumentieren die Darstellung neuer Elemente außerhalb von Minimap. Bei inkompatiblen Änderungen ist das Original geschützt.
- [ ] Eine Haftnotiz und ein Freihandstrich lassen sich anlegen, bewegen und entfernen. Ein abgebrochener Strich hinterlässt keine Änderung. Speichern und Laden bewahren unbekannte Felder und die Erweiterung nach Entscheidung 35.
- [ ] Striche bleiben über Karten, Bildern, Rahmen und Verbindungen sichtbar. Im Auswahlmodus sind die darunterliegenden Elemente weiterhin anklickbar.
- [ ] Stift, Pinsel und Textmarker haben getrennte Einstellungen mit Live-Vorschau. Zehn Farben und eigene Farbwahl, 1 bis 32 Pixel Dicke, 10 bis 100 Prozent Deckkraft sowie runde, flache, auslaufende und schräge Spitzen sind wählbar.
- [ ] Ein Werkzeugwechsel verändert bestehende Striche nicht. Die Vorschau und eine Layoutkopie erhalten Farbe, Spitze, Dicke und Deckkraft. Ältere Striche ohne Stilangaben bleiben sichtbar.
- [ ] Der Radierer entfernt nur getroffene Freihandstriche. Eine Ziehgeste lässt sich mit einem Schritt rückgängig machen. Escape bricht laufendes Zeichnen und Radieren ohne Datenverlust ab.

## Comments

16.12.2026 · [Stiftpalette und Vordergrundebene](../../whiteboards/prototype/bibliothek/clickdummy.html#stift) im Clickdummy ergänzt. Rahmenbewegung und Präsentation berücksichtigen den Strichstil in 09 und 10.

[Editor im Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html#editor)

15.12.2026 · Übergabe an den Autopilot. Freihand und Haftnotizen im bestehenden Editor.
