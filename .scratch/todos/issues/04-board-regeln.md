# 04: Persönliche Spalten und Abschlussregeln

**What to build:** Definiere Spalten, Statusübergänge und rücknehmbare Änderungen unabhängig vom Workflow-Board.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q03, Q04, Q10, Q11, Q19, Q24.

Einstieg über src/shared, Clickdummy-Funktionen laneOf, assignLane und setDone.

## Abnahmekriterien

- [ ] Tests unterscheiden Vorrat, Keine Spalte, aktive Spalten und Erledigt. Ein Wechsel zu Keine Spalte lässt die Erledigung unverändert. Spaltenwechsel ändern keine Termine.
- [ ] Abschluss des Haupt-Todos erfasst nur die in Q04 genannten Schritte. Erneutes Öffnen und der letzte abgeschlossene Schritt lassen andere Zustände unberührt.
- [ ] Eine Stapeländerung kann Zeitraum und Spalte gemeinsam ändern. Rücknahme stellt genau die geänderten Felder wieder her und meldet Konflikte bei neueren Änderungen.
- [ ] Standardspalten und eigene Spalten haben stabile IDs. Umordnen, Umbenennen, Entfernen und Namensprüfung sind mit gültigen und abgelehnten Fällen getestet.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
