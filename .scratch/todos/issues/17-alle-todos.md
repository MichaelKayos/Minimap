# 17: Eigene Todos und wartende Tickets gruppieren

**What to build:** Baue Alle Todos mit getrennten Bereichen und stabiler Gruppierung. Der Feature-Filter ist direkt adressierbar.

**Type:** task

**Blocked by:** 09, 11

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q04, Q05, Q09, Q12, Q24.

Einstieg über #view=all, #view=all&empty, todosPage, ticketsSection. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Eigene Todos anfangs offen und Tickets bei dir zu. Beide Überschriften bleiben erreichbar, Zustände unabhängig gespeichert, Erledigt gehört zu den eigenen Todos.
- [ ] Die vier Gruppierungen aus Q12 erhalten Reihenfolge und Fortschritt. Der Featurefilter umfasst direkte Verknüpfungen und zugehörige Tickets. Er lässt sich entfernen.
- [ ] Ready-for-human-Tickets zeigen Nummer, vollständigen Titel, nächsten Schritt und Quelle. Öffnen ändert keinen Status. Leere Eigenliste unterdrückt verfügbare Tickets nicht.
- [ ] F2, Esc, Enter, Kontextmenü, Alt+Pfeil und Ziehen funktionieren in der passenden Gruppe. Tests prüfen Tastaturfokus und zwei unabhängig scrollende Bereiche.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
