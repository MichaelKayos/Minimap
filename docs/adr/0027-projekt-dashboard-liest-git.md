# Git im Projekt-Dashboard lesen

18. Dezember 2026 · [Projektstand](../../.scratch/projekt-dashboard/issues/01-projektstand.md)

## Ausgangslage

[ADR 0016](0016-git-nur-fuer-worktrees.md) und [ADR 0017](0017-git-status-in-der-statusleiste.md) begrenzten Git auf Worktrees und Statusleiste. [ADR 0022](0022-git-leiste-liest-und-schreibt.md) ergänzt die Git-Leiste. Der Projektstand soll auch bei geschlossener Leiste Branch, Änderungen und die jüngsten Commits zeigen.

## Entscheidung

Das sichtbare Dashboard im aktiven Ordnerfenster darf die vorhandenen Lesezugriffe [workingState und history](../../src/shared/contract/git-bar.ts) der Git-Leiste nutzen. Es liest den lokalen Arbeitsstand und die letzten zehn Commits der Hauptlinie des aktuellen Branches beim Öffnen, bei Rückkehr und bei gemeldetem Branch- oder Checkoutwechsel. Es startet weder Fetch noch Schreibvorgänge. Die Übersicht der zuletzt geöffneten Ordner fragt Git nicht ab.

## Folgen

Die Vorschau ändert die geladene Seitenzahl der Git-Leiste nicht. Fehler eines Lesezugriffs lassen die übrigen Daten verfügbar. Der Rückblick berücksichtigt das Autorendatum der geladenen Commits. Die Liste der geänderten Dateien zeigt den aktuellen Arbeitsstand, da Git-Status keinen Änderungszeitpunkt je Datei liefert.
