# 05: Mit einem Agenten am Whiteboard arbeiten

**What to build:** Eine Auswahl und einen Auftrag prüfen und das Ergebnis als Änderungsvorschlag am Board ansehen.

**Type:** task

**Blocked by:** 03, 04, 31

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 4, 5, 34, 36.

## Abnahmekriterien

- [ ] Ein Rahmenauftrag zeigt nur den gewählten Rahmen mit seinem Inhalt einschließlich Unterrahmen. Eine Verbindung nach außen erweitert die Auswahl nicht. Die Vorschau berücksichtigt abgewählte Karten.
- [ ] Aus der Auswahl lassen sich Diagramme, Gruppen, Verbindungen und Layouts als Vorschlag erzeugen.
- [ ] Vor dem Senden sind Auftrag, Empfänger und Umfang sichtbar. Nur bestätigte Inhalte werden übergeben.
- [ ] Vorschläge lassen sich prüfen, verwerfen, übernehmen und rückgängig machen. Geänderte Karten werden nicht still überschrieben.
- [ ] Fehler und Abbruch erhalten den Boardstand. Keine laufende Session erhält einen zweiten schreibenden Prozess.
- [ ] Vorschläge prüfen vor der Übernahme auch betroffene IDs, verfügbare Rechte und Ausgangsstand. Ein Testanbieter liefert gültige und ungültige Änderungen. Bei Konflikten bleibt der ursprüngliche Auftrag zur erneuten Prüfung erhalten.

## Comments

[Editor im Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html#editor)

15.12.2026 · Übergabe an den Autopilot. Geprüfte Änderungsvorschläge am Board.
