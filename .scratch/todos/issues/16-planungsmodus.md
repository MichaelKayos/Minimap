# 16: Kanban aus dem Vorrat befüllen

**What to build:** Füge Planungsmodus, Mehrfachauswahl und gemeinsame Übernahme hinzu.

**Type:** task

**Blocked by:** 14, 15

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q10, Q11, Q13, Q24.

Einstieg über #view=kanban&planning, #view=kanban&planning&stress, allocationForm. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Einstieg zeigt und fokussiert den Vorrat auch nach horizontalem Scrollen. Neue Todos gehen dort in den Vorrat. Ohne Spalte bleibt ausgeschlossen.
- [ ] Zwei ausgewählte Karten, davon eine ausgefiltert, ergeben zwei ausgewählt und eine ausgeblendet. Dauer und fehlende Schätzungen sind unterscheidbar. Auswahl übersteht Filterwechsel.
- [ ] Alle Optionen aus Q11 ändern die vollständige Auswahl atomar. Übernehmen ist die primäre Aktion. Abbruch verschiebt nichts.
- [ ] Tests prüfen Rücknahme als eine Operation einschließlich bisherigem Datum, Uhrzeit und Spalte sowie Konflikt ohne Teilübernahme.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
