# 06: Tickets aus dem Board anlegen, bewegen und schließen

**Früher:** `ai-workflow/06`

**What to build:** Das Board schreibt seine Änderungen in die Markdown-Dateien. Die [Tracker-Regeln](../../../docs/agents/issue-tracker.md) bestimmen Nummerierung, Status und Abschluss.

**Blocked by:** 02, 03, 04

**Status:** resolved

## Abnahmekriterien

- [x] Ein neues Ticket erhält eine freie Nummer innerhalb des Features und einen Tracker-Status für den Eingang. Gleichzeitige Anlage kann keine Ticketdatei überschreiben.
- [x] Ziehen oder Auswahl im Ticket aktualisiert `stage`. Bestehender Inhalt, unbekannte Metadaten und Kommentare bleiben erhalten.
- [x] Abnahmekriterien lassen sich pflegen. Schließen ist möglich, wenn alle Kriterien geprüft und die Abhängigkeiten aufgelöst sind. Der Tracker-Status wird dann `resolved`.
- [x] Eine parallele Dateiänderung wird erkannt. Die App wahrt beide Arbeitsstände und bietet einen klaren Weg, mit der aktuellen Datei weiterzuarbeiten.

## Comments

- Gleichzeitige Anlage: Der Hauptprozess legt Tickets je `issues/`-Ordner nacheinander an. Zwei Fenster bekommen also verschiedene Nummern, auch bei verschiedenen Namen (Unit-Test). Programme außerhalb von Minimap können trotzdem dieselbe Nummer vergeben; überschrieben wird wegen `wx` nichts.
- Parallele Änderung: Die App schreibt nicht, zeigt den Stand der Datei und hält die eigene Änderung zurück. Der Nutzer kann sie mit **Änderung erneut anwenden** auf den neuen Stand setzen oder verwerfen. Vor dem Ersetzen prüft die App den Hash ein zweites Mal.
- Ein Schreibfehler (schreibgeschützter Ordner) lässt die Datei unverändert und nennt den Grund im Ticket (E2E, nicht unter Windows).
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests (`src/shared/workflow/*.test.ts`, `src/main/workflow/workflow.test.ts`) und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` mit nachgebautem `claude`. Nicht unter Windows und macOS geprüft (siehe 09).
- Nach einem Review (6. Dezember 2026) nachgebessert:
  - Schreibvorgänge der App an derselben Datei laufen nacheinander. Vorher konnten Verknüpfung und Haken gleichzeitig „gespeichert“ melden, und einer ging verloren.
  - Kriterien werden über Stelle und Namen angesprochen. Referenzen gehen als einzelne Änderung, nicht als ganze Liste. So entfernt **Änderung erneut anwenden** nichts, was andere inzwischen ergänzt haben.
  - Checklisten unter „Comments“ und in Code-Blöcken zählen nicht als Kriterien. Eine `Status:`-Zeile dort ändert das Schließen nicht.
  - Scheitert das Speichern, zeigen Haken und Spaltenwahl wieder den Stand der Datei (E2E).
