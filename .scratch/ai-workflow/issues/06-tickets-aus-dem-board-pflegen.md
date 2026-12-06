# 06: Tickets aus dem Board anlegen, bewegen und schließen

**What to build:** Das Board schreibt seine Änderungen in die Markdown-Dateien. Die [Tracker-Regeln](../../../docs/agents/issue-tracker.md) bestimmen Nummerierung, Status und Abschluss.

**Blocked by:** 02, 03, 04

**Status:** resolved

## Abnahmekriterien

- [x] Ein neues Ticket erhält eine freie Nummer innerhalb des Features und einen Tracker-Status für den Eingang. Gleichzeitige Anlage kann keine Ticketdatei überschreiben.
- [x] Ziehen oder Auswahl im Ticket aktualisiert `stage`. Bestehender Inhalt, unbekannte Metadaten und Kommentare bleiben erhalten.
- [x] Abnahmekriterien lassen sich pflegen. Schließen ist möglich, wenn alle Kriterien geprüft und die Abhängigkeiten aufgelöst sind. Der Tracker-Status wird dann `resolved`.
- [x] Eine parallele Dateiänderung wird erkannt. Die App wahrt beide Arbeitsstände und bietet einen klaren Weg, mit der aktuellen Datei weiterzuarbeiten.

## Comments

- Bekannte Grenze: Legen zwei Fenster gleichzeitig in einem Feature Tickets mit unterschiedlichem Slug an, können beide dieselbe Nummer bekommen. Überschrieben wird nichts, weil die Datei mit `wx` angelegt wird. Nur ein gleicher Dateiname führt zu einer neuen Nummer.
- Parallele Änderung: Die App schreibt nicht, zeigt den Stand der Datei und hält die eigene Änderung zurück. Der Nutzer kann sie mit **Änderung erneut anwenden** auf den neuen Stand setzen oder verwerfen. Vor dem Ersetzen prüft die App den Hash ein zweites Mal.
- Ein Schreibfehler (schreibgeschützter Ordner) lässt die Datei unverändert und nennt den Grund im Ticket (E2E, nicht unter Windows).
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests (`src/shared/workflow/*.test.ts`, `src/main/workflow/workflow.test.ts`) und E2E `Workflow-Board (ai-workflow/09)` in der Stufe `fake` mit nachgebautem `claude`. Nicht unter Windows und macOS geprüft (siehe 09).
