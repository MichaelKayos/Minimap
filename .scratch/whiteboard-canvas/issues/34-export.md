# 34: Whiteboard als PNG oder PDF exportieren

**What to build:** Ein Whiteboard über die Bibliothek oder den Editor mit Vorschau lokal als PNG oder einseitiges PDF speichern.

**Type:** task

**Blocked by:** 03, 09, 23, 26, whiteboards/10

**Status:** needs-triage

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 22, 30, 35, 41 und 42.

## Abnahmekriterien

- [ ] „Exportieren …“ im Kachelmenü und im Editormenü öffnet dieselbe Vorschau mit Boardname, Größe und Formatwahl. Bei einem leeren Board ist der Grund für den deaktivierten Export sichtbar.
- [ ] Die Vorschau und beide Dateien enthalten den gesamten Inhalt einschließlich negativer Koordinaten, Gruppenüberschriften, Rahmen, Text, Bilder, Verbindungen und Striche vor den Karten. Zoom, Auswahl und Kameraposition ändern den Export nicht.
- [ ] Eingeklappte Rahmen bleiben standardmäßig geschlossen. Auf Wunsch lässt sich ihr Inhalt nur für den Export einblenden. Board, Bearbeitungsverlauf und Klappzustand bleiben auch bei Abbruch unverändert.
- [ ] Private Session-Inhalte werden durch neutrale Hinweise ersetzt. Chatverlauf, Entwürfe, noch nicht angenommene Vorschläge, Hilfslinien und Werkzeugleisten erscheinen nicht in der Datei. Fehlende Bilder werden vor dem Speichern gemeldet und als Platzhalter dargestellt.
- [ ] Beide Formate sind ohne Netzwerkzugriff erzeugbar. Ein unabhängiger Leser öffnet das PNG und die einzelne PDF-Seite mit passendem Seitenverhältnis. Der Dateiname schlägt den Boardnamen mit passender Endung vor.
- [ ] Abbruch, fehlende Schreibrechte und übergroße Inhalte führen weder zu einer beschädigten Zieldatei noch zum Verlust von Boarddaten.

## Comments

16.12.2026 · [Export im Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html#export) nach der ersten Übergabe ergänzt. Der Clickdummy verwendet für PDF ein gerastertes Bild.
