# 26: Ausgewählte Elemente gruppieren

**What to build:** Elemente sofort gruppieren, einzeln bearbeiten und am Gruppentitel gemeinsam bewegen. Größe und Gestaltung der Gruppe sind unabhängig vom Inhalt.

**Type:** task

**Blocked by:** 21, 22

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 25, 29, 30, 35, 37.

## Abnahmekriterien

- [ ] Die Mehrfachauswahl bietet „Gruppieren“ in der Auswahlleiste, über „…“, per Rechtsklick und per Strg bzw. ⌘ + G. Einzelne Elemente bieten diese Aktion nicht an.
- [ ] Auf die freie Fläche klicken und anschließend einen Text mit Rahmen und Hintergrund anklicken. Schon der erste Klick wählt nur den Text mit eigener Leiste und Griffen. Das gilt auch bei aktiver Gruppe. Doppelklick, Rechtsklick, Ziehen und Löschen betreffen nur das jeweilige Element.
- [ ] Der Gruppentitel wählt die ganze Gruppe. Eine gemeinsam verschobene Auswahl bewegt jedes Mitglied genau einmal und lässt nicht gewählte Elemente im Zwischenraum an ihrem Ort.
- [ ] Die Gruppe entsteht ohne Eingabe. Ein optionaler Titel ist per Doppelklick, F2, Stiftsymbol oder Kontextmenü bearbeitbar und kann geleert werden. Die Gruppe hat kein Inhaltsfeld. Umbenennen verändert keine enthaltenen Texte.
- [ ] Ziehen am Gruppentitel oder am Auswahlrand bewegt die Mitglieder gemeinsam. Eine zuvor angepasste Begrenzung wandert mit.
- [ ] Alle acht Griffe und die numerische Größenangabe ändern ausschließlich die Begrenzung. Positionen, Maße, Abstände, Verbindungen und Zugehörigkeit bleiben auch beim Verkleinern unverändert. Abbruch und Rückgängig stellen nur die Begrenzung wieder her.
- [ ] Rahmenstil, Rahmenfarbe und Hintergrund lassen sich getrennt einstellen und entfernen. Die Formatierung der Mitglieder bleibt erhalten.
- [ ] Entfernen per Symbol, Kontextmenü oder Entf fragt nach dem Umfang. Die sichere Vorauswahl entfernt nur die Gruppe. Abbruch verändert nichts. Erst ausdrückliche Auswahl entfernt auch die Inhalte vom Board. Verknüpfte Quellen bleiben erhalten.
- [ ] „Gruppierung aufheben“ ist an beiden Stellen und mit Strg bzw. ⌘ + Umschalt + G erreichbar. Untergruppen, Koordinaten und Verbindungen bleiben erhalten.
- [ ] Gruppieren, Umbenennen und Auflösen sind rückgängig zu machen. Beim Speichern bleiben Zugehörigkeit und Titel erhalten. Die Gruppe ist von Bibliotheksgruppen und geometrischen Rahmen unterscheidbar.
- [ ] Geometrische Überlappung löst keine explizite Gruppe auf. Einzelklick und Auswahl über den Titel bleiben auch nach erneuter Zuordnung zu einem Rahmen unterscheidbar.

## Comments

[Zwei ausgewählte Nodes](../../whiteboards/prototype/bibliothek/clickdummy.html#gruppieren)

15.12.2026 · Übergabe an den Autopilot. Explizite Gruppen mit eigenem Rahmen.
