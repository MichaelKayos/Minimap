# 04: Workflow je Umgebung konfigurieren

**Früher:** `ai-workflow/04`

**What to build:** Die Feature-Übersicht öffnet **Workflow konfigurieren**. Darin lassen sich Basisordner, Spalten, Status-Zuordnung und Session-Vorlage festlegen. Siehe [Spezifikation](../specs/ai-workflow.md).

**Blocked by:** 02, 03

**Status:** resolved

## Abnahmekriterien

- [x] Der relative Basisordner unter der Umgebung sowie die Workflow-Einstellungen werden gespeichert und beim Wiederöffnen geladen. Beim Wechsel der Umgebung gelten deren Einstellungen.
- [x] Spalten lassen sich hinzufügen, umbenennen und verschieben. Stabile IDs halten die Kartenzuordnung. Erforderliche Zuordnungen bleiben gültig, wenn eine Spalte entfallen soll.
- [x] Alte Tracker-Status lassen sich Spalten zuordnen. Auffangspalte, Zielspalte beim Session-Start und Prompt-Vorlage sind editierbar.
- [x] Der Ticket-Ordner ist in der Konfiguration zu finden. Ungültige Pfade zeigen einen Grund, und ein zulässiger Pfadwechsel liest den neuen Ordner ein.

## Comments

- Die Einstellungen liegen je Umgebung in `workflow.json` im Profilordner der App (`userData`). Speichern benachrichtigt alle Fenster derselben Umgebung.
- Die E2E prüft Basisordner (ungültig, fehlt, gefunden), Umbenennen einer Spalte und das Wiederöffnen. Hinzufügen, Verschieben und Entfernen von Spalten sowie die Status-Zuordnung prüfen Unit-Tests der Logik (`config.ts`), nicht die Bedienung im Dialog.
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests (`src/shared/workflow/*.test.ts`, `src/main/workflow/workflow.test.ts`) und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` mit nachgebautem `claude`. Nicht unter Windows und macOS geprüft (siehe 09).
