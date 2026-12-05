# 08: Session aus einem Ticket starten und verknüpfen

**What to build:** **Session starten** verwendet die vorhandenen Startoptionen. Der Name und die erste Nachricht sind aus Ticket und Workflow-Vorlage vorbefüllt. Die [Spezifikation](../spec.md) beschreibt den Rücksprung zum Ticket.

**Blocked by:** 03, 04, 06, 07

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Die erste Nachricht enthält Ticketpfad, verfügbare Spezifikation und Dateireferenzen sowie die passende Agenten-Doku. Der Nutzer kann die Nachricht vor dem Start bearbeiten.
- [ ] Eine erfolgreich gestartete Session erscheint im Raster. Die Karte enthält die Session-ID und kann in die konfigurierte Spalte wechseln. Aus der Session gelangt man zum richtigen Ticket.
- [ ] Abbruch oder Startfehler hinterlassen keine Session-ID am Ticket und keinen Spaltenwechsel. Scheitert die Verknüpfung nach erfolgreichem Start, bleibt die Session im Raster sichtbar und die Verknüpfung ist wiederholbar.

## Comments
