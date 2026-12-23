# Produktlücken

Was Minimap fehlt, damit der Wertstrom ohne Reibung läuft. Nichts davon ist im Workflow nachgebaut. Anforderung, User Story und Kriterien stehen im Ticket, alle mit `needs-triage`.

| # | Priorität | Lücke | Folge heute | Ticket |
| --- | --- | --- | --- | --- |
| 1 | hoch | Der Startdialog verschweigt die Rechte aufgerufener Workflows | Jede Phase vor dem ersten Hauptlauf einmal selbst starten, sonst wird der Aufruf abgelehnt | [workflows/64](../../.scratch/workflows/issues/64-rechte-aufgerufener-workflows-freigeben.md) |
| 2 | hoch | Der Hauptlauf löst sich von seiner Phase, sobald die App neu startet oder ein Schritt der Phase blockiert, scheitert oder abgelehnt wird; ohne Frist endet ein Aufruf nach einer Minute | Der Hauptlauf wertet keine Rückgaben aus und fragt nach jeder Phase; von Hand abgleichen | [workflows/66](../../.scratch/workflows/issues/66-aufruf-uebersteht-neustart.md) |
| 3 | hoch | Ergebnisse eines Agenten tippt ein Mensch ab | Befunde und Commit werden beim Bestätigen übertragen | [workflows/63](../../.scratch/workflows/issues/63-werte-des-agenten-vorschlagen.md) |
| 4 | hoch | Gates kennen nur Freitextwerte, Gründe bleiben nicht im Journal | Werte eintippen; ein eigener Schritt schreibt die Entscheidung in den Plan | [workflows/65](../../.scratch/workflows/issues/65-gruende-im-journal-behalten.md), [workflows/40](../../.scratch/workflows/issues/40-menschliche-aufgaben-mit-arten-und-ausgaengen.md) |
| 5 | mittel | „Prüfen“ übersieht zwei Arten von Blockaden | Der Test des Wertstroms spielt jede Bedingung jeder Phase durch | [workflows/67](../../.scratch/workflows/issues/67-modellpruefung-findet-blockaden.md) |
| 6 | mittel | Keine Kennzahlen aus Läufen | Wartezeit, Erfolgs- und Eingriffsrate nur von Hand | [workflows/68](../../.scratch/workflows/issues/68-flusskennzahlen-aus-laeufen.md) |
| 7 | mittel | Skills mit Doppelpunkt in der Beschreibung fehlen im nativen Chat | Elf vorhandene Skills dort nicht wählbar; Terminal und Workflow sind nicht betroffen | [workflows/69](../../.scratch/workflows/issues/69-skills-mit-doppelpunkt-fehlen.md) |
| 8 | mittel | Anforderungen und Wirkung sind auf der Projektkarte nicht sichtbar | `npm run wertstrom:spur` | [projektkarte/09](../../.scratch/projektkarte/issues/09-anforderungen-und-wirkung.md) |
| 9 | niedrig | Eingaben aus dem Backlog wählen, Kinder im Monitor sehen, Rollen als Bahnen, Skillverweis prüfen | Pfad von Hand eingeben; Bahnen nur zur Übersicht | [workflows](../../.scratch/workflows/spec.md) 41, 42, 46, 47 |
| 10 | niedrig | Ein Lauf bleibt auf seinem Rechner | Übergabe über Plan, Tickets und Pull Request mit `run-value-stream` | [workflows](../../.scratch/workflows/spec.md) 26 |

`autopilot.bpmn` startet in der App ebenfalls nicht: Es verlangt „Voll“ für neue Sessions, und seine Aufträge beginnen mit `/`. Das steht in workflows/67.

Keine Lücke, sondern Absicht: keine Telemetrie, keine Hooks, kein automatischer Merge und kein automatisches Release.
