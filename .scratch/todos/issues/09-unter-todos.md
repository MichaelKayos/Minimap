# 09: Unter-Todos mit eigenen Details priorisieren

**What to build:** Ergänze die Schritteliste und die eigenständige Detailansicht einschließlich Planung und Board-Zuordnung.

**Type:** task

**Blocked by:** 08

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q03, Q04, Q07, Q10, Q13, Q24.

Einstieg über #detail=1, #detail=3, childRows und saveChild. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Schritte lassen sich mit Plus und Enter ergänzen, per Stern priorisieren, per Ziehen, Pfeilknöpfen und Alt+Pfeil sortieren und einzeln abhaken.
- [ ] Klick auf einen Schritt erhält das Hauptformular mitsamt ungespeicherten Eingaben. Übernehmen plus Abbrechen des Hauptformulars verwirft alles. Direktes Speichern aus der Liste ändert nur den Schritt.
- [ ] Ein Schritt erhält unabhängig vom Eltern-Todo Termin, Zeit, Schätzung, Metadaten und Spalte. Keine weitere Unterebene oder eigene Workflow-Verknüpfung.
- [ ] Tests prüfen Fortschritt, geschützte Schritte beim Abschluss, manuelle Reihenfolge nach Fokuswechsel und Rücknahme.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
