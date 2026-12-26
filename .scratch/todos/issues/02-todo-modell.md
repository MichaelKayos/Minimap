# 02: Private Todos und Hierarchie modellieren

**What to build:** Definiere die versionierte Todo-Struktur und reine Änderungsregeln in der gemeinsamen Schicht.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q02, Q03, Q04, Q20, Q24.

Einstieg über src/shared/workflow/model.ts als Strukturbeispiel, docs/architecture.md.

## Abnahmekriterien

- [ ] Schema und Befehle unterscheiden stabile IDs, Elternbezug, Titel, Beschreibung, Gruppe, Kategorie, Tags, Referenzen, Fokus, Reihenfolge und Erledigung.
- [ ] Leere Titel, mehr als 300 Zeichen, doppelte IDs, fremde Eltern, Zyklen und eine zweite Unterebene führen zu geschlossenen Ablehnungsgründen. Tags werden getrimmt und dedupliziert.
- [ ] Unit-Tests prüfen Umbenennen ohne ID-Wechsel, Reihenfolge unter Geschwistern, Löschen mit genau den zugehörigen Schritten und Wiederherstellung.
- [ ] Haupt-Todo und Schritt erhalten beim Anlegen des Entwurfs eine kollisionsfreie ID. Gleiche Titel sind erlaubt. Ein später im Dialog angelegter Schritt behält die Entwurfs-ID beim Speichern, damit eine bereits gestartete Unterhaltung zugeordnet bleibt.
- [ ] Titel an den Rändern trimmen. Eine Eingabe wie `Review, #macOS, Review, ,` ergibt genau `Review` und `macOS`. Freie Kategorien und Gruppen separat vom Workflow-Ziel speichern.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
