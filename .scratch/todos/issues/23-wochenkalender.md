# 23: Zeitblöcke im Wochenkalender verteilen

**What to build:** Ergänze die Kalenderdarstellung der Woche und den Wechsel zur Liste ohne Datenverlust.

**Type:** task

**Blocked by:** 22

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q13, Q14, Q16, Q18, Q24.

Einstieg über #view=week, calendarWeek, #view=week&stress. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Sieben Tage, Wochenvorhaben ohne Tag, Einträge ohne Zeit und Zeitblöcke bleiben unterscheidbar. Tag und Wochenlast sind berechnet. Umschalten erhält Datum und Todo-IDs.
- [ ] Klick auf einen freien Halb-Stunden-Platz öffnet einen vorbelegten Entwurf. Drag-and-drop und Dialog verschieben denselben Eintrag. Ablehnung über Mitternacht erhält den alten Block.
- [ ] Tests prüfen Kollisionen nebeneinander, Tageswechsel, enges Fenster, 24 Stunden, automatische Erweiterung bei frühen und späten Terminen und Rücknahme.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
