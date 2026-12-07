# 08: Session aus einem Ticket starten und verknüpfen

**Früher:** `ai-workflow/08`

**What to build:** **Session starten** verwendet die vorhandenen Startoptionen. Der Name und die erste Nachricht sind aus Ticket und Workflow-Vorlage vorbefüllt. Die [Spezifikation](../specs/ai-workflow.md) beschreibt den Rücksprung zum Ticket.

**Blocked by:** 03, 04, 06, 07

**Status:** resolved

## Abnahmekriterien

- [x] Die erste Nachricht enthält Ticketpfad, verfügbare Spezifikation und Dateireferenzen sowie die passende Agenten-Doku. Der Nutzer kann die Nachricht vor dem Start bearbeiten.
- [x] Eine erfolgreich gestartete Session erscheint im Raster. Die Karte enthält die Session-ID und kann in die konfigurierte Spalte wechseln. Aus der Session gelangt man zum richtigen Ticket.
- [x] Abbruch oder Startfehler hinterlassen keine Session-ID am Ticket und keinen Spaltenwechsel. Scheitert die Verknüpfung nach erfolgreichem Start, bleibt die Session im Raster sichtbar und die Verknüpfung ist wiederholbar.

## Comments

- Die Vorlage der ersten Nachricht ist je Umgebung einstellbar und folgt der Sprache der Oberfläche. Ihr Text steht nicht im Sprachkatalog, weil er an `claude` geht.
- Die E2E prüft einen Abbruch, den abgelehnten Ordner-Vertrauensdialog (keine ID, keine Spalte) und eine gescheiterte Verknüpfung bei schreibgeschütztem Ticket-Ordner. Die Session bleibt dabei sichtbar, und **Erneut verknüpfen** holt die Verknüpfung nach. Die gescheiterte Verknüpfung ist nicht unter Windows geprüft (`chmod`).
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests (`src/shared/workflow/*.test.ts`, `src/main/workflow/workflow.test.ts`) und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` mit nachgebautem `claude`. Nicht unter Windows und macOS geprüft (siehe 09).
