# 06: Tickets aus dem Board anlegen, bewegen und schließen

**What to build:** Das Board schreibt seine Änderungen in die Markdown-Dateien. Die [Tracker-Regeln](../../../docs/agents/issue-tracker.md) bestimmen Nummerierung, Status und Abschluss.

**Blocked by:** 02, 03, 04

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Ein neues Ticket erhält eine freie Nummer innerhalb des Features und einen Tracker-Status für den Eingang. Gleichzeitige Anlage kann keine Ticketdatei überschreiben.
- [ ] Ziehen oder Auswahl im Ticket aktualisiert `stage`. Bestehender Inhalt, unbekannte Metadaten und Kommentare bleiben erhalten.
- [ ] Abnahmekriterien lassen sich pflegen. Schließen ist möglich, wenn alle Kriterien geprüft und die Abhängigkeiten aufgelöst sind. Der Tracker-Status wird dann `resolved`.
- [ ] Eine parallele Dateiänderung wird erkannt. Die App wahrt beide Arbeitsstände und bietet einen klaren Weg, mit der aktuellen Datei weiterzuarbeiten.

## Comments
