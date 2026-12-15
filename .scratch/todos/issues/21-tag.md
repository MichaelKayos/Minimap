# 21: Tagesplan mit Fokus, Zeitbudget und Fortschritt

**What to build:** Integriere die Tagesansicht einschließlich Einplanen und eigener Tagesabschnitte.

**Type:** task

**Blocked by:** 20

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q03, Q04, Q05, Q13, Q14, Q15, Q24.

Einstieg über #view=day, #view=day&alldone, #view=day&stress. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Heute, Datumswechsel und Erfassen am gewählten Tag funktionieren. Beide Sortierungen und Gruppierungen aus Q15 liefern korrekte offene und erledigte Mengen.
- [ ] Klick, Enter und Leertaste schalten einzelne Abschnitte. Zähler und Balken rechts bleiben sichtbar, auch bei vollständigem Abschluss. Separate Schritte zählen nie doppelt. Vorschläge zeigen offene Anzahl.
- [ ] Tests mit Überschneidungen und fehlenden Schätzungen prüfen Tagesbudget, Rest, Überschreitung und ein leeres Datum. Zuklappen übersteht den Neustart.
- [ ] Die Sicht prüft Wechsel und Rücknahme aus Q14. Ein langer Vorschlagsbereich und ein kurzer Tagesplan erzeugen bei großem Fenster keinen äußeren Überlauf.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
