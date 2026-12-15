# 08: Todo-Details als Entwurf bearbeiten

**What to build:** Baue das Detailformular für Haupt-Todos mit aufklappbaren Bereichen und den persönlichen Metadaten.

**Type:** task

**Blocked by:** 07

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q03, Q07, Q18, Q24.

Einstieg über docs/howto/dialog.md, #detail=1, workDialog und extraSections. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Titel und Beschreibung stehen vor den Bereichen. Die Einfügestelle für Kontext liegt direkt danach. Planung und Organisation verwenden die vorhandenen Felder aus Q03 und Q13.
- [ ] Kategorie und Gruppe sind frei wählbar oder neu anlegbar. Tags, Fokus und Kanban-Spalte einschließlich Keine Spalte bleiben nach Speichern erhalten.
- [ ] Abschnittszusammenfassungen folgen dem Entwurf. Validierungsfehler öffnen den betroffenen Bereich und fokussieren das Feld. Abbrechen und Escape verändern den Bestand nicht.
- [ ] Komponententests prüfen Titeländerung, ungültige Uhrzeit, Speichern, Fehler und Entwurfserhalt.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
