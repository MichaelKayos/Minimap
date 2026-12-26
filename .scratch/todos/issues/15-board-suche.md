# 15: Board durchsuchen und Vorrat finden

**What to build:** Ergänze Suche und kombinierbare Auswahlfilter für das Board und eine wiederverwendbare Suchfunktion.

**Type:** task

**Blocked by:** 10, 13

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q08, Q09, Q10, Q11, Q12, Q24.

Einstieg über #view=kanban&stress, workFilters und refreshSearch. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Strg bzw. Cmd+F fokussiert die Suche. Einzelnes Tippen von Jana und Bearbeiten in der Mitte erhalten Cursor, Auswahl und Eingabereihenfolge.
- [ ] Für Karten gelten die persönlichen Suchfelder und Facetten aus Q12. Die Suche nach wartenden Projekttickets gehört zu 18. Gleichnamige Karten lassen sich anhand ihrer Quelle unterscheiden. Zurücksetzen löscht Text und Facetten.
- [ ] Ein Treffer nur im Vorrat bietet den direkten Einstieg in den Vorrat. Kein Treffer und leeres Board haben unterscheidbare Zustände. Tests prüfen auch versteckte Karten ohne Spalte.
- [ ] Das Board durchsucht nur die persönlichen Einträge, einschließlich des Vorrats. Die drei kombinierbaren Filter lassen sich ein- und ausblenden. Bei aktivem Filter bleiben ein sichtbarer Hinweis und Zurücksetzen erreichbar.
- [ ] Für den Fall „nur im Vorrat“ hier Trefferzahl und Aktion zum Öffnen der Vorratsspalte einschließlich Fokus liefern. Erst 16 erweitert die sichtbare Spalte um Mehrfachauswahl und Übernahme. Keine Abhängigkeit von der fertigen Stapelaktion.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
