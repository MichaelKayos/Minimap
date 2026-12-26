# 23: Zeitblöcke im Wochenkalender verteilen

**What to build:** Ergänze die Kalenderdarstellung der Woche und den Wechsel zur Liste ohne Datenverlust.

**Type:** task

**Blocked by:** 22

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q06, Q13, Q14, Q16, Q18, Q24.

Einstieg über #view=week, calendarWeek, #view=week&stress. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Sieben Tage, Wochenvorhaben ohne Tag, Einträge ohne Zeit und Zeitblöcke bleiben unterscheidbar. Tag und Wochenlast sind berechnet. Umschalten erhält Datum und Todo-IDs.
- [ ] Klick auf einen freien Halb-Stunden-Platz öffnet einen vorbelegten Entwurf. Drag-and-drop und Dialog verschieben denselben Eintrag. Ablehnung über Mitternacht erhält den alten Block.
- [ ] Tests prüfen Kollisionen nebeneinander, Tageswechsel, enges Fenster, 24 Stunden, automatische Erweiterung bei frühen und späten Terminen und Rücknahme.
- [ ] Plus in „Ohne Zeit“ übernimmt nur das Tagesdatum. Ziehen von „Ohne Tag“ auf 12:30 setzt Tag und Uhrzeit. Ziehen nach „Ohne Zeit“ entfernt die Uhrzeit, behält den Tag und die Dauer. Rücknahme stellt genau die Ausgangswerte her.
- [ ] Der Tageskopf führt in den Tag. Der Wechsel zur Liste erhält die gewählte Woche. Mehrere gleichzeitig beginnende Blöcke bleiben einzeln erreichbar. Bei kompakter Anzeige erweitert ein Termin außerhalb der Kernzeit die Skala.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
