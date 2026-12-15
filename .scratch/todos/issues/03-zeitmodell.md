# 03: Lokale Planungszeiträume und Zeitblöcke

**What to build:** Erweitere das Modell um lokale Tages-, Wochen- und Monatswerte und reine Projektionen für Zeiträume.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q03, Q13, Q24.

Einstieg über src/shared, fixtures/todos.

## Abnahmekriterien

- [ ] Ungeplant, einzelner Tag, Montag einer ISO-Woche und Monat schließen einander aus. Verschieben ersetzt den Zeitraum unter derselben ID.
- [ ] Startzeit, optionale Dauer, konfigurierter Standard und Mitternachtsgrenze folgen Q13. Wechsel weg vom Tag entfernt die Uhrzeit.
- [ ] Tests decken 28.12.2026 bis 03.01.2027, Februar 2028, beide Zeitumstellungen, überlappende Intervalle, fehlende Schätzungen und unabhängige Schritte ab.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
