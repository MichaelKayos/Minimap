# 14: Karten verschieben und Änderungen zurücknehmen

**What to build:** Ergänze das Umordnen und den Spaltenwechsel am Board mit Fokus und Wiederherstellung.

**Type:** task

**Blocked by:** 13

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q03, Q04, Q10, Q11, Q24.

Einstieg über #view=kanban, moveCard, boardChange und focusCard. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Ziehen vor, hinter und in eine leere Spalte sowie gleichwertige Tastaturaktionen erhalten die Reihenfolge nach erneutem Laden.
- [ ] Spaltenwahl erlaubt Vorrat, Keine Spalte und Erledigt. Status und Häkchen folgen Q04 und Q10. Keine Änderung des Projekt-Tickets.
- [ ] Bei einem Wechsel ist das Ziel erkennbar. Tastaturfokus folgt der Karte bzw. der Rücknahme. Tests prüfen Rücknahme samt betroffenen Schritten und Schutz neuerer Änderungen.
- [ ] Eine Karte lässt sich zwischen zwei Karten oder am Ende derselben Spalte einordnen. Tastatur und Spaltenauswahl funktionieren auch mit horizontal verborgenem Ziel. Tests prüfen vor/nach, leere Spalte und Abbruch ohne Änderung.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
